const {
  clearSessionCookie,
  createSessionCookie,
  isAdminRequest,
  passwordMatches
} = require('../lib/adminAuth');

function sendJson(res, status, payload) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.status(status).json(payload);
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

module.exports = async function adminSessionHandler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (!process.env.LOYALTY_ADMIN_TOKEN) {
    return sendJson(res, 503, { error: 'Falta configurar la clau privada del barber a Vercel.' });
  }

  if (req.method === 'GET') {
    return sendJson(res, 200, { authenticated: isAdminRequest(req) });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return sendJson(res, 200, { authenticated: false });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, DELETE');
    return sendJson(res, 405, { error: 'Mètode no permès.' });
  }

  try {
    const { password } = parseBody(req);
    if (!passwordMatches(password, process.env.LOYALTY_ADMIN_TOKEN)) {
      return sendJson(res, 401, { error: 'La clau privada no és correcta.' });
    }

    res.setHeader('Set-Cookie', createSessionCookie(process.env.LOYALTY_ADMIN_TOKEN));
    return sendJson(res, 200, { authenticated: true });
  } catch (error) {
    if (error.status === 400) return sendJson(res, 400, { error: error.message });
    console.error('Error a l’inici de sessió del barber:', error);
    return sendJson(res, 500, { error: 'No s’ha pogut iniciar la sessió.' });
  }
};
