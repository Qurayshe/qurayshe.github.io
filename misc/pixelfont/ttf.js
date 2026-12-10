/* Minimal TrueType writer for pixel fonts (every glyph is a union of rectangles). */
(function (root) {
  'use strict';

  class Writer {
    constructor() { this.b = []; }
    get length() { return this.b.length; }
    u8(v) { this.b.push(v & 255); return this; }
    u16(v) { this.b.push((v >> 8) & 255, v & 255); return this; }
    i16(v) { return this.u16(v & 0xffff); }
    u32(v) { this.b.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); return this; }
    bytes(arr) { for (const x of arr) this.b.push(x & 255); return this; }
    str(s) { for (let i = 0; i < s.length; i++) this.b.push(s.charCodeAt(i) & 255); return this; }
    pad4() { while (this.b.length % 4) this.b.push(0); return this; }
  }

  function checksum(bytes) {
    let sum = 0;
    for (let i = 0; i < bytes.length; i += 4) {
      sum = (sum + (((bytes[i] << 24) | ((bytes[i + 1] || 0) << 16) | ((bytes[i + 2] || 0) << 8) | (bytes[i + 3] || 0)) >>> 0)) >>> 0;
    }
    return sum >>> 0;
  }

  function utf16be(s) {
    const out = [];
    for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); out.push(c >> 8, c & 255); }
    return out;
  }

  /**
   * glyphs: [{ code, adv, rects: [[x0,y0,x1,y1], ...] }] in font units. code=null for .notdef (must be first).
   * opts: { family, upem, ascent, descent }
   */
  function buildTTF(glyphs, opts) {
    const { family, upem, ascent, descent } = opts;
    const n = glyphs.length;

    // ---- glyf + loca
    const glyf = new Writer();
    const loca = [0];
    let maxPoints = 0, maxContours = 0;
    let gxMin = 32767, gyMin = 32767, gxMax = -32768, gyMax = -32768;
    let advMax = 0, minLsb = 32767, minRsb = 32767, xMaxExtent = -32768, advSum = 0;
    const lsbs = [];

    for (const g of glyphs) {
      advMax = Math.max(advMax, g.adv);
      advSum += g.adv;
      if (g.rects.length) {
        let xMin = 32767, yMin = 32767, xMax = -32768, yMax = -32768;
        for (const r of g.rects) {
          xMin = Math.min(xMin, r[0]); xMax = Math.max(xMax, r[2]);
          yMin = Math.min(yMin, r[1]); yMax = Math.max(yMax, r[3]);
        }
        const nc = g.rects.length;
        maxContours = Math.max(maxContours, nc);
        maxPoints = Math.max(maxPoints, nc * 4);
        gxMin = Math.min(gxMin, xMin); gyMin = Math.min(gyMin, yMin);
        gxMax = Math.max(gxMax, xMax); gyMax = Math.max(gyMax, yMax);
        minLsb = Math.min(minLsb, xMin);
        minRsb = Math.min(minRsb, g.adv - xMax);
        xMaxExtent = Math.max(xMaxExtent, xMax);
        lsbs.push(xMin);

        glyf.i16(nc).i16(xMin).i16(yMin).i16(xMax).i16(yMax);
        for (let i = 0; i < nc; i++) glyf.u16(i * 4 + 3);
        glyf.u16(0); // no instructions
        for (let i = 0; i < nc * 4; i++) glyf.u8(1); // all on-curve, 16-bit deltas
        const pts = [];
        for (const [x0, y0, x1, y1] of g.rects) pts.push([x0, y0], [x0, y1], [x1, y1], [x1, y0]); // clockwise
        let px = 0, py = 0;
        for (const p of pts) { glyf.i16(p[0] - px); px = p[0]; }
        for (const p of pts) { glyf.i16(p[1] - py); py = p[1]; }
        glyf.pad4();
      } else {
        lsbs.push(0);
      }
      loca.push(glyf.length);
    }
    if (gxMin === 32767) { gxMin = gyMin = gxMax = gyMax = 0; minLsb = minRsb = xMaxExtent = 0; }

    const locaW = new Writer();
    for (const o of loca) locaW.u32(o);

    // ---- hmtx
    const hmtx = new Writer();
    glyphs.forEach((g, i) => hmtx.u16(g.adv).i16(lsbs[i]));

    // ---- cmap (format 4)
    const mapped = glyphs.map((g, i) => ({ code: g.code, gid: i })).filter(m => m.code !== null && m.code < 0xffff)
      .sort((a, b) => a.code - b.code);
    const segs = [];
    for (const m of mapped) {
      const last = segs[segs.length - 1];
      if (last && m.code === last.end + 1 && m.gid === last.startGid + (m.code - last.start)) last.end = m.code;
      else segs.push({ start: m.code, end: m.code, startGid: m.gid });
    }
    segs.push({ start: 0xffff, end: 0xffff, startGid: 0, final: true });
    const segCount = segs.length;
    const pow = Math.floor(Math.log2(segCount));
    const searchRange = 2 * (1 << pow);
    const sub = new Writer();
    sub.u16(4).u16(16 + segCount * 8).u16(0).u16(segCount * 2).u16(searchRange).u16(pow).u16(segCount * 2 - searchRange);
    segs.forEach(s => sub.u16(s.end));
    sub.u16(0);
    segs.forEach(s => sub.u16(s.start));
    segs.forEach(s => sub.u16(s.final ? 1 : (s.startGid - s.start) & 0xffff));
    segs.forEach(() => sub.u16(0));
    const cmap = new Writer();
    cmap.u16(0).u16(2).u16(0).u16(3).u32(20).u16(3).u16(1).u32(20).bytes(sub.b);

    // ---- head
    const head = new Writer();
    head.u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(3).u16(upem)
      .u32(0).u32(0).u32(0).u32(0) // created / modified
      .i16(gxMin).i16(gyMin).i16(gxMax).i16(gyMax)
      .u16(0).u16(8).i16(2).i16(1).i16(0);

    // ---- hhea
    const hhea = new Writer();
    hhea.u32(0x00010000).i16(ascent).i16(-descent).i16(0).u16(advMax).i16(minLsb).i16(minRsb).i16(xMaxExtent)
      .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(n);

    // ---- maxp
    const maxp = new Writer();
    maxp.u32(0x00010000).u16(n).u16(maxPoints).u16(maxContours).u16(0).u16(0).u16(1)
      .u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);

    // ---- OS/2 (v4)
    const codes = mapped.map(m => m.code);
    const os2 = new Writer();
    os2.u16(4).i16(Math.round(advSum / n)).u16(400).u16(5).u16(0)
      .i16(upem / 2).i16(upem / 2).i16(0).i16(upem / 8).i16(upem / 2).i16(upem / 2).i16(0).i16(upem / 3)
      .i16(upem / 16).i16(upem / 4).i16(0)
      .bytes([2, 0, 0, 9, 0, 0, 0, 0, 0, 0])
      .u32(0x00000003).u32(0).u32(0).u32(0)
      .str('PXLF')
      .u16(0x40).u16(codes[0] || 32).u16(Math.min(codes[codes.length - 1] || 126, 0xffff))
      .i16(ascent).i16(-descent).i16(0).u16(ascent).u16(descent)
      .u32(1).u32(0).i16(Math.round(ascent * 0.5)).i16(Math.round(ascent * 0.75)).u16(0).u16(32).u16(1);

    // ---- name
    const psName = family.replace(/[^A-Za-z0-9]/g, '') || 'PixelFont';
    const names = [
      [1, family], [2, 'Regular'], [3, psName + '-Regular;pixelfont'], [4, family], [5, 'Version 1.000'], [6, psName + '-Regular']
    ];
    const strData = [];
    const recs = [];
    for (const [id, s] of names) {
      const enc = utf16be(s);
      recs.push({ id, len: enc.length, off: strData.length });
      strData.push(...enc);
    }
    const name = new Writer();
    name.u16(0).u16(recs.length).u16(6 + recs.length * 12);
    for (const r of recs) name.u16(3).u16(1).u16(0x409).u16(r.id).u16(r.len).u16(r.off);
    name.bytes(strData);

    // ---- post (format 3)
    const post = new Writer();
    post.u32(0x00030000).u32(0).i16(-upem / 10 | 0).i16(upem / 20 | 0).u32(0).u32(0).u32(0).u32(0).u32(0);

    const tables = {
      'OS/2': os2.b, cmap: cmap.b, glyf: glyf.b, head: head.b, hhea: hhea.b,
      hmtx: hmtx.b, loca: locaW.b, maxp: maxp.b, name: name.b, post: post.b
    };
    const tags = Object.keys(tables).sort();
    const out = new Writer();
    const numTables = tags.length;
    const p2 = Math.floor(Math.log2(numTables));
    out.u32(0x00010000).u16(numTables).u16((1 << p2) * 16).u16(p2).u16(numTables * 16 - (1 << p2) * 16);
    let offset = 12 + numTables * 16;
    const placed = [];
    for (const tag of tags) {
      const data = tables[tag];
      out.str(tag).u32(checksum(data)).u32(offset).u32(data.length);
      placed.push(data);
      offset += (data.length + 3) & ~3;
    }
    const headIdx = tags.indexOf('head');
    let headStart = 12 + numTables * 16;
    for (let i = 0; i < headIdx; i++) headStart += (placed[i].length + 3) & ~3;
    for (const data of placed) { out.bytes(data); out.pad4(); }
    const total = checksum(out.b);
    const adj = (0xb1b0afba - total) >>> 0;
    out.b[headStart + 8] = adj >>> 24; out.b[headStart + 9] = (adj >>> 16) & 255;
    out.b[headStart + 10] = (adj >>> 8) & 255; out.b[headStart + 11] = adj & 255;
    return new Uint8Array(out.b);
  }

  root.PixelTTF = { buildTTF };
  if (typeof module !== 'undefined') module.exports = root.PixelTTF;
})(typeof window !== 'undefined' ? window : globalThis);
