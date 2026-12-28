// Three pages in one: #  (your year)  ·  #photo/<id>  (one photo)  ·  #preview  (the video).
import { openPhoto, restored } from './editor.js';
import { state, coverText, sheetsForVideo } from './store.js';

const pages = [...document.querySelectorAll('[data-page]')];
let previewMod = null;

async function route() {
  const h = location.hash;
  let page = 'year';
  if (h.startsWith('#photo/') && openPhoto(+h.slice(7))) page = 'photo';
  else if (h === '#preview' && state.photos.length) page = 'preview';
  else if (h && h !== '#') { history.replaceState(null, '', location.pathname + location.search); }
  pages.forEach(p => p.hidden = p.dataset.page !== page);
  window.scrollTo(0, 0);
  if (page === 'preview') {
    document.getElementById('savedBox').hidden = true;      // a video made before the last edits is out of date
    previewMod ??= await import('./preview.js');
    await previewMod.showPreview(sheetsForVideo(), { cover: coverText(), end: state.endText });
  } else { abort?.abort(); previewMod?.leavePreview(); }
}
addEventListener('hashchange', route);
await restored;
document.getElementById('toPreview').addEventListener('click', () => location.hash = '#preview');
document.getElementById('back').addEventListener('click', () => { if (!previewMod?.isExporting()) location.hash = '#'; });

// ---- save the video ----
const $ = id => document.getElementById(id);
const mmss = s => s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${String(Math.round(s % 60)).padStart(2, '0')} s`;
let videoUrl = null, videoFile = null, abort = null;
$('save').addEventListener('click', async () => {
  if (!previewMod || previewMod.isExporting()) return;
  $('savedBox').hidden = true; $('exportBox').hidden = false;
  for (const id of ['save', 'play', 'back', 't']) $(id).disabled = true;
  abort = new AbortController();
  let lock = null; try { lock = await navigator.wakeLock?.request('screen'); } catch { }
  const t0 = performance.now();
  $('exText').textContent = 'Getting ready…';
  try {
    const r = await previewMod.saveVideo({
      signal: abort.signal,
      onProgress: (f, n) => {
        const el = (performance.now() - t0) / 1000, left = el / f * (n - f);
        $('exProg').value = f / n;
        $('exText').textContent = `Making your video… ${Math.floor(100 * f / n)}%` + (f > 15 ? ` · about ${mmss(left)} left` : '');
      },
    });
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    videoFile = new File([r.blob], 'tear-off-2026.mp4', { type: 'video/mp4' });
    videoUrl = URL.createObjectURL(r.blob);
    $('download').href = videoUrl;
    const mb = (r.blob.size / 1e6).toFixed(1);
    $('savedText').textContent = `Done in ${mmss(r.seconds)} · ${r.length.toFixed(1)} s video · ${mb} MB` + (r.codec.includes('no sound') ? ' · without sound (this browser cannot add it)' : '');
    console.info('export', { seconds: +r.seconds.toFixed(1), length: +r.length.toFixed(2), mb: +mb, codec: r.codec, samples: r.samples });
    const canShare = !!navigator.canShare?.({ files: [videoFile] });
    $('share').hidden = !canShare;
    $('download').classList.toggle('primary', !canShare);
    $('savedBox').hidden = false;
  } catch (e) {
    $('exText').textContent = '';
    if (e.name !== 'AbortError') { alert('The video could not be made: ' + e.message); console.error(e); }
  } finally {
    lock?.release?.().catch(() => { });
    $('exportBox').hidden = true;
    for (const id of ['save', 'play', 'back', 't']) $(id).disabled = false;
  }
});
$('exStop').addEventListener('click', () => abort?.abort());
$('share').addEventListener('click', async () => {
  try { await navigator.share({ files: [videoFile], title: 'Tear-off 2026' }); } catch (e) { if (e.name !== 'AbortError') $('download').click(); }
});
route();
