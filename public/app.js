(function () {
  'use strict';
  var K = window.Kayu;
  var KEL = ['Indah I', 'Indah II', 'Komersial I', 'Komersial II'];
  var PAGE = 40;
  var stackedLayout = window.matchMedia('(max-width: 860px)');
  var db = null, meta = null;
  var state = { q: '', kel: 'Semua', sel: null, shown: PAGE, res: [] };
  var batch = null;

  function $(id) { return document.getElementById(id); }
  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  }
  function badge(kel) { var b = h('span', 'badge', kel); b.setAttribute('data-k', kel); return b; }
  function nf(n) { return n.toLocaleString('id-ID'); }

  /* ---------- tab ---------- */
  function showTab(name) {
    ['cari', 'cek'].forEach(function (t) {
      var on = t === name;
      $('tab-' + t).setAttribute('aria-selected', on ? 'true' : 'false');
      $('panel-' + t).hidden = !on;
    });
  }
  $('tab-cari').onclick = function () { showTab('cari'); };
  $('tab-cek').onclick = function () { showTab('cek'); };

  /* ---------- cari ---------- */
  function runSearch(keepSel) {
    state.res = K.search(db.idx, db.jenis, state.q, state.kel);
    state.shown = PAGE;
    if (!keepSel || !state.res.some(function (r) { return r.i === state.sel; })) {
      state.sel = state.res.length ? state.res[0].i : null;
    }
    renderChips(); renderList(); renderCard();
  }

  function renderChips() {
    var box = $('chips'); box.textContent = '';
    ['Semua'].concat(KEL).forEach(function (k) {
      var b = h('button', 'chip', k);
      b.type = 'button';
      b.setAttribute('aria-pressed', state.kel === k ? 'true' : 'false');
      var n = k === 'Semua' ? meta.jumlah_jenis : (meta.per_kelompok[k] || 0);
      b.appendChild(h('small', '', nf(n)));
      b.onclick = function () { state.kel = k; runSearch(false); };
      box.appendChild(b);
    });
  }

  function renderList() {
    var box = $('list'); box.textContent = '';
    var q = state.q.trim();
    $('status').textContent = q
      ? nf(state.res.length) + ' jenis cocok dengan “' + q + '”'
      : nf(state.res.length) + ' jenis, urut abjad';
    if (!state.res.length) {
      var e = h('div', 'empty');
      e.appendChild(h('strong', '', 'Tidak ada yang cocok'));
      e.appendChild(h('span', '', 'Coba kata yang lebih pendek, ejaan lain, atau pilih kelompok “Semua”.'));
      box.appendChild(e); return;
    }
    state.res.slice(0, state.shown).forEach(function (r) {
      var j = db.jenis[r.i];
      var b = h('button', 'item'); b.type = 'button';
      if (r.i === state.sel) b.setAttribute('aria-current', 'true');
      var row = h('div', 'row');
      row.appendChild(h('span', 'nm', j.dagang));
      row.appendChild(badge(j.kelompok));
      b.appendChild(row);
      if (j.botani[0]) b.appendChild(h('div', 'lat', j.botani[0]));
      if (q && r.k !== 'dagang') b.appendChild(h('div', 'via', 'Cocok di ' + r.f + ': ' + r.t));
      b.onclick = function () {
        var previous = box.querySelector('[aria-current="true"]');
        if (previous) previous.removeAttribute('aria-current');
        b.setAttribute('aria-current', 'true');
        state.sel = r.i;
        renderCard();
        if (stackedLayout.matches) {
          var card = $('card');
          card.focus({ preventScroll: true });
          card.scrollIntoView({ block: 'start' });
        }
      };
      box.appendChild(b);
    });
    if (state.res.length > state.shown) {
      var m = h('button', 'more', 'Tampilkan ' + Math.min(PAGE, state.res.length - state.shown) + ' lagi');
      m.type = 'button';
      m.onclick = function () { state.shown += PAGE; renderList(); };
      box.appendChild(m);
    }
  }

  function field(dl, label, items, mode, limit) {
    if (!items || !items.length) return;
    var f = h('div', 'f');
    f.appendChild(h('dt', '', label));
    var dd = h('dd');
    var wrap = h(mode === 'tags' ? 'div' : 'ul', mode === 'tags' ? 'tags' : (mode === 'plain' ? 'plain-list' : 'lat-list'));
    function draw(all) {
      wrap.textContent = '';
      (all ? items : items.slice(0, limit)).forEach(function (t) {
        wrap.appendChild(mode === 'tags' ? h('span', 'tag', t) : h('li', '', t));
      });
    }
    draw(false);
    dd.appendChild(wrap);
    if (items.length > limit) {
      var x = h('button', 'expand', 'Tampilkan semua (' + nf(items.length) + ')');
      x.type = 'button';
      var open = false;
      x.onclick = function () {
        open = !open; draw(open);
        x.textContent = open ? 'Ringkas' : 'Tampilkan semua (' + nf(items.length) + ')';
      };
      dd.appendChild(x);
    }
    f.appendChild(dd); dl.appendChild(f);
  }

  function renderCard() {
    var c = $('card'); c.textContent = '';
    if (state.sel === null) { c.appendChild(h('p', 'placeholder', 'Pilih jenis dari daftar untuk melihat detailnya.')); return; }
    var back = h('button', 'back-to-list', '← Kembali ke daftar');
    back.type = 'button';
    back.onclick = function () {
      $('list').querySelector('[aria-current="true"]').focus();
    };
    c.appendChild(back);
    var j = db.jenis[state.sel];
    var head = h('div', 'head');
    var t = h('div');
    t.appendChild(h('h2', '', j.dagang));
    t.appendChild(h('div', 'sci', j.botani[0] || ''));
    head.appendChild(t); head.appendChild(badge(j.kelompok));
    c.appendChild(head);
    var dl = h('dl');
    field(dl, 'Famili', j.famili, 'plain', 5);
    field(dl, 'Nama botani', j.botani.slice(1), 'list', 4);
    field(dl, 'Sinonim', j.sinonim, 'list', 4);
    field(dl, 'Nama daerah', j.daerah, 'tags', 24);
    field(dl, 'Nama dagang internasional', j.internasional, 'tags', 16);
    field(dl, 'Nama negara lain', j.negara_lain, 'tags', 16);
    c.appendChild(dl);
  }

  $('q').addEventListener('input', function (e) { state.q = e.target.value; runSearch(false); });

  /* ---------- cek daftar ---------- */
  var STATUS = { ok: 'Cocok', pilih: 'Pilih salah satu', mirip: 'Mirip, cek dulu', tidak: 'Tidak ditemukan' };

  function statusOf(r) {
    if (r.m.tipe === 'tidak') return 'tidak';
    if (r.pick > -1) return 'ok';
    return r.m.tipe;
  }

  function runBatch(names) {
    batch = names.map(function (n) {
      var m = K.matchName(db, n);
      return { name: n, m: m, pick: m.tipe === 'ok' ? 0 : -1 };
    });
    renderBatch();
  }

  function renderBatch() {
    var box = $('result'); box.textContent = '';
    if (!batch) return;
    var cnt = { ok: 0, pilih: 0, mirip: 0, tidak: 0 };
    batch.forEach(function (r) { cnt[statusOf(r)]++; });
    var sum = h('div', 'sum');
    [['Total baris', batch.length], ['Cocok', cnt.ok], ['Perlu dipilih', cnt.pilih + cnt.mirip], ['Tidak ditemukan', cnt.tidak]].forEach(function (x) {
      var d = h('div'); d.appendChild(h('b', '', nf(x[1]))); d.appendChild(h('span', '', x[0])); sum.appendChild(d);
    });
    box.appendChild(sum);

    var tbl = h('div', 'tbl');
    var th = h('div', 'tr th');
    th.appendChild(h('div', '', 'Nama di file')); th.appendChild(h('div', '', 'Hasil pencocokan')); th.appendChild(h('div', '', 'Status'));
    tbl.appendChild(th);

    batch.forEach(function (r) {
      var row = h('div', 'tr');
      row.appendChild(h('div', 'nm', r.name));
      var mid = h('div', 'mid');
      var st = statusOf(r);
      if (st === 'tidak') {
        mid.appendChild(h('div', 'via', 'Tidak ada di daftar. Cek ejaan.'));
      } else if (r.pick > -1) {
        var cd = r.m.c[r.pick], j = db.jenis[cd.i];
        var top = h('div'); top.style.cssText = 'display:flex;gap:8px;align-items:baseline;flex-wrap:wrap';
        top.appendChild(h('span', 'nm', j.dagang)); top.appendChild(badge(j.kelompok));
        mid.appendChild(top);
        if (j.botani[0]) mid.appendChild(h('div', 'lat', j.botani[0]));
        var via = cd.via === 'mirip' ? 'Dipilih dari kemungkinan ejaan' : 'Cocok via ' + cd.via;
        if (r.m.lain && r.pick === 0) via += '. Nama ini juga dipakai ' + r.m.lain + ' jenis lain sebagai nama daerah';
        mid.appendChild(h('div', 'via', via));
      } else {
        mid.appendChild(h('div', 'via', r.m.tipe === 'mirip' ? 'Maksud Anda salah satu ini?' : r.m.c.length + ' jenis memakai nama ini'));
      }
      if (r.m.c.length > 1 || (r.m.tipe === 'mirip')) {
        var sel = h('select'); sel.setAttribute('aria-label', 'Pilih jenis untuk ' + r.name);
        var o0 = h('option', '', 'Pilih jenis'); o0.value = '-1'; sel.appendChild(o0);
        r.m.c.forEach(function (cd2, k) {
          var j2 = db.jenis[cd2.i];
          var o = h('option', '', j2.dagang + ' (' + j2.kelompok + ')' + (cd2.via === 'mirip' ? '' : ', via ' + cd2.via));
          o.value = String(k); sel.appendChild(o);
        });
        sel.value = String(r.pick);
        sel.style.marginTop = '6px';
        sel.onchange = function () { r.pick = parseInt(sel.value, 10); renderBatch(); };
        mid.appendChild(sel);
      }
      row.appendChild(mid);
      var s = h('div'); s.appendChild(h('span', 'pill ' + st, STATUS[st]));
      row.appendChild(s);
      tbl.appendChild(row);
    });
    box.appendChild(tbl);

    var act = h('div', 'actions');
    var dl = h('button', 'btn main', 'Unduh hasil (.xlsx)'); dl.type = 'button';
    dl.onclick = exportBatch;
    act.appendChild(dl); box.appendChild(act);
  }

  function exportBatch() {
    if (!window.XLSX) { $('err').textContent = 'Pustaka Excel belum termuat. Muat ulang halaman, lalu coba lagi.'; return; }
    var rows = batch.map(function (r) {
      var st = statusOf(r), j = null, via = '';
      if (r.pick > -1) { j = db.jenis[r.m.c[r.pick].i]; via = r.m.c[r.pick].via; }
      return {
        'Nama di file': r.name,
        'Status': st === 'ok' ? 'Cocok' : (st === 'tidak' ? 'Tidak ditemukan' : 'Belum dipilih'),
        'Nama dagang': j ? j.dagang : '',
        'Kelompok': j ? j.kelompok : '',
        'Nama botani': j ? (j.botani[0] || '') : '',
        'Famili': j ? (j.famili[0] || '') : '',
        'Cocok via': via
      };
    });
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), 'Hasil');
    XLSX.writeFile(wb, 'hasil_cek_jenis_kayu.xlsx');
  }

  function namesFromText(t) {
    return t.split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean);
  }

  function namesFromSheet(ws) {
    var rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
    if (!rows.length) return [];
    var re = /^(nama( tanaman| kayu| jenis| dagang)?|jenis( kayu)?)$/i;
    var col = 0, start = 0;
    for (var j = 0; j < rows[0].length; j++) {
      if (re.test(String(rows[0][j]).trim())) { col = j; start = 1; break; }
    }
    var out = [];
    for (var i = start; i < rows.length; i++) {
      var v = String(rows[i][col] == null ? '' : rows[i][col]).trim();
      if (v) out.push(v);
    }
    return out;
  }

  $('run').onclick = function () {
    $('err').textContent = '';
    var names = namesFromText($('paste').value);
    if (!names.length) { $('err').textContent = 'Tempel minimal satu nama, atau unggah file.'; return; }
    runBatch(names.slice(0, 5000));
  };
  $('sample').onclick = function () {
    $('paste').value = ['Bangkirai', 'rasak', 'Kauri', 'boealat', 'Kayu afrika', 'bankirai', 'Eboni', 'Kayu campuran'].join('\n');
    $('err').textContent = '';
  };
  $('template').onclick = function () {
    if (!window.XLSX) { $('err').textContent = 'Pustaka Excel belum termuat. Muat ulang halaman, lalu coba lagi.'; return; }
    var ws = XLSX.utils.aoa_to_sheet([['Nama Tanaman'], ['Bangkirai'], ['Kauri'], ['Kayu afrika']]);
    var wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Daftar');
    XLSX.writeFile(wb, 'Template_Cek_Jenis_Kayu.xlsx');
  };
  $('file').onchange = function (e) {
    var f = e.target.files && e.target.files[0];
    if (!f) return;
    $('err').textContent = '';
    if (!window.XLSX) { $('err').textContent = 'Pustaka Excel belum termuat. Tempel daftar secara manual, atau muat ulang halaman.'; return; }
    var rd = new FileReader();
    rd.onload = function (ev) {
      try {
        var wb = XLSX.read(new Uint8Array(ev.target.result), { type: 'array' });
        var names = namesFromSheet(wb.Sheets[wb.SheetNames[0]]);
        if (!names.length) { $('err').textContent = 'Tidak ada nama yang terbaca di sheet pertama.'; return; }
        $('paste').value = names.join('\n');
        runBatch(names.slice(0, 5000));
      } catch (x) { $('err').textContent = 'File tidak bisa dibaca. Pastikan formatnya .xlsx, .xls, atau .csv.'; }
    };
    rd.onerror = function () { $('err').textContent = 'File tidak bisa dibuka.'; };
    rd.readAsArrayBuffer(f);
    e.target.value = '';
  };

  /* ---------- mulai ---------- */
  fetch('data/jenis.json').then(function (r) {
    if (!r.ok) throw new Error(r.status);
    return r.json();
  }).then(function (d) {
    meta = d.meta; db = K.prepare(d.jenis);
    $('lead').textContent = nf(meta.jumlah_jenis) + ' jenis dalam empat kelompok: Indah I, Indah II, Komersial I, dan Komersial II.';
    runSearch(false);
  }).catch(function () {
    $('lead').textContent = 'Data tidak bisa dimuat. Muat ulang halaman, atau cek apakah data/jenis.json ada.';
  });
})();
