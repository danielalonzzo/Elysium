#!/usr/bin/env node
/**
 * Publica y comprueba la autenticación del correo de Elysium (DMARC, el SPF de
 * los dominios que no envían y los CNAME de DKIM de IONOS).
 * El porqué de cada valor está en `scripts/email-auth.md`.
 *
 *   node scripts/publish-email-auth.mjs --check            comprueba por DoH, sin token
 *   CF_DNS_TOKEN=… node scripts/publish-email-auth.mjs     crea o corrige en Cloudflare
 *
 * El token necesita Zone.DNS Edit sobre las cuatro zonas; el de `wrangler` solo
 * lee. Nunca pisa un SPF que ya exista con otro valor: se detiene y lo dice.
 */

const API = 'https://api.cloudflare.com/client/v4';
const TTL = 3600;
const REPORTS = 'mailto:info@elysiumdr.eu';
// Se sube a `quarantine` y luego a `reject` con informes limpios (ver la guía).
const DMARC_EU_POLICY = 'none';

const RECORDS = [
  // elysiumdr.eu envía (IONOS): DMARC en observación y autorización de informes ajenos.
  {zone: 'elysiumdr.eu', name: '_dmarc.elysiumdr.eu', kind: 'dmarc', value: `v=DMARC1; p=${DMARC_EU_POLICY}; rua=${REPORTS}; adkim=r; aspf=r`},
  {zone: 'elysiumdr.eu', name: 'elysiumdr.com._report._dmarc.elysiumdr.eu', kind: 'dmarc', value: 'v=DMARC1'},
  {zone: 'elysiumdr.eu', name: 'elysiumdr.pt._report._dmarc.elysiumdr.eu', kind: 'dmarc', value: 'v=DMARC1'},
  {zone: 'elysiumdr.eu', name: 'elysiumdr.es._report._dmarc.elysiumdr.eu', kind: 'dmarc', value: 'v=DMARC1'},
  // elysiumdr.com tiene buzón en IONOS: igual que .eu, en observación.
  {zone: 'elysiumdr.com', name: '_dmarc.elysiumdr.com', kind: 'dmarc', value: `v=DMARC1; p=none; rua=${REPORTS}`},
  // .pt y .es no envían: nadie puede enviar en su nombre.
  {zone: 'elysiumdr.pt', name: 'elysiumdr.pt', kind: 'spf', value: 'v=spf1 -all'},
  {zone: 'elysiumdr.pt', name: '_dmarc.elysiumdr.pt', kind: 'dmarc', value: `v=DMARC1; p=reject; rua=${REPORTS}`},
  {zone: 'elysiumdr.es', name: 'elysiumdr.es', kind: 'spf', value: 'v=spf1 -all'},
  {zone: 'elysiumdr.es', name: '_dmarc.elysiumdr.es', kind: 'dmarc', value: `v=DMARC1; p=reject; rua=${REPORTS}`},
];
// SPF que ya están bien y solo se comprueban.
const EXPECTED_SPF = [
  {name: 'elysiumdr.eu', includes: 'include:_spf-eu.ionos.com'},
  {name: 'elysiumdr.com', includes: 'include:_spf-eu.ionos.com'},
];

// DKIM: los CNAME que el panel de IONOS da para cada dominio (Dominios → DNS,
// 18/11/2026). IONOS firma con su clave; el CNAME solo la hace visible.
const DKIM = [
  {zone: 'elysiumdr.eu', selector: 's1-ionos', target: 's1.dkim.ionos.com'},
  {zone: 'elysiumdr.eu', selector: 's2-ionos', target: 's2.dkim.ionos.com'},
  {zone: 'elysiumdr.eu', selector: 's42582890', target: 's42582890.dkim.ionos.com'},
  {zone: 'elysiumdr.com', selector: 's1-ionos', target: 's1.dkim.ionos.com'},
  {zone: 'elysiumdr.com', selector: 's2-ionos', target: 's2.dkim.ionos.com'},
];

const clean = (txt) => String(txt).replace(/^"|"$/g, '').replace(/"\s*"/g, '').trim();
const startsWith = (kind) => (txt) => clean(txt).toLowerCase().startsWith(kind === 'spf' ? 'v=spf1' : 'v=dmarc1');

// ── Comprobación por DNS-over-HTTPS (como lo ve quien recibe el correo) ─────
async function doh(name, type) {
  const res = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, {headers: {accept: 'application/dns-json'}});
  const body = await res.json();
  return body.Answer || [];
}

async function check() {
  let ok = true;
  const line = (good, name, msg) => { if (!good) ok = false; console.log(`  ${good ? '✓' : '✗'} ${name.padEnd(44)} ${msg}`); };
  console.log('SPF de los dominios que envían:');
  for (const {name, includes} of EXPECTED_SPF) {
    const spf = (await doh(name, 'TXT')).filter((a) => a.type === 16).map((a) => clean(a.data)).filter(startsWith('spf'));
    line(spf.length === 1 && spf[0].includes(includes), name, spf.length ? spf.join(' | ') : 'sin SPF');
  }
  console.log('DMARC, informes y SPF de bloqueo:');
  for (const r of RECORDS) {
    const found = (await doh(r.name, 'TXT')).filter((a) => a.type === 16).map((a) => clean(a.data)).filter(startsWith(r.kind));
    const good = found.length === 1 && found[0] === r.value;
    line(good, r.name, good ? r.value : found.length ? `distinto: ${found.join(' | ')}` : 'no existe');
  }
  console.log('DKIM (CNAME hacia las claves de IONOS):');
  for (const {zone, selector, target} of DKIM) {
    const name = `${selector}._domainkey.${zone}`;
    const answers = await doh(name, 'TXT');
    const cname = answers.find((x) => x.type === 5);
    const key = answers.filter((x) => x.type === 16).map((x) => clean(x.data)).find((t) => /(^|;)\s*p=/.test(t));
    const pointed = cname && cname.data.replace(/\.$/, '') === target;
    // s42582890 aún no tiene clave en IONOS: basta con que el CNAME apunte bien.
    line(pointed, name, pointed ? (key ? 'CNAME correcto, clave publicada' : 'CNAME correcto (IONOS aún no publica esa clave)') : 'no existe');
  }
  return ok;
}

if (process.argv.includes('--check')) {
  process.exit((await check()) ? 0 : 1);
}

// ── Escritura en Cloudflare ─────────────────────────────────────────────────
const token = process.env.CF_DNS_TOKEN;
if (!token) {
  console.error('✗ Falta CF_DNS_TOKEN (Zone.DNS Edit sobre elysiumdr.eu, .com, .pt y .es). Para solo comprobar: --check');
  process.exit(1);
}

async function cf(path, init = {}) {
  const res = await fetch(API + path, {...init, headers: {Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers}});
  const body = await res.json().catch(() => ({}));
  // Cloudflare responde 200 con `success:false` cuando el token se queda corto.
  if (!body.success) throw new Error(`${init.method || 'GET'} ${path}: ${JSON.stringify(body.errors || body)}`);
  return body.result;
}

const zoneIds = new Map();
async function zoneId(zone) {
  if (!zoneIds.has(zone)) {
    const [found] = await cf(`/zones?name=${zone}`);
    if (!found) throw new Error(`La cuenta del token no ve la zona ${zone}.`);
    zoneIds.set(zone, found.id);
  }
  return zoneIds.get(zone);
}

async function upsertTxt(r) {
  const id = await zoneId(r.zone);
  const existing = (await cf(`/zones/${id}/dns_records?type=TXT&name=${encodeURIComponent(r.name)}&per_page=100`)).filter((x) => startsWith(r.kind)(x.content));
  if (existing.length > 1) throw new Error(`${r.name} tiene ${existing.length} registros ${r.kind.toUpperCase()}: un dominio solo puede tener uno. Arréglalo a mano.`);
  const payload = JSON.stringify({type: 'TXT', name: r.name, content: `"${r.value}"`, ttl: TTL});
  if (!existing.length) {
    await cf(`/zones/${id}/dns_records`, {method: 'POST', body: payload});
    return console.log(`  ✓ creado      ${r.name}  →  ${r.value}`);
  }
  if (clean(existing[0].content) === r.value) return console.log(`  · ya estaba   ${r.name}`);
  if (r.kind === 'spf') throw new Error(`${r.name} ya tiene un SPF distinto («${clean(existing[0].content)}»). No se pisa: alguien puede estar enviando con él.`);
  await cf(`/zones/${id}/dns_records/${existing[0].id}`, {method: 'PUT', body: payload});
  console.log(`  ✓ corregido   ${r.name}  →  ${r.value}  (antes: ${clean(existing[0].content)})`);
}

async function upsertDkim({zone, selector, target}) {
  const id = await zoneId(zone);
  const name = `${selector}._domainkey.${zone}`;
  const existing = await cf(`/zones/${id}/dns_records?name=${encodeURIComponent(name)}`);
  if (existing.some((x) => x.type !== 'CNAME')) throw new Error(`${name} ya tiene un registro que no es CNAME. Revísalo a mano.`);
  // Sin proxy: con la nube naranja el CNAME no resuelve como clave DKIM.
  const payload = JSON.stringify({type: 'CNAME', name, content: target, ttl: TTL, proxied: false});
  if (!existing.length) await cf(`/zones/${id}/dns_records`, {method: 'POST', body: payload});
  else if (existing[0].content !== target || existing[0].proxied) await cf(`/zones/${id}/dns_records/${existing[0].id}`, {method: 'PUT', body: payload});
  else return console.log(`  · ya estaba   ${name}`);
  console.log(`  ✓ DKIM        ${name}  →  ${target}  (DNS only)`);
}

try {
  for (const r of RECORDS) await upsertTxt(r);
  for (const d of DKIM) await upsertDkim(d);
} catch (error) {
  console.error(`✗ ${error.message}`);
  process.exit(1);
}
console.log('\nComprobación (los cambios pueden tardar unos minutos en verse por DoH):');
await check();
