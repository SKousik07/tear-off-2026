// Read the date a photo was taken (EXIF DateTimeOriginal, else DateTime) from a JPEG. Returns {y,m,d} or null.
export async function photoDate(file) {
  try {
    const buf = new DataView(await file.slice(0, 256 * 1024).arrayBuffer());
    if (buf.getUint16(0) !== 0xFFD8) return null;
    let p = 2;
    while (p + 4 < buf.byteLength) {
      const marker = buf.getUint16(p), len = buf.getUint16(p + 2);
      if (marker === 0xFFE1 && buf.getUint32(p + 4) === 0x45786966) return readTiff(buf, p + 10);
      if ((marker & 0xFF00) !== 0xFF00) break;
      p += 2 + len;
    }
  } catch { }
  return null;
}

function readTiff(v, t) {
  const le = v.getUint16(t) === 0x4949, u16 = o => v.getUint16(t + o, le), u32 = o => v.getUint32(t + o, le);
  const ifd = (o, want) => {
    const n = u16(o), found = {};
    for (let i = 0; i < n; i++) {
      const e = o + 2 + i * 12, tag = u16(e);
      if (want.includes(tag)) found[tag] = tag === 0x8769 ? u32(e + 8) : str(u32(e + 8), u32(e + 4));
    }
    return found;
  };
  const str = (o, n) => { let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(v.getUint8(t + o + i)); return s; };
  const ifd0 = ifd(u32(4), [0x0132, 0x8769]);
  const exif = ifd0[0x8769] ? ifd(ifd0[0x8769], [0x9003]) : {};
  const s = exif[0x9003] || ifd0[0x0132];
  const m = s && /^(\d{4}):(\d{2}):(\d{2})/.exec(s);
  return m ? { y: +m[1], m: +m[2] - 1, d: +m[3] } : null;
}
