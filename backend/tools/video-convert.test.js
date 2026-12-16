'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { ATTEMPTS, buildConvertArguments, convertToMp4, needsConversion, progressReader, readProbe } = require('./video-convert');
const { DEFAULT_SETTINGS } = require('./video-routes');

const VP9 = { index: 0, codec: 'vp9', width: 3840, height: 2160, hdr: false, audio: { index: 1, codec: 'aac', channels: 2 }, duration: 60 };
const valueOf = (args, flag) => args[args.indexOf(flag) + 1];

test('solo convierte lo que QuickTime no abre', () => {
  for (const codec of ['vp8', 'vp9', 'av1', 'theora']) assert.equal(needsConversion({ ...VP9, codec }), true, codec);
  for (const codec of ['h264', 'hevc', 'mpeg4', '']) assert.equal(needsConversion({ ...VP9, codec }), false, codec);
  assert.equal(needsConversion(null), false);
});

test('lee ffprobe y no confunde la carátula con el video', () => {
  const probe = readProbe(JSON.stringify({
    streams: [
      { index: 0, codec_type: 'video', codec_name: 'mjpeg', disposition: { attached_pic: 1 } },
      { index: 1, codec_type: 'audio', codec_name: 'opus', channels: 6 },
      { index: 2, codec_type: 'video', codec_name: 'av1', width: 3840, height: 1607, color_transfer: 'smpte2084', disposition: { attached_pic: 0 } }
    ],
    format: { duration: '12.5' }
  }));
  assert.deepEqual(probe, { index: 2, codec: 'av1', width: 3840, height: 1607, hdr: true, audio: { index: 1, codec: 'opus', channels: 6 }, duration: 12.5 });
  assert.equal(readProbe('no es json'), null);
  assert.equal(readProbe('{"streams":[{"codec_type":"audio"}]}'), null);
});

test('los argumentos de ffmpeg: H.264 que abre en todas partes', () => {
  const args = buildConvertArguments({ input: '/tmp/a.mp4', output: '/tmp/b.mp4', probe: VP9, attempt: ATTEMPTS[0] });
  assert.equal(valueOf(args, '-c:v'), 'libx264');
  assert.equal(valueOf(args, '-pix_fmt'), 'yuv420p');
  assert.equal(valueOf(args, '-c:a'), 'copy');
  assert.equal(valueOf(args, '-movflags'), '+faststart');
  assert.equal(args.at(-1), '/tmp/b.mp4');
  assert.ok(!args.includes('-vf'));

  const odd = buildConvertArguments({ input: 'a', output: 'b', probe: { ...VP9, height: 1607, hdr: true, audio: { index: 1, codec: 'opus', channels: 6 } }, attempt: ATTEMPTS[2] });
  assert.match(valueOf(odd, '-vf'), /^zscale=t=linear.*tonemap.*scale=trunc\(iw\/2\)\*2/);
  assert.equal(valueOf(odd, '-c:a'), 'aac');
  assert.equal(valueOf(odd, '-b:a'), '384k');
  assert.equal(valueOf(odd, '-preset'), 'ultrafast');
  assert.ok(buildConvertArguments({ input: 'a', output: 'b', probe: { ...VP9, audio: null }, attempt: ATTEMPTS[0] }).includes('-an'));
});

test('lee el progreso por bloques', () => {
  const blocks = [];
  const read = progressReader(block => blocks.push({ ...block }));
  for (const line of ['frame=0', 'out_time_us=N/A', 'total_size=N/A', 'progress=continue', 'out_time_us=2500000', 'total_size=1000', 'progress=end']) read(line);
  assert.deepEqual(blocks, [{ seconds: 0, bytes: 0 }, { seconds: 2.5, bytes: 1000 }]);
});

/* ── Con el ffmpeg de verdad, si está ────────────────────────────────────── */

const encoders = spawnSync('ffmpeg', ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout || '';
const filters = spawnSync('ffmpeg', ['-hide_banner', '-filters'], { encoding: 'utf8' }).stdout || '';
const without = pattern => (/libx264/.test(encoders) && pattern.test(encoders) ? false : 'falta un códec en el ffmpeg de esta máquina');

async function convertReal(t, name, encodeArguments) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'elysium-convert-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const input = path.join(dir, name);
  const made = spawnSync('ffmpeg', ['-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=321x181:rate=25', '-f', 'lavfi', '-i', 'sine=frequency=440',
    '-t', '1', ...encodeArguments, input], { encoding: 'utf8' });
  assert.equal(made.status, 0, made.stderr);
  const events = [];
  const result = await convertToMp4({ path: input, size: fs.statSync(input).size }, dir, {
    settings: { ...DEFAULT_SETTINGS, progressIntervalMs: 0 },
    signal: new AbortController().signal,
    deadline: Date.now() + 60000,
    onStage: stage => events.push(stage),
    onProgress: event => events.push(event)
  });
  const streams = result?.path && JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', result.path], { encoding: 'utf8' }).stdout);
  return { dir, events, result, streams };
}

test('un .webm en VP9 y Opus sale en MP4 con H.264 y AAC', { skip: without(/libvpx-vp9/) }, async t => {
  const { dir, events, result, streams } = await convertReal(t, 'Clip ñ.webm', ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-pix_fmt', 'yuv420p', '-c:a', 'libopus']);
  assert.equal(result.from, 'vp9');
  assert.equal(path.basename(result.path), 'Clip ñ.mp4');
  const [video, audio] = ['video', 'audio'].map(type => streams.streams.find(stream => stream.codec_type === type));
  assert.deepEqual([video.codec_name, video.codec_tag_string, video.pix_fmt, video.width, video.height], ['h264', 'avc1', 'yuv420p', 320, 180]);
  assert.equal(audio.codec_name, 'aac');
  assert.ok(Math.abs(Number(streams.format.duration) - 1) < 0.1);
  assert.equal(events[0], 'converting');
  assert.ok(events.some(event => event.kind === 'convert'));
  // Ni el original ni el fichero a medias: ocupan memoria.
  assert.deepEqual(fs.readdirSync(dir), ['Clip ñ.mp4'].map(name => fs.readdirSync(dir).find(found => found.normalize() === name.normalize())));
});

test('un H.264 se entrega tal cual', { skip: without(/libx264/) }, async t => {
  const { events, result } = await convertReal(t, 'clip.mp4', ['-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'scale=320:180', '-c:a', 'aac']);
  assert.equal(result, null);
  assert.deepEqual(events, []);
});

test('un HDR se pasa a SDR, no sale gris', { skip: without(/libvpx-vp9/) || (/zscale/.test(filters) ? false : 'sin zscale') }, async t => {
  const { streams } = await convertReal(t, 'hdr.webm', ['-c:v', 'libvpx-vp9', '-deadline', 'realtime', '-cpu-used', '8', '-pix_fmt', 'yuv420p10le',
    '-color_trc', 'smpte2084', '-color_primaries', 'bt2020', '-colorspace', 'bt2020nc', '-c:a', 'libopus']);
  const video = streams.streams.find(stream => stream.codec_type === 'video');
  assert.deepEqual([video.codec_name, video.pix_fmt, video.color_transfer], ['h264', 'yuv420p', 'bt709']);
});
