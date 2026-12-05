# Configuració de la targeta de fidelització amb Postgres a Vercel

La web desa les targetes en una base de dades Postgres connectada a Vercel mitjançant Neon. Les credencials de la base de dades només s'utilitzen a l'API del servidor; no s'inclouen al navegador.

## 1. Crear i connectar la base de dades

1. A Vercel, obre **Marketplace → Neon** i prem **Install**.
2. Tria **Create New Neon Account** per crear una base de dades gestionada des de Vercel.
3. Selecciona l'equip i el pla, crea la base de dades i connecta-la al projecte de la web. Activa com a mínim **Production**; també pots connectar **Preview** i **Development**.
4. Vercel afegirà automàticament la URL de connexió al projecte (`POSTGRES_URL` o `DATABASE_URL`). El codi accepta tots dos noms. No copiïs aquesta URL a cap fitxer ni la comparteixis.

Vercel Postgres ja no s'ofereix com a producte propi nou: Neon és el proveïdor Postgres integrat des del Marketplace de Vercel.

## 2. Crear la taula

1. Obre la base de dades des de la pestanya **Storage** de Vercel.
2. Ves a la secció **Database → Query**.
3. Enganxa i executa tot el contingut actualitzat de `database/schema.sql`. A més de les targetes, crea la taula de límit de creació pública.

## 3. Configurar el panell privat

A **Vercel → projecte → Settings → Environment Variables**, afegeix:

- `LOYALTY_ADMIN_TOKEN`: una clau llarga i privada que també faràs servir per iniciar sessió al panell del barber.

Desa-la com a variable **Sensitive** si Vercel ho permet. No la posis a `index.html`, a GitHub ni la comparteixis. Després, torna a desplegar el projecte perquè agafi les variables noves.

## 4. Crear targetes, compartir el QR i registrar talls

1. Obre `https://la-teva-web.vercel.app/admin.html`. La pàgina no té cap enllaç a la portada.
2. Inicia sessió amb `LOYALTY_ADMIN_TOKEN`. La sessió protegida caduca al cap de 8 hores.
3. A la primera visita del client a la web, prem **Crear la meva targeta i obtenir el QR**. La web crea la targeta, mostra el QR i la desa en aquell navegador. El codi no es mostra com a text; només queda codificat dins del QR.
4. A cada visita, obre el panell des del mòbil i prem **Escaneja el QR del client**. Permet l'accés a la càmera i apunta al QR del client.
5. El panell indicarà si cal cobrar 5 € o si hi ha talls gratuïts disponibles. Si cobra el tall, prem **Cobrar 5 € i registrar tall pagat**. Si el client utilitza una recompensa, prem **Bescanviar tall gratuït (no cobrar)**.

El panell només actualitza el recompte després que premis una de les accions. Cada cinc talls pagats s'afegeix un tall gratuït i es reinicia el recompte. Si hi ha més d'un tall gratuït pendent, es conserva fins que el bescanviïs. L'escàner necessita HTTPS i permís de càmera; l'adreça de Vercel ja utilitza HTTPS.

Si el client vol vincular un altre dispositiu, prem **Ja tinc una targeta: vincular-la amb el QR** i escaneja el QR que ja té. La vinculació es desa al navegador d'aquell dispositiu i la targeta s'actualitza quan es torna a obrir la web. Es pot treure amb **Desvincular aquest dispositiu**; això no elimina la targeta ni el seu progrés. Si s'esborren les dades del navegador, cal tornar a escanejar el QR.

La creació de targetes està limitada a 10 targetes per hora des de la mateixa connexió per reduir l'abús automatitzat.
