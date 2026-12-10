(() => {
  'use strict';
  const $ = id => document.getElementById(id);

  // ---- font catalogue (all with the listed styles on Google Fonts)
  const FONTS = [
    { n: 'Merriweather', s: 'rbi' }, { n: 'Lora', s: 'rbi' }, { n: 'Playfair Display', s: 'rbi' },
    { n: 'PT Serif', s: 'rbi' }, { n: 'Libre Baskerville', s: 'rbi' }, { n: 'Roboto', s: 'rbi' },
    { n: 'Open Sans', s: 'rbi' }, { n: 'Nunito', s: 'rbi' }, { n: 'Roboto Mono', s: 'rbi' },
    { n: 'Caveat', s: 'rb' }, { n: 'Pacifico', s: 'r' }, { n: 'Lobster', s: 'r' },
    { n: 'Bebas Neue', s: 'r' }, { n: 'Abril Fatface', s: 'r' }, { n: 'Permanent Marker', s: 'r' },
    { n: 'Dancing Script', s: 'rb' }, { n: 'Cinzel', s: 'rb' }, { n: 'Comfortaa', s: 'rb' },
  ];
  const STYLES = {
    Regular: { w: 400, i: 'normal' }, Bold: { w: 700, i: 'normal' },
    Italic: { w: 400, i: 'italic' }, 'Bold Italic': { w: 700, i: 'italic' },
  };
  const stylesFor = f => ['Regular', ...(f.s.includes('b') ? ['Bold'] : []), ...(f.s.includes('i') ? ['Italic', 'Bold Italic'] : [])];

  const gf = FONTS.map(f => {
    const q = f.s.includes('i') ? ':ital,wght@0,400;0,700;1,400;1,700' : f.s.includes('b') ? ':wght@400;700' : '';
    return 'family=' + f.n.replace(/ /g, '+') + q;
  }).join('&');
  $('gfonts').href = `https://fonts.googleapis.com/css2?${gf}&display=swap`;

  const DEFAULTS = { ppem: 20, thr: 42, exp: 0, sx: 0, sy: 0 };
  const CHARS = [];
  for (let c = 32; c <= 126; c++) CHARS.push(c);
  for (let c = 160; c <= 255; c++) CHARS.push(c);
  const UNIT = 50; // font units per pixel

  const SAMPLES = [
    'The quick brown fox jumps over the lazy dog. 0123456789',
    'O Sphinx of black quartz, judge my vow...',
    'Press START to continue.\nHIGH SCORE: 009001',
  ];

  const state = { fam: 'Merriweather', style: 'Regular', css: 'Merriweather', upload: null, size: 40, cache: new Map() };

  // ---- populate selects
  const famSel = $('family'), styleSel = $('style');
  FONTS.forEach(f => famSel.add(new Option(f.n, f.n)));
  function fillStyles() {
    const f = FONTS.find(x => x.n === famSel.value);
    const prev = styleSel.value;
    styleSel.innerHTML = '';
    (f ? stylesFor(f) : ['Regular']).forEach(s => styleSel.add(new Option(s, s)));
    if ([...styleSel.options].some(o => o.value === prev)) styleSel.value = prev;
  }

  // ---- glyph rasterisation
  const scratch = document.createElement('canvas');
  const sctx = scratch.getContext('2d', { willReadFrequently: true });

  function cfg() {
    return {
      ppem: +$('ppem').value, thr: +$('thr').value / 100, exp: +$('exp').value,
      sx: +$('sx').value, sy: +$('sy').value,
    };
  }
  const fontShorthand = (c, ppem) => {
    const st = STYLES[state.style] || STYLES.Regular;
    return `${st.i} ${st.w} ${ppem}px "${state.css}"`;
  };
  const cfgKey = c => [state.css, state.style, c.ppem, c.thr, c.exp, c.sx, c.sy].join('|');

  function metrics(c) {
    sctx.font = fontShorthand(c, c.ppem);
    const m = sctx.measureText('Hxgjp');
    let asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    if (!isFinite(asc) || asc === undefined) { asc = m.actualBoundingBoxAscent; desc = m.actualBoundingBoxDescent; }
    return { asc: Math.max(1, Math.round(asc)), desc: Math.max(1, Math.round(desc)) };
  }

  function glyph(code, c, mt) {
    const key = cfgKey(c);
    let cache = state.cache.get(key);
    if (!cache) { state.cache.clear(); cache = new Map(); state.cache.set(key, cache); }
    if (cache.has(code)) return cache.get(code);

    const ch = String.fromCodePoint(code);
    sctx.font = fontShorthand(c, c.ppem);
    const adv = Math.max(1, Math.round(sctx.measureText(ch).width));
    const pad = c.ppem, padY = Math.ceil(c.ppem / 2) + c.exp;
    const W = adv + pad * 2, H = mt.asc + mt.desc + padY * 2;
    scratch.width = W; scratch.height = H;
    sctx.font = fontShorthand(c, c.ppem);
    sctx.textBaseline = 'alphabetic';
    sctx.fillStyle = '#000';
    sctx.fillText(ch, pad + c.sx, padY + mt.asc + c.sy);
    const d = sctx.getImageData(0, 0, W, H).data;
    const cut = c.thr * 255;
    let bits = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) bits[i] = d[i * 4 + 3] >= cut ? 1 : 0;
    for (let e = 0; e < c.exp; e++) {
      const nb = bits.slice();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (bits[y * W + x]) continue;
        if ((x > 0 && bits[y * W + x - 1]) || (x < W - 1 && bits[y * W + x + 1]) ||
            (y > 0 && bits[(y - 1) * W + x]) || (y < H - 1 && bits[(y + 1) * W + x])) nb[y * W + x] = 1;
      }
      bits = nb;
    }
    const g = { code, adv, W, H, pad, base: padY + mt.asc, bits };
    cache.set(code, g);
    return g;
  }

  // ---- preview
  const canvas = $('preview'), pctx = canvas.getContext('2d');
  const off = document.createElement('canvas'), octx = off.getContext('2d');
  let pending = false;
  const schedule = () => { if (!pending) { pending = true; requestAnimationFrame(() => { pending = false; render(); }); } };

  function layout(text, c, mt, maxW) {
    const lines = [];
    for (const para of text.split('\n')) {
      let line = [], w = 0;
      const words = para.split(/(?<= )/);
      for (const word of words) {
        const gl = [...word].map(ch => glyph(ch.codePointAt(0) < 32 ? 32 : ch.codePointAt(0), c, mt));
        const ww = gl.reduce((a, g) => a + g.adv, 0);
        if (w + ww > maxW && line.length) { lines.push(line); line = []; w = 0; }
        line.push(...gl); w += ww;
      }
      lines.push(line);
    }
    return lines;
  }

  function render() {
    const c = cfg();
    const wrap = $('previewWrap');
    const cssW = wrap.clientWidth, cssH = wrap.clientHeight;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = cssW * dpr; canvas.height = cssH * dpr;
    canvas.style.height = cssH + 'px';
    const s = state.size / c.ppem;
    const w = Math.ceil(cssW / s), h = Math.ceil(cssH / s);
    off.width = w; off.height = h;
    const dark = $('invert').checked;
    octx.fillStyle = dark ? '#111' : '#fff'; octx.fillRect(0, 0, w, h);
    octx.fillStyle = dark ? '#ffe66d' : '#111';

    const mt = metrics(c);
    const margin = Math.round(14 / s);
    const lh = mt.asc + mt.desc + Math.max(1, Math.round(c.ppem * 0.1));
    const lines = layout($('text').value, c, mt, w - margin * 2);
    let y = margin;
    for (const line of lines) {
      let x = margin;
      for (const g of line) {
        for (let r = 0; r < g.H; r++) {
          let run = -1;
          for (let col = 0; col <= g.W; col++) {
            const on = col < g.W && g.bits[r * g.W + col];
            if (on && run < 0) run = col;
            else if (!on && run >= 0) { octx.fillRect(x - g.pad + run, y + (r - g.base) + mt.asc, col - run, 1); run = -1; }
          }
        }
        x += g.adv;
      }
      y += lh;
    }
    pctx.imageSmoothingEnabled = false;
    pctx.drawImage(off, 0, 0, w, h, 0, 0, w * s * dpr, h * s * dpr);
    if ($('grid').checked && s * dpr >= 4) {
      pctx.strokeStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)';
      pctx.lineWidth = 1; pctx.beginPath();
      for (let i = 0; i <= w; i++) { const px = Math.round(i * s * dpr) + .5; pctx.moveTo(px, 0); pctx.lineTo(px, canvas.height); }
      for (let j = 0; j <= h; j++) { const py = Math.round(j * s * dpr) + .5; pctx.moveTo(0, py); pctx.lineTo(canvas.width, py); }
      pctx.stroke();
    }
  }

  // ---- font application
  async function applyFont() {
    const st = STYLES[state.style] || STYLES.Regular;
    const ta = $('text');
    ta.style.fontFamily = `"${state.css}", serif`;
    ta.style.fontWeight = st.w; ta.style.fontStyle = st.i;
    ta.style.fontSize = state.size + 'px';
    try { await document.fonts.load(`${st.i} ${st.w} 20px "${state.css}"`, 'Hxg'); } catch (e) { /* ignore */ }
    state.cache.clear();
    schedule();
  }

  function syncLabels() {
    const c = cfg();
    $('vPpem').textContent = c.ppem; $('vThr').textContent = Math.round(c.thr * 100) + '%';
    $('vExp').textContent = c.exp; $('vSx').textContent = c.sx.toFixed(2) + ' cell'; $('vSy').textContent = c.sy.toFixed(2) + ' cell';
    $('sizeVal').textContent = state.size + ' px';
    $('text').style.fontSize = state.size + 'px';
  }

  // ---- events
  famSel.addEventListener('change', () => { fillStyles(); state.fam = state.css = famSel.value; state.style = styleSel.value; applyFont(); });
  styleSel.addEventListener('change', () => { state.style = styleSel.value; applyFont(); });
  ['ppem', 'thr', 'exp', 'sx', 'sy'].forEach(id => $(id).addEventListener('input', () => { syncLabels(); schedule(); }));
  $('text').addEventListener('input', schedule);
  $('invert').addEventListener('change', schedule);
  $('grid').addEventListener('change', schedule);
  $('sizeDown').addEventListener('click', () => { state.size = Math.max(12, state.size - 4); syncLabels(); schedule(); });
  $('sizeUp').addEventListener('click', () => { state.size = Math.min(120, state.size + 4); syncLabels(); schedule(); });
  $('randomText').addEventListener('click', () => {
    const cur = $('text').value;
    let t; do { t = SAMPLES[Math.floor(Math.random() * SAMPLES.length)]; } while (t === cur);
    $('text').value = t; schedule();
  });
  $('reset').addEventListener('click', () => {
    for (const k in DEFAULTS) $(k).value = DEFAULTS[k];
    syncLabels(); schedule();
  });
  window.addEventListener('resize', schedule);
  if (window.ResizeObserver) new ResizeObserver(schedule).observe($('previewWrap'));

  function setTab(upload) {
    $('tabSelect').classList.toggle('active', !upload); $('tabUpload').classList.toggle('active', upload);
    $('selectRow').classList.toggle('hidden', upload); $('uploadRow').classList.toggle('hidden', !upload);
    if (upload && state.upload) { state.css = state.upload; state.style = 'Regular'; }
    else if (!upload) { state.css = famSel.value; state.style = styleSel.value; }
    applyFont();
  }
  $('tabSelect').addEventListener('click', () => setTab(false));
  $('tabUpload').addEventListener('click', () => setTab(true));

  $('fileInput').addEventListener('change', async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const name = 'Upload' + Date.now();
      const face = new FontFace(name, await file.arrayBuffer());
      await face.load();
      document.fonts.add(face);
      state.upload = name; state.css = name; state.style = 'Regular';
      $('fileLabel').textContent = file.name;
      const base = file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ');
      $('fname').value = (base + ' Pixel').slice(0, 40);
      applyFont();
    } catch (err) {
      $('fileLabel').textContent = 'could not read that font 😢';
    }
  });

  // ---- download
  $('download').addEventListener('click', async () => {
    const btn = $('download');
    btn.disabled = true; btn.textContent = 'building…';
    await new Promise(r => setTimeout(r, 30));
    try {
      const c = cfg(), mt = metrics(c);
      const glyphs = [];
      const notdefW = Math.max(3, Math.round(c.ppem * 0.6));
      const nd = [];
      const t = Math.max(1, Math.round(c.ppem / 12));
      const bx0 = 1, bx1 = notdefW - 1, by0 = 0, by1 = Math.max(4, mt.asc);
      nd.push([bx0, by0, bx1, by0 + t], [bx0, by1 - t, bx1, by1], [bx0, by0 + t, bx0 + t, by1 - t], [bx1 - t, by0 + t, bx1, by1 - t]);
      glyphs.push({ code: null, adv: notdefW * UNIT, rects: nd.map(r => r.map(v => v * UNIT)) });
      for (const code of CHARS) {
        const g = glyph(code, c, mt);
        const rects = [];
        let prev = new Map();
        for (let r = 0; r < g.H; r++) {
          const cur = new Map();
          let run = -1;
          for (let col = 0; col <= g.W; col++) {
            const on = col < g.W && g.bits[r * g.W + col];
            if (on && run < 0) run = col;
            else if (!on && run >= 0) {
              const k = run + ',' + col;
              let rc = prev.get(k);
              if (rc) rc.r1 = r + 1;
              else { rc = { c0: run, c1: col, r0: r, r1: r + 1 }; rects.push(rc); }
              cur.set(k, rc); run = -1;
            }
          }
          prev = cur;
        }
        glyphs.push({
          code, adv: g.adv * UNIT,
          rects: rects.map(q => [(q.c0 - g.pad) * UNIT, (g.base - q.r1) * UNIT, (q.c1 - g.pad) * UNIT, (g.base - q.r0) * UNIT]),
        });
      }
      const family = ($('fname').value.trim() || 'Pixel Maker');
      const bytes = PixelTTF.buildTTF(glyphs, { family, upem: c.ppem * UNIT, ascent: mt.asc * UNIT, descent: mt.desc * UNIT });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'font/ttf' }));
      a.download = family.replace(/[^A-Za-z0-9]+/g, '-') + '.ttf';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } catch (err) {
      console.error(err); alert('Could not build the font: ' + err.message);
    }
    btn.disabled = false; btn.textContent = 'download font (.ttf)';
  });

  // ---- init
  fillStyles();
  syncLabels();
  applyFont();
  document.fonts.ready.then(() => { state.cache.clear(); schedule(); });
})();
