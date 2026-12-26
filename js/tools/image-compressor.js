(function () {
  'use strict';
  var dropZone = document.getElementById('drop-zone');
  var fileInput = document.getElementById('file-input');
  var maxSel = document.getElementById('max-size');
  var customBox = document.getElementById('custom-box');
  var customKb = document.getElementById('custom-kb');
  var quality = document.getElementById('quality');
  var qualityVal = document.getElementById('quality-val');
  var formatSel = document.getElementById('format');
  var status = document.getElementById('status');
  var settingNote = document.getElementById('setting-note');
  var resultCard = document.getElementById('result-card');
  var resultsEl = document.getElementById('results');
  var totalStat = document.getElementById('total-stat');
  var btnAll = document.getElementById('btn-all');

  // Under a size limit, every pixel is kept as long as the quality holds at FLOOR. Past that
  // point, fewer pixels at REDUCED or more look better than all of them crushed: thresholds
  // measured (SSIM) on photos, at 20 to 200 KB, in JPEG and WebP.
  var FLOOR = 50, REDUCED = 70, CEIL = 95;
  var MIN_SIDE = 100;   // px, longest side: never shrink a picture below this

  var FORMATS = {
    'image/jpeg': { ext: 'jpg', label: 'JPEG' },
    'image/webp': { ext: 'webp', label: 'WebP' },
    'image/png': { ext: 'png', label: 'PNG' }
  };

  var entries = [];   // the dropped files: { file, url, img, el }
  var items = [];     // what can be downloaded: { name, outUrl, outSize, origSize }
  var current = null; // settings of the latest run; starting another one cancels it
  var CANCELLED = {};

  function formatBytes(n) {
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(1) + ' KB';
    return (n / 1048576).toFixed(2) + ' MB';
  }

  function readAsDataURL(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(r.result); };
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  function loadImage(url) {
    return new Promise(function (res, rej) {
      var img = new Image();
      img.onload = function () { res(img); };
      img.onerror = function () { rej(new Error('decode failed')); };
      img.src = url;
    });
  }

  /** An error whose message is meant for the visitor. */
  function refusal(message) {
    var e = new Error(message);
    e.refusal = true;
    return e;
  }

  /** Draws an image at any size. Shrinks by successive halves: a single large step
   *  skips source pixels in some browsers and leaves jagged edges. */
  function painter(img, type) {
    function paint(src, w, h) {
      var cv = document.createElement('canvas');
      cv.width = w; cv.height = h;
      var ctx = cv.getContext('2d');
      if (type === 'image/jpeg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h); }   // JPEG has no transparency
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(src, 0, 0, w, h);
      return cv;
    }
    var steps = [{ src: img, w: img.naturalWidth, h: img.naturalHeight }];
    return function (w, h) {
      var i = 0;
      while (steps[i].w / 2 >= w && steps[i].h / 2 >= h) {
        if (!steps[i + 1]) {
          var hw = Math.round(steps[i].w / 2), hh = Math.round(steps[i].h / 2);
          steps.push({ src: paint(steps[i].src, hw, hh), w: hw, h: hh });
        }
        i++;
      }
      return paint(steps[i].src, w, h);
    };
  }

  function encode(run, canvas, type, q) {
    return new Promise(function (res, rej) {
      canvas.toBlob(function (blob) {
        if (run !== current) rej(CANCELLED);
        else if (!blob) rej(new Error('encode failed'));
        // a browser that cannot write a format silently returns PNG instead
        else if (blob.type !== type) rej(refusal('this browser cannot write ' + FORMATS[type].label + ' files. Pick JPEG as the output.'));
        else res(blob);
      }, type, type === 'image/png' ? undefined : q / 100);
    });
  }

  /** Raises the quality between lo and hi as far as the limit allows. */
  async function raiseQuality(run, canvas, type, best, lo, hi) {
    while (lo <= hi && best.blob.size < run.max * 0.95) {
      var q = Math.ceil((lo + hi) / 2);
      var blob = await encode(run, canvas, type, q);
      if (blob.size <= run.max) { best = { blob: blob, q: q, w: canvas.width, h: canvas.height }; lo = q + 1; }
      else hi = q - 1;
    }
    return best;
  }

  /** Best version of an image under run.max bytes. */
  async function fitUnder(run, img, type) {
    var W = img.naturalWidth, H = img.naturalHeight, side = Math.max(W, H);
    var draw = painter(img, type);
    var lossy = type !== 'image/png';

    var full = draw(W, H);
    var blob = await encode(run, full, type, FLOOR);
    if (blob.size <= run.max) {
      var kept = { blob: blob, q: FLOOR, w: W, h: H };
      return lossy ? raiseQuality(run, full, type, kept, FLOOR + 1, CEIL) : kept;
    }

    var minScale = Math.min(1, MIN_SIDE / side);
    var fits = 0, tooBig = 1, best = null, canvas = null;
    var scale = Math.sqrt(run.max / blob.size) * (lossy ? 0.85 : 1);
    for (var i = 0; i < 12; i++) {
      scale = Math.max(scale, minScale);
      var c = draw(Math.max(1, Math.round(W * scale)), Math.max(1, Math.round(H * scale)));
      blob = await encode(run, c, type, REDUCED);
      if (blob.size <= run.max) {
        best = { blob: blob, q: REDUCED, w: c.width, h: c.height };
        canvas = c; fits = scale;
        if (blob.size > run.max * 0.85) break;
      } else {
        if (scale === minScale) break;
        tooBig = scale;
      }
      if (tooBig - fits < 0.02 * tooBig) break;
      scale *= Math.sqrt(run.max / blob.size) * 0.97;
      if (scale <= fits || scale >= tooBig) scale = (fits + tooBig) / 2;
    }
    if (!best) {
      throw refusal('cannot fit under ' + run.max / 1000 + ' KB without going below ' + Math.min(side, MIN_SIDE) + ' pixels.' +
        (lossy ? '' : ' JPEG or WebP will go lower.'));
    }
    return lossy ? raiseQuality(run, canvas, type, best, REDUCED + 1, CEIL) : best;
  }

  async function compressOne(run, entry) {
    if (!entry.img) {
      entry.url = await readAsDataURL(entry.file);
      entry.img = await loadImage(entry.url);
    }
    var file = entry.file, img = entry.img;
    var type = run.format === 'auto' ? (file.type || 'image/jpeg') : run.format;
    if (!FORMATS[type]) type = 'image/jpeg';
    var r = { name: file.name.replace(/\.[^.]+$/, '') + '.' + FORMATS[type].ext, type: type, origSize: file.size,
      from: img.naturalWidth + '×' + img.naturalHeight };
    if (run.max && file.size <= run.max && file.type === type) {   // nothing to gain, only quality to lose
      r.outUrl = entry.url; r.outSize = file.size; r.to = r.from;
      r.kept = true;
      r.detail = 'already under ' + run.max / 1000 + ' KB, kept as is';
    } else {
      var out;
      if (run.max) {
        out = await fitUnder(run, img, type);
      } else {
        var cv = painter(img, type)(img.naturalWidth, img.naturalHeight);
        out = { blob: await encode(run, cv, type, run.quality), q: run.quality, w: cv.width, h: cv.height };
      }
      r.outUrl = await readAsDataURL(out.blob); r.outSize = out.blob.size; r.to = out.w + '×' + out.h;
      if (type !== 'image/png') r.detail = 'quality ' + out.q + '%';
      else if (r.to !== r.from) r.detail = 'PNG can only fit by shrinking, JPEG or WebP keeps more detail';
    }
    r.img = await loadImage(r.outUrl);
    if (run !== current) throw CANCELLED;
    return r;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function fill(node, children) {
    node.textContent = '';
    children.forEach(function (c) { node.append(c); });
  }

  function savingBadge(before, after) {
    var pct = before ? Math.round((before - after) / before * 100) : 0;
    return el('span', 'save-badge ' + (pct >= 0 ? 'save-good' : 'save-bad'), (pct >= 0 ? '−' : '+') + Math.abs(pct) + '%');
  }

  function previewColumn(img, alt, caption, badge) {
    var col = el('div', 'compare-col');
    img.className = 'file-preview-img';
    img.alt = alt;
    var cap = el('span', 'compare-cap', caption);
    if (badge) cap.append(' ', badge);
    col.append(img, cap);
    return col;
  }

  /** Puts an image's outcome in its own box, which a new run fills again in place. */
  function show(entry, nodes) {
    if (!entry.el) { entry.el = el('div', 'result-item'); resultsEl.appendChild(entry.el); }
    fill(entry.el, nodes);
    entry.el.inert = false;
  }

  function showResult(entry, r) {
    var grid = el('div', 'compare-grid');
    var arrow = el('span', 'compare-arrow', '→');
    arrow.setAttribute('aria-hidden', 'true');
    grid.append(
      previewColumn(entry.img, 'Original', 'Original · ' + formatBytes(r.origSize)), arrow,
      previewColumn(r.img, 'Compressed', FORMATS[r.type].label + ' · ' + formatBytes(r.outSize), r.kept ? null : savingBadge(r.origSize, r.outSize)));
    var meta = el('div', 'result-meta');
    var name = el('span', 'result-name', r.name + ' ');
    name.append(el('span', 'dim', r.from + (r.to !== r.from ? ' → ' + r.to : '') + (r.detail ? ' · ' + r.detail : '')));
    var link = el('a', 'btn btn-secondary btn-sm', 'Download');
    link.href = r.outUrl; link.download = r.name;
    meta.append(name, link);
    show(entry, [grid, meta]);
  }

  function showFailure(entry, e) {
    show(entry, [el('span', 'invalid', e.refusal ? entry.file.name + ': ' + e.message : 'Could not process ' + entry.file.name + '.')]);
  }

  function setStatus(cls, text) {
    fill(status, [el('span', cls, text)]);
  }

  /** Size limit in bytes: 0 for none, NaN while the custom field holds no valid number.
   *  1 KB counts as 1,000 bytes, so the file also passes where a KB is 1,024. */
  function maxBytes() {
    if (!maxSel.value) return 0;
    var kb = parseFloat(maxSel.value === 'custom' ? customKb.value : maxSel.value);
    return kb > 0 ? Math.floor(kb * 1000) : NaN;
  }

  async function compressAll() {
    var run = current = { max: maxBytes(), format: formatSel.value, quality: parseInt(quality.value, 10) };
    items = [];
    btnAll.disabled = true;
    if (!entries.length) return;
    entries.forEach(function (entry) { if (entry.el) entry.el.inert = true; });
    fill(totalStat, []);
    if (isNaN(run.max)) { setStatus('invalid', 'Enter a file size in KB.'); return; }
    resultCard.classList.remove('d-none');
    var done = [], origTotal = 0, outTotal = 0;
    for (var i = 0; i < entries.length; i++) {
      setStatus('valid', 'Compressing ' + (i + 1) + ' / ' + entries.length + '…');
      try {
        var r = await compressOne(run, entries[i]);
        showResult(entries[i], r);
        done.push(r);
        origTotal += r.origSize; outTotal += r.outSize;
      } catch (e) {
        if (run !== current) return;
        showFailure(entries[i], e);
      }
    }
    items = done;
    btnAll.disabled = !done.length;
    if (done.length) {
      totalStat.append(el('b', '', String(done.length)), ' image' + (done.length > 1 ? 's' : '') + ' · ' +
        formatBytes(origTotal) + ' → ' + formatBytes(outTotal) + ' ', savingBadge(origTotal, outTotal));
    }
    setStatus(done.length ? 'valid' : 'invalid', done.length === entries.length ? 'Done — ' + done.length + ' compressed.'
      : done.length + ' of ' + entries.length + ' compressed.');
  }

  function handleFiles(files) {
    var list = Array.prototype.filter.call(files, function (f) { return /^image\//.test(f.type); });
    if (!list.length) { setStatus('invalid', 'No images selected.'); return; }
    fill(resultsEl, []);
    entries = list.map(function (f) { return { file: f }; });
    compressAll();
  }

  function updateControls() {
    var limited = maxSel.value !== '', png = formatSel.value === 'image/png';
    customBox.classList.toggle('d-none', maxSel.value !== 'custom');
    quality.disabled = limited || png;
    qualityVal.textContent = limited ? 'Auto' : quality.value + '%';
    settingNote.textContent = png
      ? (limited ? 'PNG is lossless: the only way to fit a limit is to shrink the dimensions. JPEG or WebP keeps more detail.'
        : 'PNG is lossless — the quality slider has no effect. Convert to JPEG or WebP for smaller photos.')
      : (limited ? 'Each image gets the best quality that fits. If that is not enough, its dimensions are reduced.' : '');
  }

  function settingsChanged() { updateControls(); compressAll(); }

  var typing;
  maxSel.addEventListener('change', settingsChanged);
  formatSel.addEventListener('change', settingsChanged);
  quality.addEventListener('input', updateControls);
  quality.addEventListener('change', settingsChanged);
  customKb.addEventListener('input', function () { clearTimeout(typing); typing = setTimeout(compressAll, 500); });

  dropZone.addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () { if (fileInput.files.length) handleFiles(fileInput.files); });
  dropZone.addEventListener('dragover', function (e) { e.preventDefault(); dropZone.classList.add('drop-zone-active'); });
  dropZone.addEventListener('dragleave', function () { dropZone.classList.remove('drop-zone-active'); });
  dropZone.addEventListener('drop', function (e) {
    e.preventDefault(); dropZone.classList.remove('drop-zone-active');
    if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
  });
  btnAll.addEventListener('click', function () {
    items.forEach(function (r, i) {
      setTimeout(function () {
        var a = document.createElement('a');
        a.href = r.outUrl; a.download = r.name; a.click();
      }, i * 200);
    });
  });
  document.getElementById('btn-reset').addEventListener('click', function () {
    current = null; entries = []; items = [];
    [resultsEl, totalStat, status].forEach(function (n) { fill(n, []); });
    resultCard.classList.add('d-none'); fileInput.value = '';
  });

  updateControls();
})();
