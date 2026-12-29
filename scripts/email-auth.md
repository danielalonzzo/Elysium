# Autenticación del correo (SPF, DKIM y DMARC)

Desde febrero de 2024 Gmail, Yahoo y Outlook envían a spam, o rechazan, el
correo de un dominio que no demuestra con SPF, DKIM y DMARC que el mensaje es
suyo. Como los registros DNS-AID (`dns-aid.md`), esto vive en las zonas DNS de
Cloudflare y no en el repositorio: un push no lo crea ni lo repara. Lo aplica
`scripts/publish-email-auth.mjs`.

## Quién envía correo como Elysium

Todo sale de **`@elysiumdr.eu` por el SMTP de IONOS** (`smtp.ionos.es`): los
correos de venta que se mandan a mano desde el buzón y los del backend
(`backend/platform-server.js`: agenda, recordatorios, recuperación de
contraseña), con `info@`, `daniel.morales@`, `daniel.avila@` y
`social.media@`. Ningún código envía desde `.pt`, `.es` ni `.com`. Firebase
Auth, si envía algo, lo hace desde `firebaseapp.com`, que no es nuestro dominio
y no le afecta DMARC.

Estado el 18/11/2026, comprobado por DNS-over-HTTPS:

| Dominio | MX | SPF | DKIM | DMARC |
|---|---|---|---|---|
| `elysiumdr.eu` | IONOS | `include:_spf-eu.ionos.com ~all` | no aparece con los selectores habituales de IONOS | no existe |
| `elysiumdr.com` | IONOS (sin buzones) | `include:_spf-eu.ionos.com ~all` | no publicado | no existe |
| `elysiumdr.pt` | ninguno | ninguno | — | no existe |
| `elysiumdr.es` | ninguno | ninguno | — | no existe |

## Qué se publica

**`elysiumdr.eu`, el que envía:**

- **DKIM.** La clave la genera IONOS y la firma la pone su servidor. El panel
  de IONOS (Dominios y SSL → `elysiumdr.eu` → DNS) enseña los registros que
  tendría si su DNS estuviera activo; como la zona está en Cloudflare, hay que
  copiarlos allí. Son tres CNAME, **siempre en «DNS only» (nube gris)**, porque
  con el proxy naranja no resuelven como DKIM:
  `s1-ionos._domainkey → s1.dkim.ionos.com`,
  `s2-ionos._domainkey → s2.dkim.ionos.com` y
  `s42582890._domainkey → s42582890.dkim.ionos.com` (este último aún sin clave
  publicada por IONOS el 18/11/2026; se deja apuntado por si IONOS firma con
  él). IONOS propone también `_dmarc → dmarc.ionos.es` (`p=none` sin informes):
  no se usa, porque el DMARC propio sí manda informes.
- **DMARC** en `_dmarc.elysiumdr.eu`:
  `v=DMARC1; p=none; rua=mailto:info@elysiumdr.eu; adkim=r; aspf=r`.
  Empieza en `p=none`, que no bloquea nada y hace que los grandes proveedores
  manden un informe diario a `info@`. Ver «Subir la política».
- El **SPF** ya está bien y no se toca.

**`elysiumdr.com`:** tiene buzón en IONOS, así que se trata igual que `.eu`,
con DMARC en `p=none`. Si algún día se confirma que no envía nada, puede
bajar a `p=reject` como `.pt` y `.es`.

**`elysiumdr.pt` y `elysiumdr.es`, que no envían:** se blindan para que nadie
pueda suplantarlos (un correo falso «de» `elysiumdr.pt` hoy no lo frena nada,
y el dominio que aparece en todas las firmas es justo ese):

- SPF `v=spf1 -all`: ningún servidor puede enviar en su nombre.
- DMARC `v=DMARC1; p=reject; rua=mailto:info@elysiumdr.eu`.

**Informes cruzados.** Que `.com`, `.pt` y `.es` manden sus informes a una
dirección de `.eu` exige que `.eu` lo autorice (RFC 7489 §7.1), o los
proveedores los descartan:
`elysiumdr.com._report._dmarc.elysiumdr.eu`,
`elysiumdr.pt._report._dmarc.elysiumdr.eu` y
`elysiumdr.es._report._dmarc.elysiumdr.eu`, los tres con `v=DMARC1`.

## La trampa del `_dmarc` de IONOS

Al pasar los dominios a Cloudflare se importó un **CNAME `_dmarc` →
`dmarc.ionos.es` con la nube naranja** en `elysiumdr.eu` y `elysiumdr.com`. Con
proxy, Cloudflare contesta a ese nombre con sus propias IP y ningún TXT, así que
para quien recibe el correo **no había DMARC** aunque el panel enseñara un
registro. Y un nombre con CNAME no admite otro registro: el TXT propio no se
puede crear hasta borrar ese CNAME. Lo mismo vale para cualquier CNAME de
correo (`_domainkey`, `autodiscover`): siempre «DNS only».

## Cómo aplicarlo

```bash
node scripts/publish-email-auth.mjs --check
```

Comprueba por DoH todo lo de arriba, sin token y sin cambiar nada.

```bash
CF_DNS_TOKEN=… node scripts/publish-email-auth.mjs
```

Crea o corrige DMARC, las autorizaciones de informes, el SPF de `.pt` y `.es` y los CNAME de DKIM.
Hace falta un token con **Zone.DNS Edit** sobre las cuatro zonas (el de
`wrangler` solo es de lectura y devuelve 403; se crea como el de DNS-AID).
No pisa un SPF que ya exista con otro valor: se detiene y lo dice.

Publica también los CNAME de DKIM de `elysiumdr.eu` y `elysiumdr.com`.

## Comprobar que funciona

1. Enviar un correo desde el buzón de IONOS a una cuenta de Gmail → «Mostrar
   original». Tienen que salir `SPF: PASS`, `DKIM: PASS` y `DMARC: PASS`, y
   `DKIM` con `d=elysiumdr.eu` (si firma con un dominio de IONOS, DMARC no lo
   cuenta como alineado).
2. [mail-tester.com](https://www.mail-tester.com) puntúa un envío real y dice
   qué falla.
3. Los informes de DMARC llegan a `info@` como XML adjunto, uno al día por
   proveedor. Se leen con un visor gratuito (por ejemplo dmarcian o Postmark
   DMARC); lo que importa es que todo lo legítimo salga con SPF o DKIM
   alineados.

## Subir la política

Con dos a cuatro semanas de informes limpios (todo lo que es nuestro pasa),
`elysiumdr.eu` sube a `p=quarantine` y, un mes después, a `p=reject`: se
cambia `DMARC_EU_POLICY` en el script y se vuelve a ejecutar. Subir antes de
tiempo manda a spam los correos de cualquier servicio que se haya olvidado
(un formulario, una herramienta de facturación que envíe en nuestro nombre).
