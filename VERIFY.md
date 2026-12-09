# VERIFY.md — Hasil Verifikasi CeritaHitung

**Tanggal verifikasi:** 9 Desember 2026
**Metode:** Playwright (Python) + Chromium headless, terhadap server statis lokal `python3 -m http.server 8137` di `http://127.0.0.1:8137/`, plus satu putaran lewat `file://`.
**Skrip:** `verify.py` (dijalankan ulang 3×; putaran terakhir lulus penuh tanpa perubahan kode di antaranya).

## Ringkasan hasil

| Cek | Hasil |
|---|---|
| Console errors | **0** |
| Request gagal (HTTP gagal / resource gagal dimuat) | **0** |
| Request eksternal (di luar 127.0.0.1:8137) | **0** |
| Alur penuh latihan | **LULUS** (4 soal, 3 tipe bar model + desimal) |
| Alur penuh diagnosis (6 soal acak → laporan) | **LULUS** |
| Dashboard | **LULUS** (10 soal selesai tercatat) |
| Filter kelas + topik | **LULUS** (kelas 6 + pembagian = 3 soal: CH-18, CH-34, CH-40) |
| Mobile 390px | **LULUS** (tanpa overflow horizontal) |
| Buka lewat `file://` | **LULUS** (fallback `data/problems.js`, 40 soal tampil) |

## Yang diklik & yang terlihat (putaran terakhir, 19 langkah)

1. **Beranda** — judul title-first tampil ("40 soal cerita Kurikulum Merdeka, 3 diagnosis hambatan, bar model interaktif — anak gagal soal cerita bukan karena tak bisa hitung") + kartu stat "40". → `01-beranda.png`
2. **Latihan → daftar soal** — 40 kartu soal tampil. → `02-latihan-daftar.png`
3. **CH-01, jawaban salah di Tahap BACA** — klik chip pengecoh "2" lalu Periksa → feedback "Belum tepat" muncul (bukan langsung benar). → `03a-baca-salah.png`
4. **Tombol Hint Tahap BACA** — hint level 1 tampil.
5. **CH-01 alur penuh** — BACA: chip 125 + 87 → "Betul!"; MODEL: segmen 125 + 87 → pratinjau bar proporsional "Jumlah segmen saat ini: 212 · Target: 212" → "Bar model-nya benar!"; HITUNG: operasi penjumlahan + jawaban 212 → "Benar sekali!"; ringkasan menampilkan "212" dan status per tahap. → `03-ch01-tahap-baca.png`, `03-ch01-bar-model.png`, `03-ch01-tahap-hitung.png`, `04-ch01-ringkasan.png`
6. **CH-03 alur penuh** — MODEL kelompok: 8 kelompok × 15; HITUNG: perkalian, 120. Lulus.
7. **CH-13 alur penuh** — MODEL pecahan: 8 bagian, klik 5 bagian sampai terwarnai; HITUNG: penjumlahan, jawaban `5/8` (pecahan diterima). Lulus.
8. **CH-15 alur penuh** — HITUNG desimal: penjumlahan, jawaban 4.25 (koma desimal diterima). Lulus.
9. **Filter** — kelas 6 + pembagian menghasilkan tepat 3 soal (CH-18, CH-34, CH-40).
10. **Diagnosis** — 6 soal acak (putaran terakhir: CH-22, CH-21, CH-18, CH-01, CH-39, CH-07) masing-masing dijawab penuh 3 tahap dengan jawaban benar, lalu laporan tampil: 3 kotak skor (Baca/Model/Hitung 100% di putaran ini), "Tidak ada hambatan dominan — semua skor ≥ 80%", rekomendasi latihan, dan tabel rincian 6 soal. → `05-diagnosis-laporan.png`
11. **Dashboard** — "10 soal selesai dikerjakan", "31 total percobaan menjawab", "1 diagnosis selesai"; akurasi per tahap tampil (Baca 90% karena satu jawaban salah yang disengaja di langkah 3, Model 100%, Hitung 100%); akurasi per topik terisi. → `06-dashboard.png`
12. **Mobile 390×844** — beranda tampil rapi, `scrollWidth` tidak melebihi 390 (tanpa overflow horizontal). → `07-mobile-beranda.png`
13. **`file://`** — halaman dibuka langsung dari file (tanpa server): 40 soal tampil, membuktikan fallback data bekerja.

## Screenshot

Semua di `screenshots/`:

| File | Isi |
|---|---|
| `01-beranda.png` | Beranda (judul + 5 kartu stat) |
| `02-latihan-daftar.png` | Daftar 40 soal latihan |
| `03a-baca-salah.png` | Feedback jawaban salah Tahap BACA |
| `03-ch01-tahap-baca.png` | CH-01 Tahap 1 — chip angka |
| `03-ch01-bar-model.png` | CH-01 Tahap 2 — bar model 125 + 87 |
| `03-ch01-tahap-hitung.png` | CH-01 Tahap 3 — pilih operasi + jawaban |
| `04-ch01-ringkasan.png` | Ringkasan soal CH-01 |
| `05-diagnosis-laporan.png` | Laporan Diagnosis (3 skor + rekomendasi + tabel) |
| `06-dashboard.png` | Dashboard Guru |
| `07-mobile-beranda.png` | Beranda di viewport mobile 390px |

## Validasi data soal (terpisah dari Playwright)

Skrip Python memeriksa `data/problems.json` sebelum verifikasi browser: 40 soal, ID CH-01–CH-40 unik; semua angka penting & pengecoh benar-benar muncul di teks soal (format id-ID); jumlah segmen bar model = total; jawaban = hasil operasi yang benar. Validasi ini menemukan dan memperbaiki **1 kesalahan data asli** (CH-29: `bagianDipakai` tertulis 5, seharusnya 9 = 5 petak padi + 4 petak jagung).

## Bug yang ditemukan & diperbaiki selama verifikasi

1. `setFeedback`/`clearFeedback` memakai ID `#feedback-1/2/3` yang tidak ada (ID HTML: `#feedback-baca/-model/-hitung`) → page error, chip tidak tampil. Diperbaiki dengan pemetaan nama tahap.
2. Judul laporan tertutup header sticky saat `scrollIntoView` (smooth scroll) → ditambah `scroll-margin-top: 90px` + jeda sebelum screenshot.
3. Wording laporan saat semua skor seri 100% ("Hambatan dominan: Baca & Model & Hitung") → diganti "Tidak ada hambatan dominan — semua skor ≥ 80%".

## Yang belum diuji (batas verifikasi)

- Tombol **Cetak / Simpan PDF** hanya memanggil `window.print()` — dialog print tidak bisa diuji headless; print stylesheet (`@media print`) hanya diperiksa dari kode, bukan dari hasil cetak nyata.
- **"Lihat Jawaban"** sesudah 2× salah: kodenya ada dan dipakai logikanya sama dengan hint level 3, tapi tidak diklik dalam skrip Playwright (hanya jalur benar + 1× salah yang diuji).
- Uji di perangkat HP fisik / browser Safari belum dilakukan (hanya Chromium headless + viewport mobile 390px).
