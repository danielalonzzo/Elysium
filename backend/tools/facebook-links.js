'use strict';

/**
 * Los enlaces de Facebook, en la única forma que abre desde Google Cloud.
 *
 * Facebook enseña el mismo video público en muchas direcciones, pero a una IP
 * de un centro de datos le responde distinto en cada una (comprobado desde
 * Cloud Run el 16/12/2026, con un directo ya terminado):
 *
 *   /watch/?v=ID, /pagina/videos/ID, /reel/ID   el video
 *   /share/v/CODIGO                             302 → story.php → /login/
 *   /story.php?story_fbid=ID, /video.php?v=ID   /login/
 *
 * El botón «Compartir» siempre da la segunda, así que yt-dlp acababa en la
 * página de inicio de sesión y contestaba «Unsupported URL». La salida está en
 * la primera redirección: ya trae el identificador del video. Aquí se lee y se
 * pide `/watch/?v=ID`, que es público y no necesita cuenta.
 */

// Solo se sigue una redirección si sigue dentro de Facebook: por eso esta
// petición no necesita el proxy que filtra las redes privadas.
const FACEBOOK_HOSTS = Object.freeze(['facebook.com', 'fb.watch', 'fb.com']);
const VIDEO_ID = /^\d{6,25}$/;
const VIDEO_PATHS = Object.freeze([
  /^\/reel\/(\d+)\/?$/,
  // /pagina/videos/ID, con o sin el título o la colección (vb.123) en medio.
  /^\/[^/]+\/videos\/(?:[^/]+\/)?(\d+)\/?$/
]);
const ID_PARAMETERS = Object.freeze(['v', 'video_id', 'story_fbid']);
const ID_PAGES = /^\/(?:watch(?:\/live)?|video\.php|video\/video\.php|video\/embed|story\.php|permalink\.php)\/?$/;
// Envuelven otra dirección: el reproductor incrustado y el inicio de sesión.
const WRAPPERS = Object.freeze([[/^\/plugins\/video\.php$/, 'href'], [/^\/login(?:\.php|\/.*)?$/, 'next']]);
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 8000;

function facebookUrl(value) {
  let url;
  try {
    url = new URL(String(value || ''));
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  const known = FACEBOOK_HOSTS.some(candidate => host === candidate || host.endsWith(`.${candidate}`));
  return known && ['http:', 'https:'].includes(url.protocol) && !url.port ? url : null;
}

/** El identificador numérico del video que nombra la dirección, si lo nombra. */
function facebookVideoId(value, depth = 0) {
  const url = facebookUrl(value);
  if (!url) return null;
  for (const [pattern, parameter] of WRAPPERS) {
    if (pattern.test(url.pathname)) {
      return depth < 2 ? facebookVideoId(url.searchParams.get(parameter), depth + 1) : null;
    }
  }
  for (const pattern of VIDEO_PATHS) {
    const id = pattern.exec(url.pathname)?.[1];
    if (id && VIDEO_ID.test(id)) return id;
  }
  if (!ID_PAGES.test(url.pathname)) return null;
  // Un `story_fbid` también puede ser «pfbid…»: ese no sirve para /watch/.
  return ID_PARAMETERS.map(name => url.searchParams.get(name)).find(id => VIDEO_ID.test(id || '')) || null;
}

/** Los del botón «Compartir»: no dicen qué video es hasta que se abren. */
function isFacebookShortLink(value) {
  const url = facebookUrl(value);
  if (!url) return false;
  return /(?:^|\.)fb\.watch$/i.test(url.hostname) ? url.pathname.length > 1 : /^\/share\/./.test(url.pathname);
}

/**
 * La dirección que hay que darle a yt-dlp. Lo que no es de Facebook, o no se
 * sabe leer, vuelve tal cual: que decida yt-dlp y explique él el fallo.
 */
async function resolveFacebookUrl(value, { fetchImpl = globalThis.fetch, signal = null, timeoutMs = TIMEOUT_MS } = {}) {
  const watch = id => `https://www.facebook.com/watch/?v=${id}`;
  const known = facebookVideoId(value);
  if (known) return watch(known);
  if (!isFacebookShortLink(value)) return value;

  const timeout = AbortSignal.timeout(timeoutMs);
  let current = value;
  try {
    for (let hop = 0; hop < MAX_REDIRECTS; hop += 1) {
      const response = await fetchImpl(current, {
        method: 'GET',
        redirect: 'manual',
        // Con un User-Agent de navegador completo, Facebook responde 400.
        headers: { 'User-Agent': 'Mozilla/5.0', Accept: 'text/html' },
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      });
      const location = response.headers.get('location');
      response.body?.cancel().catch(() => {});
      const next = location ? facebookUrl(new URL(location, current).href) : null;
      if (!next) return value;
      const id = facebookVideoId(next.href);
      if (id) return watch(id);
      current = next.href;
    }
  } catch {
    // Sin respuesta a tiempo: yt-dlp lo intentará con el enlace original.
  }
  return value;
}

module.exports = { facebookVideoId, isFacebookShortLink, resolveFacebookUrl };
