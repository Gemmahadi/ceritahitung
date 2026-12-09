"""Verifikasi end-to-end CeritaHitung dengan Playwright.
Menjalankan alur penuh di browser headless, memeriksa 0 console error,
0 request eksternal, dan mengambil screenshot tiap layar utama.
Jalankan: python3 verify.py  (server http://127.0.0.1:8137 harus jalan)
"""
import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://127.0.0.1:8137/index.html"
SHOT = "/home/hatch/workspace/constructed-2026/screenshots"
PROBLEMS = {p["id"]: p for p in json.load(open("/home/hatch/workspace/constructed-2026/data/problems.json"))}

log = []
def step(msg):
    print(" -", msg); log.append(msg)

def num_str(n):
    # format angka seperti yang dipakai sebagai data-nilai chip (JS String(n))
    if isinstance(n, float) and n.is_integer():
        return str(int(n))
    return str(n)

def jawab_soal(page, pid, screenshot_prefix=None):
    """Menjawab satu soal penuh dengan jawaban benar dari problems.json. Return True jika ringkasan tampil."""
    p = PROBLEMS[pid]
    # Tahap 1 — BACA: bersihkan pilihan lama, lalu klik semua angka penting
    page.wait_for_selector("#tahap-1:not(.hidden)", timeout=5000)
    for c in page.query_selector_all("#chip-angka .chip.selected"):
        c.click()
    for n in p["angkaPenting"]:
        page.click(f'.chip[data-nilai="{num_str(n)}"]')
    page.click("#btn-cek-baca")
    page.wait_for_selector("#btn-lanjut-1:not(.hidden)", timeout=5000)
    fb = page.inner_text("#feedback-baca")
    assert "Betul" in fb, f"{pid} tahap 1 feedback: {fb}"
    if screenshot_prefix:
        page.screenshot(path=f"{SHOT}/{screenshot_prefix}-tahap-baca.png")
    page.click("#btn-lanjut-1")
    # Tahap 2 — MODEL
    page.wait_for_selector("#tahap-2:not(.hidden)", timeout=5000)
    bm = p["barModel"]
    if bm["tipe"] in ("gabung", "selisih"):
        inputs = page.query_selector_all(".segmen-nilai")
        assert len(inputs) == len(bm["segmen"]), f"{pid}: jumlah input segmen {len(inputs)} != {len(bm['segmen'])}"
        for inp, seg in zip(inputs, bm["segmen"]):
            inp.fill(num_str(seg["nilai"]))
        if screenshot_prefix:
            page.screenshot(path=f"{SHOT}/{screenshot_prefix}-bar-model.png")
    elif bm["tipe"] == "kelompok":
        page.fill("#input-jumlah-kelompok", str(bm["jumlahKelompok"]))
        page.fill("#input-nilai-kelompok", num_str(bm["nilaiPerKelompok"]))
        if screenshot_prefix:
            page.screenshot(path=f"{SHOT}/{screenshot_prefix}-bar-model.png")
    elif bm["tipe"] == "pecahan":
        page.fill("#input-jumlah-bagian", str(bm["jumlahBagian"]))
        page.click("#btn-buat-bar")
        page.wait_for_selector(".pecahan-segmen", timeout=5000)
        segs = page.query_selector_all(".pecahan-segmen")
        assert len(segs) == bm["jumlahBagian"], f"{pid}: jumlah segmen pecahan {len(segs)}"
        for s in segs[: bm["bagianDipakai"]]:
            s.click()
        if screenshot_prefix:
            page.screenshot(path=f"{SHOT}/{screenshot_prefix}-bar-model.png")
    page.click("#btn-cek-model")
    page.wait_for_selector("#btn-lanjut-2:not(.hidden)", timeout=5000)
    fb = page.inner_text("#feedback-model")
    assert "benar" in fb.lower(), f"{pid} tahap 2 feedback: {fb}"
    page.click("#btn-lanjut-2")
    # Tahap 3 — HITUNG
    page.wait_for_selector("#tahap-3:not(.hidden)", timeout=5000)
    page.check(f'input[name="operasi"][value="{p["operasi"]}"]')
    page.fill("#input-jawaban", num_str(p["jawaban"]) if not isinstance(p["jawaban"], str) else p["jawaban"])
    if screenshot_prefix:
        page.screenshot(path=f"{SHOT}/{screenshot_prefix}-tahap-hitung.png")
    page.click("#btn-cek-hitung")
    page.wait_for_selector("#btn-lanjut-3:not(.hidden)", timeout=5000)
    fb = page.inner_text("#feedback-hitung")
    assert "Benar" in fb, f"{pid} tahap 3 feedback: {fb}"
    page.click("#btn-lanjut-3")
    page.wait_for_selector("#ringkasan-soal:not(.hidden)", timeout=5000)
    return True

def main():
    console_errors, failed_reqs, external_reqs = [], [], []
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        page = browser.new_page(viewport={"width": 1280, "height": 800})
        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: console_errors.append(str(e)))
        page.on("requestfailed", lambda r: failed_reqs.append(r.url))
        page.on("request", lambda r: external_reqs.append(r.url) if not r.url.startswith("http://127.0.0.1:8137") and not r.url.startswith("data:") else None)

        page.goto(BASE, wait_until="networkidle")
        page.wait_for_selector(".btn-soal", state="attached", timeout=10000)  # daftar soal termuat (view masih tersembunyi)
        # Beranda
        page.click("#nav-beranda")
        assert "40 soal cerita" in page.inner_text("body"), "judul title-first tidak tampil"
        assert page.inner_text("#stat-soal").strip() == "40"
        page.screenshot(path=f"{SHOT}/01-beranda.png")
        step("Beranda tampil: judul title-first + stat 40 soal terlihat")

        # Daftar latihan
        page.click("#nav-latihan")
        n_soal = page.locator(".btn-soal").count()
        assert n_soal == 40, f"daftar soal: {n_soal} != 40"
        page.screenshot(path=f"{SHOT}/02-latihan-daftar.png")
        step(f"Daftar latihan: {n_soal} soal tampil")

        # Jalur salah dulu (CH-01, tahap 1: pilih angka pengecoh saja)
        page.click('.btn-soal[data-id="CH-01"]')
        page.wait_for_selector("#soal-teks", timeout=5000)
        page.click('.chip[data-nilai="2"]')
        page.click("#btn-cek-baca")
        fb = page.inner_text("#feedback-baca")
        assert "Belum tepat" in fb, f"feedback salah tidak muncul: {fb}"
        page.screenshot(path=f"{SHOT}/03a-baca-salah.png")
        step("Jawaban salah tahap BACA memberi feedback 'Belum tepat' (bukan langsung benar)")
        # Hint bertingkat
        page.click("#btn-hint-baca")
        assert page.is_visible("#hint-baca"), "hint tidak muncul"
        step("Tombol Hint tahap BACA menampilkan hint")

        # Alur penuh CH-01 (gabung)
        jawab_soal(page, "CH-01", "03-ch01")
        step("CH-01 selesai penuh (Baca 125+87, Model gabung, Hitung 212)")
        page.screenshot(path=f"{SHOT}/04-ch01-ringkasan.png")
        ringk = page.inner_text("#ringkasan-isi")
        assert "212" in ringk, f"ringkasan tidak memuat jawaban: {ringk}"
        page.click("#btn-kembali-daftar")

        # CH-03 (kelompok/perkalian) — alur penuh tanpa screenshot
        page.click('.btn-soal[data-id="CH-03"]')
        jawab_soal(page, "CH-03")
        step("CH-03 selesai penuh (Model kelompok 8 x 15)")
        page.click("#btn-kembali-daftar")

        # CH-13 (pecahan) — alur penuh
        page.click('.btn-soal[data-id="CH-13"]')
        jawab_soal(page, "CH-13")
        step("CH-13 selesai penuh (Model pecahan 8 bagian, 5 dipakai; jawaban 5/8)")
        page.click("#btn-kembali-daftar")

        # CH-15 (desimal) — alur penuh, jawaban desimal
        page.click('.btn-soal[data-id="CH-15"]')
        jawab_soal(page, "CH-15")
        step("CH-15 selesai penuh (jawaban desimal 4.25)")
        page.click("#btn-kembali-daftar")

        # Filter kelas + topik
        page.select_option("#filter-kelas", "6")
        page.select_option("#filter-topik", "pembagian")
        n = page.locator(".btn-soal").count()
        assert n == 3, f"filter kelas 6 + pembagian: {n} != 3 (CH-18, CH-34, CH-40)"
        step(f"Filter kelas 6 + pembagian: {n} soal (CH-18, CH-34, CH-40) — benar")
        page.select_option("#filter-kelas", "semua")
        page.select_option("#filter-topik", "semua")

        # Diagnosis: 6 soal acak sampai laporan
        page.click("#nav-diagnosis")
        page.click("#btn-mulai-diagnosis")
        for i in range(6):
            page.wait_for_selector("#soal-id", timeout=5000)
            pid = page.inner_text("#soal-id").strip()
            assert pid in PROBLEMS, f"soal diagnosis tidak dikenal: {pid}"
            jawab_soal(page, pid)
            step(f"Diagnosis soal {i+1}/6 ({pid}) selesai")
            page.click("#btn-soal-berikutnya")
            if i < 5:
                page.wait_for_selector("#tahap-1:not(.hidden)", timeout=5000)
        page.wait_for_selector("#laporan-diagnosis:not(.hidden)", timeout=8000)
        page.wait_for_timeout(900)  # tunggu smooth-scroll selesai sebelum screenshot
        lap = page.inner_text("#laporan-diagnosis")
        assert ("Hambatan dominan" in lap or "Tidak ada hambatan dominan" in lap) and "Baca" in lap and "Model" in lap and "Hitung" in lap
        assert page.locator("#laporan-tabel tbody tr").count() == 6
        page.screenshot(path=f"{SHOT}/05-diagnosis-laporan.png")
        step("Laporan diagnosis tampil: 3 skor hambatan + dominan + rekomendasi + tabel 6 soal")

        # Dashboard
        page.click("#nav-dashboard")
        page.wait_for_selector("#dash-total", timeout=5000)
        total = int(page.inner_text("#dash-total"))
        assert total >= 10, f"dashboard total soal selesai {total} < 10 (4 latihan + 6 diagnosis)"
        assert "penjumlahan" in page.inner_text("#dash-per-topik")
        page.screenshot(path=f"{SHOT}/06-dashboard.png")
        step(f"Dashboard tampil: {total} soal selesai, akurasi per topik & per tahap terisi")

        # Mobile viewport
        page.set_viewport_size({"width": 390, "height": 844})
        page.click("#nav-beranda")
        page.screenshot(path=f"{SHOT}/07-mobile-beranda.png")
        overflow = page.evaluate("document.documentElement.scrollWidth > 390")
        assert not overflow, "overflow horizontal di mobile 390px"
        step("Mobile 390px: tidak ada overflow horizontal")

        # file:// (tanpa server) — fallback problems.js
        page2 = browser.new_page(viewport={"width": 1280, "height": 800})
        page2.on("pageerror", lambda e: console_errors.append("file:// " + str(e)))
        page2.goto("file:///home/hatch/workspace/constructed-2026/index.html", wait_until="load")
        page2.wait_for_selector(".btn-soal", state="attached", timeout=10000)
        assert page2.locator(".btn-soal").count() == 40
        step("Buka lewat file:// juga jalan (fallback data/problems.js): 40 soal tampil")
        page2.close()

        browser.close()

    print("\n=== HASIL VERIFIKASI ===")
    print(f"Console errors: {len(console_errors)} -> {console_errors}")
    print(f"Request gagal: {len(failed_reqs)} -> {failed_reqs}")
    print(f"Request eksternal: {len(external_reqs)} -> {external_reqs}")
    assert not console_errors, f"ADA CONSOLE ERROR: {console_errors}"
    assert not failed_reqs, f"ADA REQUEST GAGAL: {failed_reqs}"
    assert not external_reqs, f"ADA REQUEST EKSTERNAL: {external_reqs}"
    print("SEMUA CEK LULUS: 0 console error, 0 request gagal, 0 request eksternal")
    print(f"{len(log)} langkah alur tercatat di atas")

if __name__ == "__main__":
    main()
