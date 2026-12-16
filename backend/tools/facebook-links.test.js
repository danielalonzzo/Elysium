'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { facebookVideoId, isFacebookShortLink, resolveFacebookUrl } = require('./facebook-links');

const ID = '1716196186797915';
const WATCH = `https://www.facebook.com/watch/?v=${ID}`;

/** Un Facebook de mentira: cada dirección, con su redirección (o ninguna). */
function facebook(redirects) {
  const visited = [];
  const fetchImpl = async (url, options) => {
    visited.push(url);
    assert.equal(options.redirect, 'manual');
    const location = redirects[url];
    return new Response(null, location ? { status: 302, headers: { location } } : { status: 200 });
  };
  return { fetchImpl, visited };
}

test('lee el video en todas las direcciones que lo nombran', () => {
  for (const url of [
    WATCH,
    `https://www.facebook.com/watch/live/?ref=search&v=${ID}`,
    `https://m.facebook.com/watch/?v=${ID}&_rdr`,
    `https://www.facebook.com/video.php?v=${ID}`,
    `https://www.facebook.com/reel/${ID}/?s=ifu`,
    `https://www.facebook.com/ulacitcostarica/videos/${ID}/`,
    `https://www.facebook.com/ulacitcostarica/videos/primera-graduaci%C3%B3n-ulacit-2026/${ID}/?mibextid=wwXIfr`,
    `https://www.facebook.com/pagina/videos/vb.22819070941/${ID}/?type=2&theater`,
    `https://www.facebook.com/story.php?story_fbid=${ID}&id=100064736854459&mibextid=wwXIfr`,
    `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(`https://www.facebook.com/a/videos/${ID}/`)}&width=560`,
    `https://www.facebook.com/login/?next=${encodeURIComponent(`https://www.facebook.com/story.php?story_fbid=${ID}&id=1`)}`
  ]) {
    assert.equal(facebookVideoId(url), ID, url);
  }
});

test('no inventa un video donde no lo hay', () => {
  for (const url of [
    'https://www.facebook.com/ulacitcostarica',
    'https://www.facebook.com/share/v/1CdUb7DUAY/',
    'https://www.facebook.com/story.php?story_fbid=pfbid0Fnzhm8UuzjBY&id=100073071055552',
    'https://www.facebook.com/photo/?fbid=1436189921889593',
    'https://www.facebook.com/groups/1645456212344334/posts/3737828833107051/',
    `https://www.youtube.com/watch?v=${ID}`,
    `https://facebook.com.example.org/watch/?v=${ID}`,
    `https://www.facebook.com:8443/watch/?v=${ID}`,
    'no es un enlace'
  ]) {
    assert.equal(facebookVideoId(url), null, url);
  }
});

test('distingue los enlaces del botón «Compartir»', () => {
  for (const url of ['https://www.facebook.com/share/v/1CdUb7DUAY/', 'https://www.facebook.com/share/1CdUb7DUAY/', 'https://fb.watch/abc123/']) {
    assert.equal(isFacebookShortLink(url), true, url);
  }
  for (const url of [WATCH, 'https://fb.watch/', 'https://www.facebook.com/sharer.php?u=x', 'https://example.org/share/v/1/']) {
    assert.equal(isFacebookShortLink(url), false, url);
  }
});

test('el enlace compartido de un directo terminado lleva a su video', async () => {
  // Lo que Facebook contestó a Cloud Run el 16/12/2026.
  const share = 'https://www.facebook.com/share/v/1CdUb7DUAY/?mibextid=wwXIfr';
  const { fetchImpl, visited } = facebook({
    [share]: `https://www.facebook.com/story.php?story_fbid=${ID}&id=100064736854459&mibextid=wwXIfr&rdid=KiEHYlquMYqdRNvJ`
  });
  assert.equal(await resolveFacebookUrl(share, { fetchImpl }), WATCH);
  assert.deepEqual(visited, [share]);
});

test('una dirección que ya dice el video no pide nada', async () => {
  const { fetchImpl, visited } = facebook({});
  assert.equal(await resolveFacebookUrl(`https://www.facebook.com/video.php?v=${ID}`, { fetchImpl }), WATCH);
  assert.equal(await resolveFacebookUrl('https://www.tiktok.com/@a/video/1', { fetchImpl }), 'https://www.tiktok.com/@a/video/1');
  assert.deepEqual(visited, []);
});

test('sigue varias redirecciones, pero nunca fuera de Facebook', async () => {
  const short = 'https://fb.watch/abc123/';
  const hops = facebook({ [short]: 'https://www.facebook.com/share/v/xyz/', 'https://www.facebook.com/share/v/xyz/': `/reel/${ID}/` });
  assert.equal(await resolveFacebookUrl(short, hops), WATCH);

  const outside = facebook({ [short]: `http://169.254.169.254/watch/?v=${ID}` });
  assert.equal(await resolveFacebookUrl(short, outside), short);
  assert.deepEqual(outside.visited, [short]);

  const loop = facebook({ [short]: short });
  assert.equal(await resolveFacebookUrl(short, loop), short);
  assert.equal(loop.visited.length, 4);
});

test('si Facebook no responde, se queda el enlace original', async () => {
  const share = 'https://www.facebook.com/share/v/1CdUb7DUAY/';
  assert.equal(await resolveFacebookUrl(share, { fetchImpl: async () => { throw new Error('ECONNRESET'); } }), share);
  assert.equal(await resolveFacebookUrl(share, facebook({})), share);
  const slow = (_url, { signal }) => new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
  // El temporizador de AbortSignal.timeout no mantiene vivo el proceso.
  const alive = setTimeout(() => {}, 1000);
  assert.equal(await resolveFacebookUrl(share, { fetchImpl: slow, timeoutMs: 20 }), share);
  clearTimeout(alive);
});
