/* Logika pencarian dan pencocokan nama. Dipakai browser (window.Kayu) dan Node (untuk tes). */
(function (root) {
  'use strict';

  var BIDANG = [
    ['dagang', 'nama dagang'],
    ['botani', 'nama botani'],
    ['sinonim', 'sinonim'],
    ['famili', 'famili'],
    ['daerah', 'nama daerah'],
    ['internasional', 'nama internasional'],
    ['negara_lain', 'nama negara lain']
  ];

  /* Samakan ejaan lama dan baru: oe=u, dj=j, tj=c. Dipakai di kedua sisi (data dan kata kunci). */
  function norm(s) {
    return String(s == null ? '' : s)
      .toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/oe/g, 'u').replace(/dj/g, 'j').replace(/tj/g, 'c')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();
  }

  function buildIndex(jenis) {
    var idx = [];
    jenis.forEach(function (j, i) {
      BIDANG.forEach(function (b) {
        var v = j[b[0]];
        if (typeof v === 'string') v = [v];
        (v || []).forEach(function (t) {
          var n = norm(t);
          if (n) idx.push({ i: i, k: b[0], f: b[1], t: t, n: n });
        });
      });
    });
    return idx;
  }

  function search(idx, jenis, query, kelompok) {
    var n = norm(query), best = {};
    for (var x = 0; x < idx.length; x++) {
      var e = idx[x];
      if (kelompok && kelompok !== 'Semua' && jenis[e.i].kelompok !== kelompok) continue;
      var s = 0;
      if (!n) { if (e.k === 'dagang') s = 1; }
      else if (e.n === n) s = 100;
      else if (e.n.indexOf(n) === 0) s = 70;
      else if ((' ' + e.n).indexOf(' ' + n) > -1) s = 50;
      else if (e.n.indexOf(n) > -1) s = 30;
      if (!s) continue;
      if (e.k === 'dagang') s += 20;
      var b = best[e.i];
      if (!b || s > b.s) best[e.i] = { i: e.i, s: s, f: e.f, k: e.k, t: e.t };
    }
    var out = Object.keys(best).map(function (k) { return best[k]; });
    out.sort(function (a, b) {
      return b.s - a.s || jenis[a.i].dagang.localeCompare(jenis[b.i].dagang, 'id');
    });
    return out;
  }

  function lev(a, b) {
    if (a === b) return 0;
    var prev = [], cur = [], i, j;
    for (j = 0; j <= b.length; j++) prev[j] = j;
    for (i = 1; i <= a.length; i++) {
      cur = [i];
      for (j = 1; j <= b.length; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      }
      prev = cur;
    }
    return prev[b.length];
  }

  function prepare(jenis) {
    return { jenis: jenis, idx: buildIndex(jenis), dagangN: jenis.map(function (j) { return norm(j.dagang); }) };
  }

  /* Hasil: {tipe:'ok'|'pilih'|'mirip'|'tidak', c:[{i, via}], lain:jumlah jenis lain yang memakai nama sama} */
  function matchName(db, name) {
    var n = norm(name);
    if (!n) return { tipe: 'tidak', c: [] };
    var seen = {}, c = [];
    db.idx.forEach(function (e) {
      if (e.n === n && !seen[e.i]) { seen[e.i] = 1; c.push({ i: e.i, via: e.f }); }
    });
    if (c.length) {
      c.sort(function (a, b) { return (a.via === 'nama dagang' ? 0 : 1) - (b.via === 'nama dagang' ? 0 : 1); });
      var persis = c.filter(function (x) { return x.via === 'nama dagang'; }).length;
      if (c.length === 1) return { tipe: 'ok', c: c, lain: 0 };
      /* Satu jenis bernama persis begitu, jenis lain hanya memakainya sebagai nama daerah: ambil yang persis, beri catatan. */
      if (persis === 1) return { tipe: 'ok', c: c, lain: c.length - 1 };
      return { tipe: 'pilih', c: c };
    }
    var batas = n.length < 5 ? 1 : 2, sug = [];
    db.dagangN.forEach(function (d, i) {
      if (Math.abs(d.length - n.length) > batas) return;
      var dist = lev(n, d);
      if (dist <= batas) sug.push({ i: i, via: 'mirip', d: dist });
    });
    sug.sort(function (a, b) { return a.d - b.d; });
    if (sug.length) return { tipe: 'mirip', c: sug.slice(0, 5) };
    return { tipe: 'tidak', c: [] };
  }

  var api = { norm: norm, buildIndex: buildIndex, search: search, prepare: prepare, matchName: matchName, lev: lev };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Kayu = api;
})(typeof self !== 'undefined' ? self : this);
