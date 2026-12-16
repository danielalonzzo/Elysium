'use strict';

/**
 * Todo video se entrega en MP4 con H.264, sin preguntar.
 *
 * yt-dlp ya elige H.264 cuando la plataforma lo tiene. Cuando no —YouTube por
 * encima de 1080p, los .webm de otros sitios—, lo que llega es VP9 o AV1, que
 * QuickTime, Keynote y muchos editores no abren aunque vaya dentro de un .mp4.
 * Aquí se mira el fichero ya descargado (no lo que prometía la plataforma) y,
 * si hace falta, ffmpeg lo convierte y cuenta el progreso.
 *
 * El límite es el tiempo: Cloud Run corta cualquier petición a la hora, y la
 * conversión ocurre dentro de ella. Medido allí el 16/12/2026 con un 4K a 60
 * cuadros: `veryfast` va a la velocidad del video en un procesador bueno y a
 * la mitad en uno malo, y no se elige cuál toca. Por eso no se calcula nada de
 * antemano: se empieza por la mejor calidad, se mira el ritmo real y, si no va
 * a llegar, se vuelve a empezar con un ajuste más rápido. Si ni el último
 * llega, se entrega el original y se dice: es mejor que perder la descarga.
 */
const fs = require('node:fs/promises');
const path = require('node:path');
const { log, runProcess } = require('./workspace');

// Los que Apple no reproduce. HEVC sí se abre en QuickTime: se queda como está.
const CONVERTED_CODECS = new Set(['vp8', 'vp9', 'av1', 'theora']);
const HDR_TRANSFERS = new Set(['smpte2084', 'arib-std-b67']);
// Con `superfast` y `ultrafast`, un crf algo mayor para que no se dispare el
// tamaño: el mismo video pesa el doble y el cuádruple que con `veryfast`.
const ATTEMPTS = Object.freeze([
  Object.freeze({ preset: 'veryfast', crf: 20 }),
  Object.freeze({ preset: 'superfast', crf: 21 }),
  Object.freeze({ preset: 'ultrafast', crf: 23 })
]);
const OUTPUT_NAME = 'h264.partial.mp4';

/** Lo que hay que saber del fichero, de la respuesta JSON de ffprobe. */
function readProbe(stdout) {
  let info;
  try {
    info = JSON.parse(stdout);
  } catch {
    return null;
  }
  const streams = Array.isArray(info?.streams) ? info.streams : [];
  // La carátula de un fichero también es un flujo de «video».
  const video = streams.find(stream => stream.codec_type === 'video' && stream.disposition?.attached_pic !== 1);
  if (!video) return null;
  const audio = streams.find(stream => stream.codec_type === 'audio');
  const duration = Number(info.format?.duration);
  return {
    index: video.index,
    codec: String(video.codec_name || '').toLowerCase(),
    width: Number(video.width) || 0,
    height: Number(video.height) || 0,
    hdr: HDR_TRANSFERS.has(video.color_transfer),
    audio: audio ? { index: audio.index, codec: String(audio.codec_name || '').toLowerCase(), channels: Number(audio.channels) || 2 } : null,
    duration: Number.isFinite(duration) && duration > 0 ? duration : null
  };
}

function needsConversion(probe) {
  return Boolean(probe) && CONVERTED_CODECS.has(probe.codec);
}

function buildConvertArguments({ input, output, probe, attempt }) {
  const filters = [];
  // Un HDR pasado a 8 bits sin más sale gris y apagado.
  if (probe.hdr) {
    filters.push('zscale=t=linear:npl=100', 'format=gbrpf32le', 'zscale=p=bt709', 'tonemap=hable:desat=0', 'zscale=t=bt709:m=bt709:r=tv');
  }
  // H.264 en 4:2:0 no admite lados impares.
  if (probe.width % 2 || probe.height % 2) filters.push('scale=trunc(iw/2)*2:trunc(ih/2)*2');
  const audio = !probe.audio ? ['-an']
    : ['-map', `0:${probe.audio.index}`, ...(probe.audio.codec === 'aac' ? ['-c:a', 'copy']
      : ['-c:a', 'aac', '-b:a', probe.audio.channels > 2 ? '384k' : '192k'])];
  return [
    '-hide_banner', '-nostdin', '-y', '-loglevel', 'error', '-nostats', '-progress', 'pipe:1',
    '-i', input,
    '-map', `0:${probe.index}`,
    ...(filters.length ? ['-vf', filters.join(',')] : []),
    '-c:v', 'libx264', '-preset', attempt.preset, '-crf', String(attempt.crf), '-pix_fmt', 'yuv420p',
    ...audio,
    '-sn', '-dn',
    '-movflags', '+faststart',
    output
  ];
}

/** Junta las líneas `clave=valor` de `-progress` y avisa al cerrar cada bloque. */
function progressReader(onBlock) {
  let seconds = 0;
  let bytes = 0;
  return line => {
    const [key, value = ''] = String(line).split('=');
    const number = Number(value);
    if (key === 'out_time_us' && number > 0) seconds = number / 1e6;
    else if (key === 'total_size' && number > 0) bytes = number;
    else if (key === 'progress') onBlock({ seconds, bytes });
  };
}

/**
 * Convierte `file` si lo necesita. Devuelve `{ path, from, preset }`, o `null`
 * si ya servía o no se pudo saber qué es, o `{ from, failed }` si tocaba
 * convertirlo y no se consiguió: en esos casos el original sigue intacto.
 *
 * `acquire(signal)` es el turno de conversión: de una en una, que cada una ya
 * ocupa todos los procesadores. Se espera como mucho la mitad del tiempo que
 * queda: con menos, ya no daría para convertir.
 */
async function convertToMp4(file, dir, { settings, signal, deadline, acquire = async () => () => {}, onStage = () => {}, onProgress = () => {}, now = Date.now }) {
  const probed = await runProcess(
    settings.ffprobe,
    [...settings.ffprobeArgs, '-v', 'error', '-show_streams', '-show_format', '-of', 'json', file.path],
    { signal, collectStdout: true, timeoutMs: 60000 }
  );
  const probe = probed.code === 0 ? readProbe(probed.stdout) : null;
  if (!needsConversion(probe)) return null;

  const output = path.join(dir, OUTPUT_NAME);
  const maxBytes = Math.min(settings.maxBytes, settings.convertMaxBytes);
  const waiting = AbortSignal.timeout(Math.max(1, Math.floor((deadline - now()) / 2)));
  let release;
  try {
    release = await acquire(AbortSignal.any([signal, waiting]));
  } catch (error) {
    if (signal.aborted || !waiting.aborted) throw error;
    log('WARNING', 'video.not_converted', { from: probe.codec, reason: 'queue' });
    return { from: probe.codec, failed: 'queue' };
  }
  let reason = 'timeout';
  try {
    onStage('converting');
    for (const [index, attempt] of ATTEMPTS.entries()) {
      const started = now();
      if (deadline - started <= 0) break;
      const last = index === ATTEMPTS.length - 1;
      const stopper = new AbortController();
      let lastSentAt = 0;
      reason = 'timeout';
      const result = await runProcess(
        settings.ffmpeg,
        [...settings.ffmpegArgs, ...buildConvertArguments({ input: file.path, output, probe, attempt })],
        {
          signal: AbortSignal.any([signal, stopper.signal]),
          timeoutMs: deadline - started,
          onLine: progressReader(({ seconds, bytes }) => {
            const at = now();
            const elapsed = at - started;
            if (bytes > maxBytes) {
              reason = 'too_large';
              stopper.abort();
              return;
            }
            const done = probe.duration ? Math.min(1, seconds / probe.duration) : 0;
            const left = done > 0 ? (elapsed / done) - elapsed : null;
            // Al último intento se le da más margen: detrás ya no hay otro.
            if (left !== null && elapsed >= settings.convertJudgeMs * (last ? 2 : 1) && at + left > deadline) {
              stopper.abort();
              return;
            }
            if (at - lastSentAt < settings.progressIntervalMs) return;
            lastSentAt = at;
            onProgress({
              type: 'progress',
              part: 1,
              parts: 1,
              kind: 'convert',
              downloaded: bytes,
              total: null,
              percent: probe.duration ? Math.min(99, Math.round(done * 1000) / 10) : null,
              speed: null,
              eta: left === null ? null : Math.round(left / 1000)
            });
          })
        }
      );
      if (signal.aborted) return null;
      if (result.code === 0 && !result.aborted) {
        const size = (await fs.stat(output).catch(() => null))?.size || 0;
        if (size > 0 && size <= maxBytes) {
          const target = path.join(dir, `${path.parse(file.path).name}.mp4`);
          await fs.rm(file.path, { force: true });
          await fs.rename(output, target);
          log('INFO', 'video.converted', {
            from: probe.codec, width: probe.width, height: probe.height, seconds: probe.duration,
            preset: attempt.preset, bytesIn: file.size, bytesOut: size, ms: now() - started
          });
          return { path: target, from: probe.codec, preset: attempt.preset };
        }
        reason = 'too_large';
      } else if (!result.aborted && !result.timedOut) {
        // Ni lento ni cancelado: ffmpeg falló, y con otro ajuste fallaría igual.
        log('WARNING', 'video.convert_error', { from: probe.codec, detail: result.lines.filter(line => !/^\w+=/.test(line)).slice(-3).join(' | ').slice(0, 500) || String(result.error || '') });
        reason = 'failed';
        break;
      }
      // Más rápido es también más grande: si no cupo, no hay nada que probar.
      if (reason === 'too_large') break;
    }
    log('WARNING', 'video.not_converted', { from: probe.codec, width: probe.width, height: probe.height, seconds: probe.duration, reason });
    return { from: probe.codec, failed: reason };
  } finally {
    release();
    await fs.rm(output, { force: true }).catch(() => {});
  }
}

module.exports = { ATTEMPTS, CONVERTED_CODECS, buildConvertArguments, convertToMp4, needsConversion, progressReader, readProbe };
