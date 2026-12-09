# CeritaHitung — ConstructEd 2026 (Devpost)

**CeritaHitung: 40 soal cerita Kurikulum Merdeka, 3 diagnosis hambatan, bar model interaktif — anak gagal soal cerita bukan karena tak bisa hitung**

## Konsep

Anak Indonesia gagal soal cerita matematika **bukan karena tak bisa hitung, tapi karena bahasa soalnya**. Soal cerita menuntut 3 kemampuan sekaligus — **membaca → memodelkan → menghitung** — dan guru tidak tahu di tahap mana anak macet. CeritaHitung mendiagnosis hambatan itu.

**Bukti masalahnya (terverifikasi):** dalam asesmen PISA 2022, skor literasi matematika Indonesia **366**, jauh di bawah rata-rata OECD **472**; hanya **18%** siswa Indonesia yang mencapai minimal Level 2, dibanding **69%** di negara OECD. Sumber: OECD, *PISA 2022 Results, Volume I* (2023).

## Angka-angka terukur

| Angka | Keterangan |
|---|---|
| **40** | soal cerita asli berbahasa Indonesia, Kurikulum Merdeka kelas 4–6 |
| **3** | diagnosis hambatan: Baca · Model · Hitung |
| **6** | topik: penjumlahan, pengurangan, perkalian, pembagian, pecahan, desimal |
| **13 / 16 / 11** | sebaran soal kelas 4 / 5 / 6 |
| **6** | soal acak per sesi Diagnosis |
| **0** | console error, request gagal, dan request eksternal (terverifikasi Playwright) |

Setiap soal punya **angka pengecoh** (angka yang disebut di soal tapi tidak dipakai) — jadi tahap Baca benar-benar menguji kemampuan memilah informasi, bukan sekadar menemukan angka.

## Cara menjalankan

Tidak perlu install apa pun. Pilih salah satu:

```bash
# 1. Server statis (disarankan)
cd constructed-2026
python3 -m http.server 8137
# buka http://127.0.0.1:8137/

# 2. Langsung dari file (juga jalan — data soal punya fallback)
# buka file index.html di browser
```

Tanpa build step, tanpa dependensi eksternal/CDN — jalan sepenuhnya offline. Data tersimpan lokal di perangkat (localStorage); tidak ada akun, tidak ada data yang dikirim ke mana pun.

## Fitur

- **Mode Latihan** — pilih soal (filter kelas & topik), kerjakan 3 tahap:
  1. **BACA** — klik angka-angka yang penting dari soal (ada angka pengecoh).
  2. **MODEL** — susun bar model interaktif: tambah segmen + isi nilai (gabung/selisih), isi jumlah & isi tiap kelompok (perkalian/pembagian), atau klik bagian yang dipakai (pecahan). Pratinjau bar proporsional tampil langsung.
  3. **HITUNG** — pilih operasi, tulis jawaban akhir (angka, desimal koma, atau pecahan seperti `5/8`).
  - Tiap tahap: feedback langsung + hint bertingkat (3 level). Sesudah 2 kali salah, ada tombol "Lihat Jawaban" supaya tidak mentok.
- **Mode Diagnosis** — 6 soal acak, lalu **Laporan Diagnosis**: skor % per hambatan (dihitung dari jawaban benar pada **percobaan pertama**), hambatan dominan, rekomendasi latihan spesifik, dan rincian per soal. Tombol **Cetak / Simpan PDF** (print stylesheet khusus laporan).
- **Dashboard Guru / Orang Tua** — total soal selesai, total percobaan, jumlah diagnosis, akurasi per tahap dan per topik (percobaan pertama), daftar soal yang paling sering salah (dengan tombol buka soal). Data bisa dihapus.

## Struktur file

```
constructed-2026/
├── index.html            # satu-satunya halaman (4 view: Beranda, Latihan, Diagnosis, Dashboard)
├── style.css             # gaya ramah anak, responsif, + print CSS untuk laporan
├── app.js                # seluruh logika (vanilla JS)
├── data/
│   ├── problems.json     # bank 40 soal (sumber kanonik)
│   └── problems.js       # salinan identik, fallback saat dibuka lewat file://
├── screenshots/          # 10 screenshot hasil verifikasi Playwright
├── verify.py             # skrip verifikasi end-to-end (Playwright)
├── VERIFY.md             # hasil verifikasi
└── README.md             # file ini
```

### Format soal (`data/problems.json`)

```json
{
  "id": "CH-01", "kelas": 4, "topik": "penjumlahan", "operasi": "penjumlahan",
  "teks": "Pak Budi memanen 125 kg padi ...",
  "angkaPenting": [125, 87], "pengecoh": [2],
  "jawaban": 212, "satuan": "kg",
  "barModel": { "tipe": "gabung",
    "segmen": [{"label": "Sawah pertama", "nilai": 125}, {"label": "Sawah kedua", "nilai": 87}],
    "total": 212 }
}
```

Tipe bar model: `gabung` (bagian + bagian = total), `selisih` (total − bagian = sisa), `kelompok` (N kelompok sama besar), `pecahan` (N bagian sama besar, sejumlah dipakai).

## Verifikasi

Semua jawaban dan bar model di `problems.json` divalidasi otomatis (skrip di `verify.py` + cek Python saat pembuatan data): tiap angka penting & pengecoh benar-benar muncul di teks soal, jumlah segmen = total, dan jawaban = hasil operasi yang benar.

Verifikasi end-to-end (Playwright, Chromium headless) ada di [`VERIFY.md`](VERIFY.md): alur penuh latihan 4 soal (gabung, kelompok, pecahan, desimal) + diagnosis 6 soal + dashboard + mobile 390px + file:// — **0 console error, 0 request gagal, 0 request eksternal**.

## Catatan

- Konteks soal memakai kehidupan Indonesia: pasar, warung, sawah, angkot, batik, gotong royong, lumbung desa, posyandu, perpustakaan desa.
- Prototype untuk hackathon ConstructEd 2026 — tema teknologi pendidikan, deadline 29 Desember 2026.
