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
3. Enganxa i executa el contingut de `database/schema.sql`.

## 3. Configurar el panell privat

A **Vercel → projecte → Settings → Environment Variables**, afegeix:

- `LOYALTY_ADMIN_TOKEN`: una clau llarga i privada que també faràs servir per iniciar sessió al panell del barber.

Desa-la com a variable **Sensitive** si Vercel ho permet. No la posis a `index.html`, a GitHub ni la comparteixis. Després, torna a desplegar el projecte perquè agafi les variables noves.

## 4. Crear targetes, compartir el QR i registrar talls

1. Obre `https://la-teva-web.vercel.app/admin.html`. La pàgina no té cap enllaç a la portada.
2. Inicia sessió amb `LOYALTY_ADMIN_TOKEN`. La sessió protegida caduca al cap de 8 hores.
3. A la primera visita, prem **Crear targeta i generar codi**. Descarrega el QR i envia'l al client perquè el guardi al mòbil. El client escaneja el seu codi o l'introdueix una vegada a la web: aquell navegador recordarà la targeta i la tornarà a carregar automàticament en visites posteriors. Si vol tenir-la en més d'un dispositiu, ha de consultar el codi també des de cada dispositiu.
4. A cada visita, obre el panell des del mòbil i prem **Escaneja el QR del client**. Permet l'accés a la càmera i apunta al QR. Si no pots escanejar, escriu el codi i prem **Consultar targeta**.
5. El panell indicarà si cal cobrar 5 € o si hi ha talls gratuïts disponibles. Si cobra el tall, prem **Cobrar 5 € i registrar tall pagat**. Si el client utilitza una recompensa, prem **Bescanviar tall gratuït (no cobrar)**.

El panell només actualitza el recompte després que premis una de les accions. Cada cinc talls pagats s'afegeix un tall gratuït i es reinicia el recompte. Si hi ha més d'un tall gratuït pendent, es conserva fins que el bescanviïs. L'escàner necessita HTTPS i permís de càmera; l'adreça de Vercel ja utilitza HTTPS.

La vinculació del client es desa al navegador d'aquell dispositiu. Es pot treure amb **Desvincular aquest dispositiu**; això només esborra el recordatori local i no elimina la targeta ni el seu progrés. Si s'esborren les dades del navegador o s'utilitza un altre navegador, cal tornar a introduir o escanejar el codi.
