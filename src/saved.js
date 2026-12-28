// Remembers the photos and edits between visits, in this browser's own storage on the phone (IndexedDB).
// Nothing is sent anywhere. Safari may clear it after about 7 days without a visit, unless the site is on the Home Screen.
const DB = 'tear-off-2026', VERSION = 1;
let dbp = null;

function open() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, VERSION);
    r.onupgradeneeded = () => { r.result.createObjectStore('photos', { keyPath: 'id' }); r.result.createObjectStore('meta'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(stores, mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(stores, mode), out = fn(t);
    t.oncomplete = () => res(out?.result ?? out); t.onerror = t.onabort = () => rej(t.error);
  });
}

/** Ask the browser to keep this storage (Chrome usually says yes; Safari decides by itself). */
export const keep = () => navigator.storage?.persist?.().catch(() => false);

export const putPhoto = rec => tx(['photos'], 'readwrite', t => { t.objectStore('photos').put(rec); });
export const deletePhoto = id => tx(['photos'], 'readwrite', t => { t.objectStore('photos').delete(id); });
/** Update date, note, circle and crop of every photo (the pictures themselves are written once, when added). */
export const putDetails = list => tx(['photos'], 'readwrite', t => {
  const st = t.objectStore('photos');
  for (const d of list) { const g = st.get(d.id); g.onsuccess = () => { if (g.result) st.put({ ...g.result, ...d }); }; }
});
export const putMeta = meta => tx(['meta'], 'readwrite', t => { t.objectStore('meta').put(meta, 'settings'); });
export async function load() {
  const [photos, meta] = await Promise.all([
    tx(['photos'], 'readonly', t => t.objectStore('photos').getAll()),
    tx(['meta'], 'readonly', t => t.objectStore('meta').get('settings')),
  ]);
  return { photos: photos || [], meta: meta || null };
}
export const clearAll = () => tx(['photos', 'meta'], 'readwrite', t => { t.objectStore('photos').clear(); t.objectStore('meta').clear(); });
