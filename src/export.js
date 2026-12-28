// Makes the MP4 on the phone: every frame is drawn in the 3D scene, then encoded with WebCodecs and packed by mediabunny.
// Nothing leaves the device.
import { Output, Mp4OutputFormat, BufferTarget, CanvasSource, AudioBufferSource, QUALITY_HIGH, getFirstEncodableVideoCodec, getFirstEncodableAudioCodec } from 'mediabunny';
import { CONFIG } from './config.js';

export const canExport = () => typeof VideoEncoder === 'function';

/**
 * @param {object} o
 * @param {HTMLCanvasElement} o.canvas   the scene's canvas (already set to the video size)
 * @param {number} o.duration            seconds
 * @param {(f:number, g:number) => void} o.drawFrame  draws frame f (time g) on the canvas
 * @param {AudioBuffer} o.sound          the whole soundtrack
 * @param {(done:number, total:number) => void} [o.onProgress]
 * @param {AbortSignal} [o.signal]
 * @returns {Promise<{blob: Blob, codec: string}>}
 */
export async function encodeVideo({ canvas, duration, drawFrame, sound, onProgress, signal }) {
  const E = CONFIG.export, fps = E.fps, W = canvas.width, H = canvas.height;
  const vcodec = await getFirstEncodableVideoCodec(['avc', 'hevc', 'vp9', 'av1'], { width: W, height: H, bitrate: E.videoBitrate, frameRate: fps });
  if (!vcodec) throw new Error('This browser cannot make videos. Try the latest Chrome or Safari.');
  const acodec = await getFirstEncodableAudioCodec(['aac', 'opus'], { numberOfChannels: 1, sampleRate: sound.sampleRate, bitrate: QUALITY_HIGH });

  const output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target: new BufferTarget() });
  const video = new CanvasSource(canvas, { codec: vcodec, bitrate: E.videoBitrate, keyFrameInterval: 2 });
  output.addVideoTrack(video, { frameRate: fps });
  let audio = null;
  if (acodec) { audio = new AudioBufferSource({ codec: acodec, bitrate: QUALITY_HIGH }); output.addAudioTrack(audio); }
  await output.start();

  const N = Math.round(duration * fps);
  try {
    if (audio) await audio.add(sound);
    for (let f = 0; f < N; f++) {
      if (signal?.aborted) throw new DOMException('Stopped', 'AbortError');
      drawFrame(f, f / fps);
      await video.add(f / fps, 1 / fps);     // reads the canvas right away, then waits if the encoder is busy
      onProgress?.(f + 1, N);
      if (f % 4 === 3) await new Promise(r => setTimeout(r, 0));   // let the page update the progress
    }
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => { });
    throw e;
  }
  return { blob: new Blob([output.target.buffer], { type: 'video/mp4' }), codec: vcodec + (acodec ? ' + ' + acodec : ' (no sound)') };
}
