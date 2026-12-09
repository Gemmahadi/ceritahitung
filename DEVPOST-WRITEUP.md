# CeritaHitung — Devpost Submission Write-up (ConstructEd 2026)

Siap tempel ke form Devpost https://constructed-2026.devpost.com/
Deadline: 29 Des 2026 00:45 EST (= 29 Des 2026 12:45 WIB)

## Project title
CeritaHitung

## Tagline (1 kalimat)
40 soal cerita Kurikulum Merdeka, 3 diagnosis hambatan, bar model interaktif — anak gagal soal cerita bukan karena tak bisa hitung.

## Links
- GitHub repo (publik): https://github.com/Gemmahadi/ceritahitung
- Live demo: GitHub Pages dari repo di atas (aktifkan Pages: Settings → Pages → Deploy from branch main, folder / (root)) — atau jalankan lokal: `python3 -m http.server` lalu buka `index.html`. Aplikasi 100% statis, tanpa server, tanpa akun, tanpa data keluar.
- Screenshots: `screenshots/` di repo (10 PNG: beranda, daftar soal, 3 tahap latihan, laporan diagnosis, dashboard guru, mobile).

## Description — Inspiration
Indonesian students score 366 in mathematics on PISA 2022 (OECD average 472); only 18% reach Level 2, vs 69% OECD-wide (OECD, PISA 2022 Results Vol. I, 2023). Word problems are where this gap bites hardest: one word problem demands three skills at once — reading, modelling, computing — and when a child gets the answer wrong, the teacher cannot see *which* step broke. The child is labelled "bad at math" when often they can compute perfectly well; they just could not turn the story into a model. CeritaHitung finds the exact step where a child gets stuck.

## What it does
- **40 original Indonesian word problems** (Kurikulum Merdeka, grades 4–6: 13/16/11; topics: addition 7, subtraction 6, multiplication 8, division 8, fractions 5, decimals 6), set in Indonesian everyday life — pasar, warung, sawah, angkot, batik, gotong royong. Every problem carries its key numbers, a distractor number, and its correct bar model.
- **Practice mode, 3 scaffolded stages per problem:** (1) BACA — tap the numbers that matter (distractors included); (2) MODEL — build an interactive bar model (join / difference / groups / fractions) with a live proportional preview; (3) HITUNG — pick the operation and answer (fractions like 5/8 and decimals like 4.25 accepted). Instant feedback, 3 levels of hints, "show answer" after 2 wrong tries.
- **Diagnosis mode:** 6 random problems → a Diagnosis Report scoring first-try accuracy per barrier (Baca / Model / Hitung, %), the dominant barrier, specific practice recommendations, and a per-problem table. Printable (print CSS).
- **Teacher dashboard:** problems completed, accuracy per stage and per topic, most-missed problems (with a button to open them). All data stays in localStorage — no account, no data leaves the device.

## How we built it
Vanilla HTML + CSS + JavaScript, zero build step, zero external dependencies/CDN — it works offline, even opened directly from `file://` (problem data ships as both JSON and a JS fallback). Problem data was validated by script (40 unique IDs, every key/distractor number really appears in the problem text, bar-model segments sum to the total, answers match the operation). Verified with Playwright + headless Chromium, 3 full rounds: full practice flows (4 problems, 3 bar-model types + decimals), diagnosis flow, teacher dashboard, class/topic filters, 390px mobile viewport — 0 console errors, 0 failed requests, 0 external requests (see VERIFY.md in the repo).

## Challenges we ran into
- The first bar-model preview mis-scaled when segment values differed by an order of magnitude — fixed with proportional scaling against the largest segment.
- One data error (CH-29: a fraction segment counted 5 instead of 9) was caught only by the automated data validator, not by reading — which is why every number in the bank is now machine-checked.

## Accomplishments that we're proud of
- A diagnosis that names the *step*, not just the score: a child who reads fine but cannot model gets bar-model practice, not more arithmetic drills.
- 40 hand-written, curriculum-aligned problems with verified data, in a tool that runs on any phone with no install and no internet.

## What we learned
- Generic "more practice" fails struggling students: the bottleneck is usually one specific step, and measuring per-step first-try accuracy makes it visible.
- Automated validation of content data matters as much as testing code — the one real bug we shipped was in the data, not the logic.

## What's next for CeritaHitung
- Pilot with 2–3 real classrooms: pre/post diagnosis to measure whether barrier-targeted practice lifts word-problem accuracy.
- 40 more problems (grades 1–3 and 7–9), audio read-aloud for early readers, and an offline-first PWA install.

## AI disclosure (permitted by ConstructEd 2026 rules)
This project was built with the assistance of AI coding agents (Anthropic's Claude / Muse). The AI wrote code and problem drafts; the human author (Gemma Hadi Perkasa, GEMMA WORKS) chose the concept, reviewed and corrected the content (including fixing a data error found by validation), ran verification, and is responsible for the submission. PISA figures cited are from the OECD PISA 2022 report, checked against the source.

## Built With
HTML, CSS, JavaScript (vanilla, no frameworks, no build step)

## Try it out
- GitHub: https://github.com/Gemmahadi/ceritahitung
- Demo: GitHub Pages (aktifkan dari repo) atau jalankan lokal dengan server statis apa pun.

## Team
Solo — Gemma Hadi Perkasa (GEMMA WORKS), gemmahadi@gmail.com
