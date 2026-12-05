const { createHmac, randomBytes } = require('node:crypto');
const { neon } = require('@neondatabase/serverless');
const { isAdminRequest } = require('../lib/adminAuth');

function sendJson(res, status, payload) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
}

function normalizeCode(value) {
  if (typeof value !== 'string') return null;
  const code = value.replace(/\s+/g, '').toUpperCase();
  return /^FC-[A-F0-9]{24}$/.test(code) ? code : null;
}

function publicCard(row) {
  return {
    code: row.code,
    cuts_to_next: Number(row.cuts_to_next),
    free_cuts_available: Number(row.free_cuts_available)
  };
}

function databaseClient() {
  const databaseUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!databaseUrl) {
    const error = new Error('Falta connectar la base de dades Postgres a Vercel.');
    error.status = 503;
    throw error;
  }
  return neon(databaseUrl);
}

async function findCard(sql, code) {
  const rows = await sql`
    SELECT code, cuts_to_next, free_cuts_available
    FROM loyalty_cards
    WHERE code = ${code}
  `;
  return rows.length ? publicCard(rows[0]) : null;
}

async function createCard(sql) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const code = `FC-${randomBytes(12).toString('hex').toUpperCase()}`;
    const rows = await sql`
      INSERT INTO loyalty_cards (code)
      VALUES (${code})
      ON CONFLICT (code) DO NOTHING
      RETURNING code, cuts_to_next, free_cuts_available
    `;
    if (rows.length) return publicCard(rows[0]);
  }
  throw new Error('No s’ha pogut generar un codi únic.');
}

function parseBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch (error) {
      const invalid = new Error('El cos de la petició no és JSON vàlid.');
      invalid.status = 400;
      throw invalid;
    }
  }
  return {};
}

function creationRateLimitKey(req) {
  const forwardedFor = req.headers['x-forwarded-for'];
  const ipAddress = req.headers['x-real-ip']
    || (typeof forwardedFor === 'string' ? forwardedFor.split(',')[0].trim() : '');
  if (!ipAddress || !process.env.LOYALTY_ADMIN_TOKEN) return null;
  return createHmac('sha256', process.env.LOYALTY_ADMIN_TOKEN)
    .update(ipAddress)
    .digest('hex');
}

async function allowCustomerCardCreation(sql, rateLimitKey) {
  await sql`
    DELETE FROM loyalty_card_creation_limits
    WHERE window_started_at < NOW() - INTERVAL '1 day'
  `;
  const rows = await sql`
    INSERT INTO loyalty_card_creation_limits (ip_hash, window_started_at, cards_created)
    VALUES (${rateLimitKey}, NOW(), 1)
    ON CONFLICT (ip_hash) DO UPDATE
    SET window_started_at = CASE
          WHEN loyalty_card_creation_limits.window_started_at <= NOW() - INTERVAL '1 hour'
            THEN NOW()
          ELSE loyalty_card_creation_limits.window_started_at
        END,
        cards_created = CASE
          WHEN loyalty_card_creation_limits.window_started_at <= NOW() - INTERVAL '1 hour'
            THEN 1
          ELSE loyalty_card_creation_limits.cards_created + 1
        END
    WHERE loyalty_card_creation_limits.window_started_at <= NOW() - INTERVAL '1 hour'
       OR loyalty_card_creation_limits.cards_created < 10
    RETURNING ip_hash
  `;
  return rows.length > 0;
}

module.exports = async function loyaltyHandler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'GET') {
      const code = normalizeCode(req.query && req.query.code);
      if (!code) return sendJson(res, 400, { error: 'Escriu un codi de targeta vàlid.' });
      const card = await findCard(databaseClient(), code);
      if (!card) return sendJson(res, 404, { error: 'No s’ha trobat cap targeta amb aquest codi.' });
      return sendJson(res, 200, card);
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return sendJson(res, 405, { error: 'Mètode no permès.' });
    }

    const body = parseBody(req);
    if (body.action === 'create_customer_card') {
      if (!process.env.LOYALTY_ADMIN_TOKEN) {
        return sendJson(res, 503, { error: 'El servei de targetes encara no està configurat.' });
      }
      const rateLimitKey = creationRateLimitKey(req);
      if (!rateLimitKey) {
        return sendJson(res, 503, { error: 'No s’ha pogut identificar la connexió per crear la targeta. Torna-ho a provar més tard.' });
      }
      const sql = databaseClient();
      if (!await allowCustomerCardCreation(sql, rateLimitKey)) {
        return sendJson(res, 429, { error: 'S’han creat massa targetes des d’aquesta connexió. Torna-ho a provar d’aquí una hora.' });
      }
      const card = await createCard(sql);
      return sendJson(res, 201, card);
    }

    if (!process.env.LOYALTY_ADMIN_TOKEN) {
      return sendJson(res, 503, { error: 'Falta configurar la clau privada del barber a Vercel.' });
    }
    if (!isAdminRequest(req)) {
      return sendJson(res, 401, { error: 'Inicia sessió al panell privat del barber.' });
    }

    const sql = databaseClient();
    if (body.action === 'create_card') {
      const card = await createCard(sql);
      return sendJson(res, 201, card);
    }

    const code = normalizeCode(body.code);
    if (!code) return sendJson(res, 400, { error: 'Escriu un codi de targeta vàlid.' });

    if (body.action === 'register_paid_cut') {
      const rows = await sql`
        UPDATE loyalty_cards
        SET cuts_to_next = CASE WHEN cuts_to_next = 4 THEN 0 ELSE cuts_to_next + 1 END,
            free_cuts_available = free_cuts_available
              + CASE WHEN cuts_to_next = 4 THEN 1 ELSE 0 END,
            updated_at = NOW()
        WHERE code = ${code}
          AND free_cuts_available = 0
        RETURNING code, cuts_to_next, free_cuts_available
      `;
      if (!rows.length) {
        const existingCard = await findCard(sql, code);
        if (!existingCard) return sendJson(res, 404, { error: 'No s’ha trobat cap targeta amb aquest codi.' });
        return sendJson(res, 409, { error: 'Aquesta targeta té un tall gratuït pendent. Bescanvia’l abans de registrar un altre tall pagat.' });
      }
      return sendJson(res, 200, publicCard(rows[0]));
    }

    if (body.action === 'redeem_free_cut') {
      const rows = await sql`
        UPDATE loyalty_cards
        SET free_cuts_available = free_cuts_available - 1,
            updated_at = NOW()
        WHERE code = ${code}
          AND free_cuts_available > 0
        RETURNING code, cuts_to_next, free_cuts_available
      `;
      if (rows.length) return sendJson(res, 200, publicCard(rows[0]));

      const existingCard = await findCard(sql, code);
      if (!existingCard) return sendJson(res, 404, { error: 'No s’ha trobat cap targeta amb aquest codi.' });
      return sendJson(res, 409, { error: 'Aquesta targeta encara no té cap tall gratuït disponible.' });
    }

    return sendJson(res, 400, { error: 'Acció de fidelització no reconeguda.' });
  } catch (error) {
    console.error('Error a l’API de fidelització:', error);
    const status = error.status >= 400 && error.status < 600 ? error.status : 500;
    return sendJson(res, status, {
      error: status < 500 ? error.message : 'No s’ha pogut actualitzar la targeta. Revisa la configuració de Vercel i la base de dades.'
    });
  }
};
