/* CeritaHitung — logika aplikasi. Vanilla JS, tanpa dependensi eksternal.
   Data soal: data/problems.json (fetch) dengan fallback window.CERITA_HITUNG_PROBLEMS (data/problems.js) untuk file:// */
'use strict';

let PROBLEMS = [];
const LS_ATTEMPTS = 'ch_attempts_v1';
const LS_DIAG = 'ch_diag_count_v1';

const S = {
  mode: 'latihan', current: null, stage: 1,
  firstTry: { 1: true, 2: true, 3: true },
  attempts: { 1: 0, 2: 0, 3: 0 },
  hintLevel: { 1: 0, 2: 0, 3: 0 },
  sesi: null, diagQueue: [], diagIdx: 0, diagResults: [],
  pecahanDipakai: new Set(), pecahanJumlah: 0,
};

/* ---------- util ---------- */
const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

function fmt(n) {
  if (typeof n !== 'number') return String(n);
  if (Number.isInteger(n)) return n.toLocaleString('id-ID');
  return n.toLocaleString('id-ID', { maximumFractionDigits: 2 });
}
function fmtJawaban(p) { return typeof p.jawaban === 'string' ? p.jawaban : fmt(p.jawaban); }

function parseNum(s) {
  if (s == null) return NaN;
  let t = String(s).trim().replace(/\s/g, '').replace(/rp/gi, '');
  if (!t) return NaN;
  if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, ''); // pemisah ribuan: 1.250 -> 1250
  t = t.replace(',', '.');
  const v = parseFloat(t);
  return v;
}
function parseFraction(s) {
  const m = String(s).trim().match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) return null;
  return { a: parseInt(m[1], 10), b: parseInt(m[2], 10) };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function seededShuffle(arr, seed) {
  const a = arr.slice(); let x = seed;
  const rnd = () => { x |= 0; x = (x + 0x6D2B79F5) | 0; let t = Math.imul(x ^ (x >>> 15), 1 | x); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const WARNA_BAR = ['#93c5fd', '#fbbf24', '#86efac', '#fca5a5', '#c4b5fd', '#fda4af', '#67e8f9', '#fde68a'];

function getAttempts() { try { return JSON.parse(localStorage.getItem(LS_ATTEMPTS) || '[]'); } catch (e) { return []; } }
function saveAttempts(a) { try { localStorage.setItem(LS_ATTEMPTS, JSON.stringify(a)); } catch (e) { /* penyimpanan penuh / tidak tersedia */ } }
function recordAttempt(tahap, benar) {
  const a = getAttempts();
  a.push({ ts: Date.now(), mode: S.mode, sesi: S.sesi, id: S.current.id, kelas: S.current.kelas, topik: S.current.topik, tahap, benar, percobaanKe: S.attempts[tahap] });
  saveAttempts(a);
}

/* ---------- muat data ---------- */
async function loadProblems() {
  try {
    const r = await fetch('data/problems.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    PROBLEMS = await r.json();
  } catch (e) {
    PROBLEMS = window.CERITA_HITUNG_PROBLEMS || [];
  }
  if (!Array.isArray(PROBLEMS) || PROBLEMS.length === 0) {
    document.body.insertAdjacentHTML('afterbegin', '<p style="padding:1rem;background:#fee2e2">Gagal memuat bank soal. Pastikan file data/problems.json ada.</p>');
  }
  const byId = {};
  PROBLEMS.forEach((p) => { byId[p.id] = p; });
  return byId;
}

/* ---------- navigasi ---------- */
function showView(nama) {
  $$('.view').forEach((v) => v.classList.remove('active'));
  $('#view-' + nama).classList.add('active');
  $$('.navbtn').forEach((b) => b.classList.toggle('active', b.dataset.nav === nama));
  if (nama === 'dashboard') renderDashboard();
  window.scrollTo({ top: 0 });
}

/* ---------- daftar soal (latihan) ---------- */
function soalSelesaiIds() {
  const done = new Set();
  getAttempts().forEach((a) => { if (a.tahap === 3 && a.benar) done.add(a.id); });
  return done;
}
function renderDaftarSoal() {
  const fk = $('#filter-kelas').value, ft = $('#filter-topik').value;
  const done = soalSelesaiIds();
  const list = PROBLEMS.filter((p) =>
    (fk === 'semua' || String(p.kelas) === fk) && (ft === 'semua' || p.topik === ft));
  const grid = $('#daftar-soal');
  if (list.length === 0) { grid.innerHTML = '<p>Tidak ada soal untuk filter ini.</p>'; return; }
  grid.innerHTML = list.map((p) => {
    const cuplikan = p.teks.length > 90 ? p.teks.slice(0, 90) + '…' : p.teks;
    return `<button class="btn-soal${done.has(p.id) ? ' selesai' : ''}" data-id="${p.id}">
      <span class="kode">${p.id}</span> · Kelas ${p.kelas} ${done.has(p.id) ? '✓ selesai' : ''}<br>
      ${cuplikan}<br><span class="topik-tag">${p.topik}</span></button>`;
  }).join('');
  grid.querySelectorAll('.btn-soal').forEach((b) =>
    b.addEventListener('click', () => startProblem(b.dataset.id, 'latihan')));
}

/* ---------- alur soal ---------- */
function startProblem(id, mode) {
  const p = PROBLEMS.find((x) => x.id === id);
  if (!p) return;
  S.mode = mode; S.current = p; S.stage = 1;
  S.firstTry = { 1: true, 2: true, 3: true };
  S.attempts = { 1: 0, 2: 0, 3: 0 };
  S.hintLevel = { 1: 0, 2: 0, 3: 0 };
  S.sesi = mode + '-' + Date.now() + '-' + Math.floor(Math.random() * 1e6);
  S.pecahanDipakai = new Set(); S.pecahanJumlah = 0;
  $('#soal-id').textContent = p.id;
  $('#soal-meta').textContent = 'Kelas ' + p.kelas + ' · ' + p.topik;
  $('#soal-teks').textContent = p.teks;
  $('#area-soal').classList.remove('hidden');
  $('#ringkasan-soal').classList.add('hidden');
  renderTahap(1);
  $('#area-soal').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function renderTahap(n) {
  S.stage = n;
  [1, 2, 3].forEach((i) => {
    $('#tahap-' + i).classList.toggle('hidden', i !== n);
    const pill = document.querySelector('.tahap-pill[data-tahap="' + i + '"]');
    pill.classList.toggle('aktif', i === n);
    pill.classList.toggle('selesai', i < n || (S.firstTry[i] === true && S.attempts[i] > 0 && i < n));
  });
  if (n === 1) renderTahap1();
  if (n === 2) renderTahap2();
  if (n === 3) renderTahap3();
}

const NAMA_TAHAP = { 1: 'baca', 2: 'model', 3: 'hitung' };
function setFeedback(n, ok, msg) {
  const el = $('#feedback-' + NAMA_TAHAP[n]);
  el.textContent = msg;
  el.className = 'feedback ' + (ok ? 'benar' : 'salah');
}
function clearFeedback(n) { const el = $('#feedback-' + NAMA_TAHAP[n]); el.textContent = ''; el.className = 'feedback'; }
function showRevealButton(n, fn) {
  const panel = $('#tahap-' + n);
  if (panel.querySelector('.btn-lihat-jawaban')) return;
  const b = document.createElement('button');
  b.className = 'btn btn-ghost btn-lihat-jawaban';
  b.textContent = '👀 Lihat Jawaban Tahap Ini';
  b.addEventListener('click', fn);
  panel.querySelector('.btn-row').appendChild(b);
}

/* ----- Tahap 1: BACA ----- */
function renderTahap1() {
  const p = S.current;
  clearFeedback(1); $('#hint-baca').hidden = true;
  $('#btn-lanjut-1').classList.add('hidden');
  const opsi = seededShuffle(p.angkaPenting.concat(p.pengecoh), hashStr(p.id));
  const box = $('#chip-angka');
  box.innerHTML = '';
  opsi.forEach((n) => {
    const b = document.createElement('button');
    b.className = 'chip'; b.dataset.nilai = String(n); b.textContent = fmt(n);
    b.addEventListener('click', () => b.classList.toggle('selected'));
    box.appendChild(b);
  });
}
function cekBaca() {
  const p = S.current;
  S.attempts[1]++;
  const dipilih = $$('#chip-angka .chip.selected').map((c) => c.dataset.nilai).sort();
  const benar = p.angkaPenting.map((n) => String(n)).sort();
  const ok = JSON.stringify(dipilih) === JSON.stringify(benar);
  recordAttempt(1, ok);
  if (!ok) S.firstTry[1] = false;
  $$('#chip-angka .chip').forEach((c) => {
    c.classList.remove('benar', 'salah');
    if (c.classList.contains('selected')) c.classList.add(ok || benar.includes(c.dataset.nilai) ? 'benar' : 'salah');
  });
  if (ok) {
    setFeedback(1, true, '🎉 Betul! Angka pentingnya: ' + p.angkaPenting.map(fmt).join(', ') + '. Angka ' + p.pengecoh.map(fmt).join(', ') + ' memang tidak dipakai.');
    $('#btn-lanjut-1').classList.remove('hidden');
  } else {
    setFeedback(1, false, 'Belum tepat. Coba baca lagi soalnya — angka mana yang benar-benar dipakai untuk menjawab?');
    if (S.attempts[1] >= 2) showRevealButton(1, () => {
      $$('#chip-angka .chip').forEach((c) => {
        c.classList.toggle('selected', p.angkaPenting.map(String).includes(c.dataset.nilai));
        c.classList.add(p.angkaPenting.map(String).includes(c.dataset.nilai) ? 'benar' : 'salah');
      });
      setFeedback(1, true, 'Angka pentingnya: ' + p.angkaPenting.map(fmt).join(', ') + '. Lanjut ke Tahap 2 ya!');
      $('#btn-lanjut-1').classList.remove('hidden');
    });
  }
}
function hintsBaca() {
  const p = S.current;
  const kalimat = p.teks.split('.').filter((s) => s.trim()).pop().trim() + '.';
  const levels = [
    'Baca soalnya pelan-pelan. Angka apa saja yang disebut di soal?',
    'Yang ditanyakan: ' + kalimat,
    'Ada ' + p.angkaPenting.length + ' angka penting. Angka ' + p.pengecoh.map(fmt).join(' dan ') + ' tidak dipakai untuk menjawab.',
  ];
  const i = Math.min(S.hintLevel[1], levels.length - 1);
  $('#hint-baca').hidden = false; $('#hint-baca').textContent = '💡 Hint ' + (i + 1) + ': ' + levels[i];
  S.hintLevel[1]++;
}

/* ----- Tahap 2: MODEL ----- */
function renderTahap2() {
  const p = S.current, bm = p.barModel;
  clearFeedback(2); $('#hint-model').hidden = true;
  $('#btn-lanjut-2').classList.add('hidden');
  $('#preview-bar').innerHTML = '';
  const area = $('#area-model');
  area.innerHTML = '';
  if (bm.tipe === 'gabung' || bm.tipe === 'selisih') {
    $('#instruksi-model').textContent = bm.tipe === 'gabung'
      ? 'Susun bar model: isi nilai tiap segmen sampai kalau dijumlahkan menjadi ' + fmt(bm.total) + ' ' + p.satuan + '. Kamu boleh menambah atau menghapus segmen.'
      : 'Seluruhnya ada ' + fmt(bm.total) + ' ' + p.satuan + '. Susun bar model dari bagian-bagiannya — salah satu bagiannya adalah yang dicari.';
    const wrap = document.createElement('div');
    wrap.id = 'segmen-wrap';
    bm.segmen.forEach((s) => wrap.appendChild(segmenRow(s.label, '')));
    area.appendChild(wrap);
    const add = document.createElement('button');
    add.className = 'btn btn-ghost'; add.id = 'btn-tambah-segmen'; add.textContent = '＋ Tambah Segmen';
    add.addEventListener('click', () => { wrap.appendChild(segmenRow('Bagian ' + (wrap.children.length + 1), '')); updatePreviewBar(); });
    area.appendChild(add);
    updatePreviewBar();
  } else if (bm.tipe === 'kelompok') {
    $('#instruksi-model').textContent = 'Ada kelompok-kelompok yang sama besar. Isi berapa jumlah kelompoknya dan berapa isi tiap kelompok.';
    area.innerHTML =
      '<div class="model-field"><label for="input-jumlah-kelompok">Jumlah kelompok (' + bm.labelSatuan + ')</label>' +
      '<input type="number" id="input-jumlah-kelompok" min="1" inputmode="numeric" placeholder="contoh: 8"></div>' +
      '<div class="model-field"><label for="input-nilai-kelompok">Isi tiap kelompok (' + p.satuan + ')</label>' +
      '<input type="number" id="input-nilai-kelompok" min="0" step="any" inputmode="decimal" placeholder="contoh: 15"></div>';
    area.querySelectorAll('input').forEach((i) => i.addEventListener('input', updatePreviewBar));
  } else if (bm.tipe === 'pecahan') {
    $('#instruksi-model').textContent = 'Seluruhnya dibagi menjadi bagian-bagian sama besar. Tentukan jumlah bagiannya, lalu klik bagian yang dipakai sampai terwarnai kuning.';
    area.innerHTML =
      '<div class="model-field"><label for="input-jumlah-bagian">Jumlah bagian sama besar</label>' +
      '<input type="number" id="input-jumlah-bagian" min="1" inputmode="numeric" placeholder="contoh: 8"></div>' +
      '<button class="btn btn-ghost" id="btn-buat-bar">Buat Bar</button>' +
      '<div id="pecahan-grid" class="pecahan-grid"></div>' +
      '<p id="pecahan-info" class="muted"></p>';
    $('#btn-buat-bar').addEventListener('click', buatBarPecahan);
  }
}
function segmenRow(label, nilai) {
  const row = document.createElement('div');
  row.className = 'segmen-row';
  row.innerHTML = '<label>' + label + '</label>' +
    '<input type="number" class="segmen-nilai" step="any" inputmode="decimal" placeholder="nilai" value="' + nilai + '">' +
    '<button class="btn btn-ghost btn-hapus-segmen" type="button">✕</button>';
  row.querySelector('.btn-hapus-segmen').addEventListener('click', () => { row.remove(); updatePreviewBar(); });
  row.querySelector('.segmen-nilai').addEventListener('input', updatePreviewBar);
  return row;
}
function renderBar(segments, total) {
  const box = $('#preview-bar');
  if (!segments.length || total <= 0) { box.innerHTML = '<p class="muted">Pratinjau bar model muncul di sini saat kamu mengisi nilai.</p>'; return; }
  const sum = segments.reduce((a, s) => a + s.nilai, 0);
  box.innerHTML = '<div class="bar-total">' + segments.map((s, i) =>
    '<div class="bar-segmen" style="flex-grow:' + Math.max(s.nilai, 0.01) + ';background:' + WARNA_BAR[i % WARNA_BAR.length] + '">' +
    '<span class="nilai">' + fmt(s.nilai) + '</span><span class="label">' + s.label + '</span></div>').join('') + '</div>' +
    '<p class="bar-keterangan">Jumlah segmen saat ini: ' + fmt(sum) + (total ? ' · Target: ' + fmt(total) : '') + '</p>';
}
function updatePreviewBar() {
  const p = S.current, bm = p.barModel;
  if (bm.tipe === 'gabung' || bm.tipe === 'selisih') {
    const segs = $$('#segmen-wrap .segmen-row').map((r) => {
      const v = parseNum(r.querySelector('.segmen-nilai').value);
      return { label: r.querySelector('label').textContent, nilai: isNaN(v) ? 0 : v };
    }).filter((s) => s.nilai > 0);
    renderBar(segs, bm.total);
  } else if (bm.tipe === 'kelompok') {
    const j = parseInt($('#input-jumlah-kelompok').value, 10);
    const v = parseNum($('#input-nilai-kelompok').value);
    if (!isNaN(j) && j > 0 && j <= 60 && !isNaN(v) && v > 0) {
      renderBar(Array.from({ length: j }, (_, i) => ({ label: (i + 1) + '', nilai: v })), bm.total);
    } else {
      $('#preview-bar').innerHTML = '<p class="muted">Isi jumlah kelompok dan isi tiap kelompok untuk melihat bar model-nya.</p>';
    }
  }
}
function buatBarPecahan() {
  const p = S.current, bm = p.barModel;
  const n = parseInt($('#input-jumlah-bagian').value, 10);
  const grid = $('#pecahan-grid');
  if (isNaN(n) || n < 1 || n > 40) { setFeedback(2, false, 'Isi dulu jumlah bagiannya (1–40).'); return; }
  S.pecahanJumlah = n; S.pecahanDipakai = new Set();
  grid.innerHTML = '';
  for (let i = 0; i < n; i++) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pecahan-segmen'; b.textContent = (i + 1);
    b.addEventListener('click', () => {
      if (S.pecahanDipakai.has(i)) { S.pecahanDipakai.delete(i); b.classList.remove('dipakai'); }
      else { S.pecahanDipakai.add(i); b.classList.add('dipakai'); }
      updatePecahanInfo();
    });
    grid.appendChild(b);
  }
  updatePecahanInfo();
}
function updatePecahanInfo() {
  $('#pecahan-info').textContent = 'Bagian yang dipakai: ' + S.pecahanDipakai.size + ' dari ' + S.pecahanJumlah + ' bagian. (Klik bagian untuk mewarnai / membatalkan.)';
}
function cekModel() {
  const p = S.current, bm = p.barModel;
  S.attempts[2]++;
  let ok = false, msgSalah = '';
  if (bm.tipe === 'gabung' || bm.tipe === 'selisih') {
    const vals = $$('#segmen-wrap .segmen-nilai').map((i) => parseNum(i.value));
    if (vals.some((v) => isNaN(v))) { msgSalah = 'Isi dulu semua nilai segmennya.'; }
    else {
      const benar = bm.segmen.map((s) => s.nilai).sort((a, b) => a - b);
      const isi = vals.slice().sort((a, b) => a - b);
      ok = JSON.stringify(isi) === JSON.stringify(benar);
      msgSalah = ok ? '' : 'Bar model-nya belum cocok. Cek lagi: jumlah segmen harus ' + fmt(bm.total) + ' ' + p.satuan + '.';
    }
  } else if (bm.tipe === 'kelompok') {
    const j = parseInt($('#input-jumlah-kelompok').value, 10);
    const v = parseNum($('#input-nilai-kelompok').value);
    if (isNaN(j) || isNaN(v)) msgSalah = 'Isi dulu jumlah kelompok dan isi tiap kelompok.';
    else { ok = (j === bm.jumlahKelompok && Math.abs(v - bm.nilaiPerKelompok) < 1e-9); msgSalah = 'Belum cocok. Ada berapa kelompok? Tiap kelompok isinya berapa?'; }
  } else if (bm.tipe === 'pecahan') {
    if (!S.pecahanJumlah) msgSalah = 'Tentukan dulu jumlah bagiannya, lalu klik bagian yang dipakai.';
    else { ok = (S.pecahanJumlah === bm.jumlahBagian && S.pecahanDipakai.size === bm.bagianDipakai); msgSalah = 'Belum cocok. Seluruhnya dibagi jadi berapa bagian? Berapa bagian yang dipakai?'; }
  }
  recordAttempt(2, ok);
  if (!ok) S.firstTry[2] = false;
  if (ok) {
    setFeedback(2, true, '🎉 Bar model-nya benar! ' + deskripsiBar(p));
    $('#btn-lanjut-2').classList.remove('hidden');
  } else {
    setFeedback(2, false, msgSalah || 'Belum tepat, coba lagi.');
    if (S.attempts[2] >= 2) showRevealButton(2, () => { isiModelBenar(); setFeedback(2, true, 'Ini bar model yang benar: ' + deskripsiBar(p)); $('#btn-lanjut-2').classList.remove('hidden'); });
  }
}
function deskripsiBar(p) {
  const bm = p.barModel;
  if (bm.tipe === 'gabung' || bm.tipe === 'selisih') return bm.segmen.map((s) => s.label + ' ' + fmt(s.nilai)).join(' + ') + ' = ' + fmt(bm.total) + ' ' + p.satuan + '.';
  if (bm.tipe === 'kelompok') return bm.jumlahKelompok + ' kelompok × ' + fmt(bm.nilaiPerKelompok) + ' = ' + fmt(bm.total) + ' ' + p.satuan + '.';
  return bm.jumlahBagian + ' bagian sama besar, ' + bm.bagianDipakai + ' bagian dipakai.';
}
function isiModelBenar() {
  const p = S.current, bm = p.barModel;
  if (bm.tipe === 'gabung' || bm.tipe === 'selisih') {
    const wrap = $('#segmen-wrap'); wrap.innerHTML = '';
    bm.segmen.forEach((s) => wrap.appendChild(segmenRow(s.label, String(s.nilai))));
    updatePreviewBar();
  } else if (bm.tipe === 'kelompok') {
    $('#input-jumlah-kelompok').value = bm.jumlahKelompok;
    $('#input-nilai-kelompok').value = bm.nilaiPerKelompok;
    updatePreviewBar();
  } else if (bm.tipe === 'pecahan') {
    $('#input-jumlah-bagian').value = bm.jumlahBagian;
    buatBarPecahan();
    $$('#pecahan-grid .pecahan-segmen').slice(0, bm.bagianDipakai).forEach((b, i) => { b.classList.add('dipakai'); S.pecahanDipakai.add(i); });
    updatePecahanInfo();
  }
}
function hintsModel() {
  const p = S.current, bm = p.barModel;
  let levels;
  if (bm.tipe === 'gabung') levels = [
    'Bar model soal ini punya ' + bm.segmen.length + ' segmen yang kalau dijumlahkan menjadi ' + fmt(bm.total) + ' ' + p.satuan + '.',
    'Segmen-segmennya: ' + bm.segmen.map((s) => s.label).join(' dan ') + '.',
    'Nilai segmennya: ' + bm.segmen.map((s) => s.label + ' = ' + fmt(s.nilai)).join(', ') + '.',
  ];
  else if (bm.tipe === 'selisih') levels = [
    'Seluruhnya ada ' + fmt(bm.total) + ' ' + p.satuan + '. Satu bagiannya sudah diketahui, satu bagian lagi yang dicari.',
    'Bagian yang diketahui: ' + bm.segmen[0].label + ' = ' + fmt(bm.segmen[0].nilai) + '. Berapa sisanya?',
    'Bagian yang dicari: ' + fmt(bm.segmen[1].nilai) + ' ' + p.satuan + '.',
  ];
  else if (bm.tipe === 'kelompok') levels = [
    'Ada kelompok-kelompok yang sama besar. Berapa jumlah kelompoknya?',
    'Jumlah kelompoknya: ' + bm.jumlahKelompok + ' ' + bm.labelSatuan + '.',
    'Tiap kelompok berisi ' + fmt(bm.nilaiPerKelompok) + ' ' + p.satuan + '.',
  ];
  else levels = [
    'Seluruhnya dibagi menjadi ' + bm.jumlahBagian + ' bagian sama besar.',
    'Ada ' + bm.bagianDipakai + ' bagian yang dipakai.',
    'Jumlah bagian: ' + bm.jumlahBagian + ', bagian yang dipakai: ' + bm.bagianDipakai + '.',
  ];
  const i = Math.min(S.hintLevel[2], levels.length - 1);
  $('#hint-model').hidden = false; $('#hint-model').textContent = '💡 Hint ' + (i + 1) + ': ' + levels[i];
  S.hintLevel[2]++;
}

/* ----- Tahap 3: HITUNG ----- */
function renderTahap3() {
  const p = S.current;
  clearFeedback(3); $('#hint-hitung').hidden = true;
  $('#btn-lanjut-3').classList.add('hidden');
  $$('input[name="operasi"]').forEach((r) => { r.checked = false; });
  $('#input-jawaban').value = '';
  $('#jawaban-format').textContent = typeof p.jawaban === 'string'
    ? '(tulis sebagai pecahan, contoh: ' + p.jawaban + ')'
    : '(satuan: ' + p.satuan + (Number.isInteger(p.jawaban) ? '' : ' — boleh pakai koma desimal, contoh: 4,25') + ')';
}
function cekHitung() {
  const p = S.current;
  const op = (document.querySelector('input[name="operasi"]:checked') || {}).value;
  const raw = $('#input-jawaban').value;
  if (!op) { setFeedback(3, false, 'Pilih dulu operasinya.'); return; }
  if (!String(raw).trim()) { setFeedback(3, false, 'Tulis dulu jawaban akhirnya.'); return; }
  S.attempts[3]++;
  let jawabBenar = false;
  if (typeof p.jawaban === 'string') {
    const fr = parseFraction(raw);
    if (fr) {
      const exp = parseFraction(p.jawaban);
      jawabBenar = fr.a * exp.b === fr.b * exp.a ||
        (p.jawabanAlternatif || []).some((alt) => { const a2 = parseFraction(alt); return fr.a * a2.b === fr.b * a2.a; });
    }
    if (!jawabBenar) { const v = parseNum(raw); if (!isNaN(v)) { const exp = parseFraction(p.jawaban); jawabBenar = Math.abs(v - exp.a / exp.b) < 1e-9; } }
  } else {
    const v = parseNum(raw);
    jawabBenar = !isNaN(v) && Math.abs(v - p.jawaban) < 0.001;
  }
  const opBenar = op === p.operasi;
  const ok = opBenar && jawabBenar;
  recordAttempt(3, ok);
  if (!ok) S.firstTry[3] = false;
  if (ok) {
    setFeedback(3, true, '🎉 Benar sekali! Jawabannya ' + fmtJawaban(p) + ' ' + p.satuan + '.');
    $('#btn-lanjut-3').classList.remove('hidden');
  } else if (!opBenar) {
    setFeedback(3, false, 'Operasinya belum tepat. Coba pikirkan lagi: angkanya digabung, dikurangi, dikali berulang, atau dibagi rata?');
    if (S.attempts[3] >= 2) showRevealButton(3, revealHitung);
  } else {
    setFeedback(3, false, 'Operasinya sudah benar (' + p.operasi + '), tapi hasil hitungnya belum tepat. Hitung lagi pelan-pelan.');
    if (S.attempts[3] >= 2) showRevealButton(3, revealHitung);
  }
}
function revealHitung() {
  const p = S.current;
  const radio = document.querySelector('input[name="operasi"][value="' + p.operasi + '"]');
  if (radio) radio.checked = true;
  $('#input-jawaban').value = typeof p.jawaban === 'string' ? p.jawaban : String(p.jawaban).replace('.', ',');
  setFeedback(3, true, 'Operasi yang benar: ' + p.operasi + '. Jawaban: ' + fmtJawaban(p) + ' ' + p.satuan + '.');
  $('#btn-lanjut-3').classList.remove('hidden');
}
function hintsHitung() {
  const p = S.current;
  const levels = [
    'Pikirkan kata kuncinya: "seluruhnya" biasanya digabung, "tersisa" biasanya dikurangi, "setiap ... berisi" bisa dikali, "dibagi sama rata" berarti pembagian.',
    'Operasi yang tepat: ' + p.operasi + '. Sekarang hitung hasilnya.',
    'Jawaban: ' + fmtJawaban(p) + ' ' + p.satuan + '.',
  ];
  const i = Math.min(S.hintLevel[3], levels.length - 1);
  $('#hint-hitung').hidden = false; $('#hint-hitung').textContent = '💡 Hint ' + (i + 1) + ': ' + levels[i];
  S.hintLevel[3]++;
}

/* ----- ringkasan soal ----- */
function tampilkanRingkasan() {
  const p = S.current;
  const baris = (tahap, nama) => {
    const ok = S.firstTry[tahap];
    return '<div class="ringkasan-item"><span class="' + (ok ? 'ok' : 'no') + '">' + (ok ? '✓' : '✗') + '</span><span><strong>' + nama + ':</strong> ' + (ok ? 'benar pada percobaan pertama' : 'perlu ' + S.attempts[tahap] + ' percobaan') + '</span></div>';
  };
  $('#ringkasan-isi').innerHTML =
    baris(1, 'Tahap 1 — Baca') + baris(2, 'Tahap 2 — Model') + baris(3, 'Tahap 3 — Hitung') +
    '<p><strong>Jawaban benar:</strong> ' + fmtJawaban(p) + ' ' + p.satuan + ' (' + p.operasi + '). ' + deskripsiBar(p) + '</p>' +
    (S.mode === 'diagnosis' ? '<p>Soal diagnosis ' + (S.diagIdx + 1) + ' dari 6 selesai.</p>' : '');
  [1, 2, 3].forEach((i) => $('#tahap-' + i).classList.add('hidden'));
  $('#ringkasan-soal').classList.remove('hidden');
  $('#ringkasan-judul').textContent = S.firstTry[1] && S.firstTry[2] && S.firstTry[3] ? '🎉 Sempurna! Semua tahap benar dari percobaan pertama!' : '🎉 Soal selesai!';
  $('#btn-soal-berikutnya').textContent = S.mode === 'diagnosis'
    ? (S.diagIdx + 1 >= S.diagQueue.length ? 'Lihat Laporan Diagnosis 📋' : 'Soal Diagnosis Berikutnya →')
    : 'Soal Berikutnya →';
  $('#ringkasan-soal').scrollIntoView({ behavior: 'smooth' });
}
function soalBerikutnya() {
  if (S.mode === 'diagnosis') {
    S.diagResults.push({ id: S.current.id, topik: S.current.topik, baca: S.firstTry[1], model: S.firstTry[2], hitung: S.firstTry[3] });
    S.diagIdx++;
    if (S.diagIdx >= S.diagQueue.length) { tampilkanLaporan(); return; }
    startProblem(S.diagQueue[S.diagIdx], 'diagnosis');
    updateDiagProgress();
    return;
  }
  const fk = $('#filter-kelas').value, ft = $('#filter-topik').value;
  const list = PROBLEMS.filter((p) => (fk === 'semua' || String(p.kelas) === fk) && (ft === 'semua' || p.topik === ft));
  const idx = list.findIndex((p) => p.id === S.current.id);
  const next = list[(idx + 1) % list.length];
  startProblem(next.id, 'latihan');
}

/* ---------- diagnosis ---------- */
function updateDiagProgress() {
  $('#diag-posisi').textContent = String(S.diagIdx + 1);
  $('#diag-bar').style.width = Math.round((S.diagIdx / S.diagQueue.length) * 100) + '%';
}
function mulaiDiagnosis() {
  S.diagQueue = seededShuffle(PROBLEMS.map((p) => p.id), (Date.now() % 100000) | 0).slice(0, 6);
  S.diagIdx = 0; S.diagResults = [];
  $('#diagnosis-intro').classList.add('hidden');
  $('#laporan-diagnosis').classList.add('hidden');
  $('#diagnosis-progres').classList.remove('hidden');
  $('#diagnosis-area').appendChild($('#area-soal'));
  updateDiagProgress();
  startProblem(S.diagQueue[0], 'diagnosis');
}
function tampilkanLaporan() {
  const r = S.diagResults;
  const skor = (k) => Math.round((r.filter((x) => x[k]).length / r.length) * 100);
  const sBaca = skor('baca'), sModel = skor('model'), sHitung = skor('hitung');
  const skorArr = [['Baca', sBaca], ['Model', sModel], ['Hitung', sHitung]];
  const terendah = Math.min(sBaca, sModel, sHitung);
  const dominan = skorArr.filter((x) => x[1] === terendah).map((x) => x[0]);
  const rekomendasi = {
    Baca: 'Latihan Tahap BACA: minta anak membaca soal keras-keras, lalu menandai angka yang ditanyakan sebelum menghitung. Mulai dari soal kelas 4 topik penjumlahan dan pengurangan. Target: skor Baca ≥ 80%.',
    Model: 'Latihan Tahap MODEL: sebelum menghitung, selalu gambar bar model dulu. Mulai dari soal gabung (penjumlahan) kelas 4, lalu soal kelompok (perkalian). Target: skor Model ≥ 80%.',
    Hitung: 'Latihan Tahap HITUNG: kuatkan operasi dasar — perkalian dan pembagian kelas 4–5, plus berhitung cepat 10 menit sehari. Target: skor Hitung ≥ 80%.',
  };
  $('#laporan-tanggal').textContent = new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  $('#laporan-skor').innerHTML = skorArr.map(([nama, s]) =>
    '<div class="skor-box ' + (s < 60 ? 'rendah' : 'baik') + '"><div class="skor-num" data-skor="' + nama.toLowerCase() + '">' + s + '%</div><div><strong>' + nama + '</strong></div><div class="muted">benar percobaan pertama</div></div>').join('');
  $('#laporan-dominan').innerHTML = terendah >= 80
    ? '<strong>Tidak ada hambatan dominan — semua skor ≥ 80%.</strong><br>' +
      'Hebat! Ketiga hambatan sudah di atas 80%. Lanjutkan dengan soal yang lebih menantang (kelas 6, topik pecahan dan desimal).'
    : '<strong>Hambatan dominan: ' + dominan.join(' & ') + ' (' + terendah + '%)</strong><br>' +
      'Anak paling sering macet di tahap ' + dominan.join(' dan ') + '. Itu bukan berarti ia tidak bisa berhitung — latihannya harus fokus ke tahap itu dulu.';
  $('#laporan-rekomendasi').innerHTML = '<h4>Rekomendasi latihan</h4><ul>' +
    dominan.map((d) => '<li>' + rekomendasi[d] + '</li>').join('') +
    (terendah >= 80 ? '' : '<li>Ulangi diagnosis sesudah 1–2 minggu latihan fokus untuk melihat perkembangan skornya.</li>') + '</ul>';
  $('#laporan-tabel tbody').innerHTML = r.map((x) => {
    const c = (b) => b ? '✓' : '✗';
    return '<tr><td>' + x.id + '</td><td>' + x.topik + '</td><td>' + c(x.baca) + '</td><td>' + c(x.model) + '</td><td>' + c(x.hitung) + '</td></tr>';
  }).join('');
  $('#diagnosis-progres').classList.add('hidden');
  $('#area-soal').classList.add('hidden');
  $('#laporan-diagnosis').classList.remove('hidden');
  $('#laporan-diagnosis').scrollIntoView({ behavior: 'smooth' });
  try { localStorage.setItem(LS_DIAG, String((parseInt(localStorage.getItem(LS_DIAG) || '0', 10) || 0) + 1)); } catch (e) { /* abaikan */ }
}

/* ---------- dashboard ---------- */
function renderDashboard() {
  const a = getAttempts();
  const selesai = new Set();
  a.forEach((x) => { if (x.tahap === 3 && x.benar) selesai.add(x.sesi); });
  $('#dash-total').textContent = String(selesai.size);
  $('#dash-percobaan').textContent = String(a.length);
  let dc = 0; try { dc = parseInt(localStorage.getItem(LS_DIAG) || '0', 10) || 0; } catch (e) { /* abaikan */ }
  $('#dash-diagnosis').textContent = String(dc);

  const tahapNama = { 1: 'Tahap 1 — Baca', 2: 'Tahap 2 — Model', 3: 'Tahap 3 — Hitung' };
  $('#dash-per-tahap').innerHTML = [1, 2, 3].map((t) => {
    const first = a.filter((x) => x.tahap === t && x.percobaanKe === 1);
    const benar = first.filter((x) => x.benar).length;
    const pct = first.length ? Math.round((benar / first.length) * 100) : 0;
    return '<div><strong>' + tahapNama[t] + ':</strong> ' + pct + '% benar pada percobaan pertama (' + benar + '/' + first.length + ' soal)' +
      '<div class="bar-meter"><div style="width:' + pct + '%"></div></div></div>';
  }).join('') || '<p class="muted">Belum ada data.</p>';

  const topikList = ['penjumlahan', 'pengurangan', 'perkalian', 'pembagian', 'pecahan', 'desimal'];
  $('#dash-per-topik').innerHTML = topikList.map((t) => {
    const first = a.filter((x) => x.tahap === 3 && x.percobaanKe === 1 && x.topik === t);
    if (!first.length) return '<div><strong>' + t + ':</strong> <span class="muted">belum ada data</span></div>';
    const benar = first.filter((x) => x.benar).length;
    const pct = Math.round((benar / first.length) * 100);
    return '<div><strong>' + t + ':</strong> ' + pct + '% (' + benar + '/' + first.length + ')' +
      '<div class="bar-meter"><div style="width:' + pct + '%"></div></div></div>';
  }).join('');

  const salah = {};
  a.forEach((x) => { if (!x.benar) salah[x.id] = (salah[x.id] || 0) + 1; });
  const top = Object.entries(salah).sort((x, y) => y[1] - x[1]).slice(0, 5);
  $('#dash-sering-salah').innerHTML = top.length ? '<ol>' + top.map(([id, n]) => {
    const p = PROBLEMS.find((x) => x.id === id);
    return '<li><strong>' + id + '</strong> (' + (p ? p.topik : '?') + ') — ' + n + ' jawaban salah. <button class="btn btn-ghost" data-buka="' + id + '">Buka soal</button></li>';
  }).join('') + '</ol>' : '<p class="muted">Belum ada soal yang salah. 🎉</p>';
  $$('#dash-sering-salah [data-buka]').forEach((b) => b.addEventListener('click', () => {
    $('#filter-kelas').value = 'semua'; $('#filter-topik').value = 'semua'; renderDaftarSoal();
    showView('latihan'); startProblem(b.dataset.buka, 'latihan');
  }));
}

/* ---------- init ---------- */
document.addEventListener('DOMContentLoaded', async () => {
  await loadProblems();
  renderDaftarSoal();
  $$('.navbtn').forEach((b) => b.addEventListener('click', () => showView(b.dataset.nav)));
  $$('[data-goto]').forEach((b) => b.addEventListener('click', () => showView(b.dataset.goto)));
  $('#filter-kelas').addEventListener('change', renderDaftarSoal);
  $('#filter-topik').addEventListener('change', renderDaftarSoal);
  $('#btn-tutup-soal').addEventListener('click', () => {
    $('#area-soal').classList.add('hidden');
    if (S.mode === 'diagnosis') {
      $('#diagnosis-progres').classList.add('hidden');
      $('#diagnosis-intro').classList.remove('hidden');
      $('#view-latihan').appendChild($('#area-soal'));
    }
  });
  $('#btn-cek-baca').addEventListener('click', cekBaca);
  $('#btn-hint-baca').addEventListener('click', hintsBaca);
  $('#btn-lanjut-1').addEventListener('click', () => renderTahap(2));
  $('#btn-cek-model').addEventListener('click', cekModel);
  $('#btn-hint-model').addEventListener('click', hintsModel);
  $('#btn-lanjut-2').addEventListener('click', () => renderTahap(3));
  $('#btn-cek-hitung').addEventListener('click', cekHitung);
  $('#btn-hint-hitung').addEventListener('click', hintsHitung);
  $('#btn-lanjut-3').addEventListener('click', tampilkanRingkasan);
  $('#btn-soal-berikutnya').addEventListener('click', soalBerikutnya);
  $('#btn-kembali-daftar').addEventListener('click', () => {
    $('#area-soal').classList.add('hidden');
    if (S.mode === 'diagnosis') {
      $('#diagnosis-progres').classList.add('hidden');
      $('#diagnosis-intro').classList.remove('hidden');
      $('#view-latihan').appendChild($('#area-soal'));
    }
    renderDaftarSoal();
  });
  $('#btn-mulai-diagnosis').addEventListener('click', mulaiDiagnosis);
  $('#btn-cetak').addEventListener('click', () => window.print());
  $('#btn-ulang-diagnosis').addEventListener('click', mulaiDiagnosis);
  $('#btn-hapus-data').addEventListener('click', () => {
    if (confirm('Hapus semua data latihan di perangkat ini?')) {
      try { localStorage.removeItem(LS_ATTEMPTS); localStorage.removeItem(LS_DIAG); } catch (e) { /* abaikan */ }
      renderDashboard(); renderDaftarSoal();
    }
  });
});
