# Configuració de la targeta de fidelització amb Postgres a Vercel

La web desa les targetes en una base de dades Postgres connectada a Vercel mitjançant Neon. Les credencials de la base de dades només s'utilitzen a l'API del servidor; no s'inclouen al navegador.

## 1. Crear i connectar la base de dades

1. A Vercel, obre **Marketplace → Neon** i prem **Install**.
2. Tria **Create New Neon Account** per crear una base de dades gestionada des de Vercel.
3. Selecciona l'equip i el pla, crea la base de dades i connecta-la al projecte de la web. Activa com a mínim **Production**; també pots connectar **Preview** i **Development**.
4. Vercel afegirà automàticament `DATABASE_URL` al projecte. No copiïs aquesta URL a cap fitxer ni la comparteixis.

Vercel Postgres ja no s'ofereix com a producte propi nou: Neon és el proveïdor Postgres integrat des del Marketplace de Vercel.

## 2. Crear la taula

1. Obre la base de dades des de la pestanya **Storage** de Vercel.
2. Ves a la secció **Database → Query**.
3. Enganxa i executa el contingut de `database/schema.sql`.

## 3. Configurar el panell privat

A **Vercel → projecte → Settings → Environment Variables**, afegeix:

- `LOYALTY_ADMIN_TOKEN`: una clau llarga i privada que també faràs servir per iniciar sessió al panell del barber.

Desa-la com a variable **Sensitive** si Vercel ho permet. No la posis a `index.html`, a GitHub ni la comparteixis. Després, torna a desplegar el projecte perquè agafi les variables noves.

## 4. Crear targetes i registrar talls

1. Obre `https://la-teva-web.vercel.app/admin.html`. La pàgina no té cap enllaç a la portada.
2. Inicia sessió amb `LOYALTY_ADMIN_TOKEN`. La sessió protegida caduca al cap de 8 hores.
3. Prem **Crear targeta i generar codi** i dona el codi al client.
4. El client pot consultar el progrés introduint el codi a la web, des de qualsevol dispositiu.
5. Després de cada tall fet i pagat, introdueix el codi al panell i prem **Registrar tall pagat**.
6. Quan el client faci servir el tall gratuït, prem **Bescanviar tall gratuït**.

Cada cinc talls pagats s'afegeix un tall gratuït i es reinicia el recompte. Si hi ha més d'un tall gratuït pendent, es conserva fins que el bescanviïs.
