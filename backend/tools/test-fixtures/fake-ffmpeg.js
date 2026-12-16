'use strict';

/**
 * Un ffmpeg (y un ffprobe, si le piden `-show_streams`) de mentira. Lee en la
 * primera línea del fichero lo que `fake-yt-dlp.js` dejó escrito:
 *
 *   {"codec":"vp9","mode":"ok"}       se convierte con el primer ajuste
 *   …"mode":"rushed"                  solo `ultrafast` llega a tiempo
 *   …"mode":"hopeless"                ninguno llega
 *   …"mode":"broken"                  ffmpeg falla
 *
 * Un fichero sin esa línea es un H.264 normal.
 */
const fs = require('node:fs');

const args = process.argv.slice(2);
if (args.includes('-version')) {
  process.stdout.write('ffmpeg version 7.1.5-fake Copyright (c)\n');
  process.exit(0);
}

const probing = args.includes('-show_streams');
const input = probing ? args.at(-1) : args[args.indexOf('-i') + 1];
let source = { codec: 'h264', mode: 'ok' };
try {
  source = JSON.parse(fs.readFileSync(input, 'utf8').split('\n')[0]);
} catch { /* sin marca: H.264 */ }

if (probing) {
  process.stdout.write(JSON.stringify({
    streams: [
      { index: 0, codec_type: 'video', codec_name: source.codec, width: 3840, height: 2160, disposition: { attached_pic: 0 } },
      { index: 1, codec_type: 'audio', codec_name: 'aac', channels: 2 }
    ],
    format: { duration: '100.0' }
  }));
  process.exit(0);
}

const output = args.at(-1);
const preset = args[args.indexOf('-preset') + 1];
const block = (seconds, bytes, state) => process.stdout.write(`frame=1\ntotal_size=${bytes}\nout_time_us=${Math.round(seconds * 1e6)}\nspeed=1x\nprogress=${state}\n`);

if (source.mode === 'broken') {
  process.stderr.write('Error while decoding stream #0:0: Invalid data found when processing input\n');
  process.exit(1);
}
if (source.mode === 'hopeless' || (source.mode === 'rushed' && preset !== 'ultrafast')) {
  let seconds = 0;
  fs.writeFileSync(output, 'a medias');
  setInterval(() => block(seconds += 0.001, 10, 'continue'), 20);
} else {
  block(25, 200, 'continue');
  block(50, 400, 'continue');
  fs.writeFileSync(output, `h264 ${preset}\n${'0'.repeat(800)}`);
  block(100, 805, 'end');
}
