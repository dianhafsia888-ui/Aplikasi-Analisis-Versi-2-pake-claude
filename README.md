# Analisis PAS & PTS (PWA)

Aplikasi input dan analisis jawaban siswa PAS/PTS untuk HP dan laptop. Tanpa internet setelah dibuka pertama kali, tanpa library eksternal.

## Fitur
- Input per siswa (HP) atau tabel (laptop); isi cepat "nomor yang salah" untuk pilihan ganda
- Analisis butir soal (tingkat kesukaran & daya pembeda), distribusi nilai, ketuntasan klasikal
- Remedial & pengayaan otomatis, kisi-kisi, lampiran foto/PDF
- Rekap semua mapel, peringkat, ekspor Excel (.xlsx) dan cetak A4
- Impor daftar siswa dari Excel/CSV, cadangan & pulihkan data (JSON), arsip tahun ajaran
- Tema terang/gelap, bisa dipasang seperti aplikasi

## Pasang di GitHub Pages
1. Buat repository baru, unggah SEMUA file di folder ini (jangan dalam subfolder).
2. Settings → Pages → Branch `main` / folder `/ (root)` → Save.
3. Buka alamat `https://<akun>.github.io/<repo>/`, lalu "Pasang aplikasi" / "Add to Home Screen".

Saat memperbarui file, ubah nomor versi `CACHE` di `sw.js` agar pengguna menerima pembaruan.

## Catatan penting
- Data tersimpan di browser perangkat ini. **Lakukan Cadangan rutin** (Siswa & Pengaturan → Cadangan).
- Login awal: pengguna `hendri`, sandi `4321` — segera ganti. Login hanya kunci kenyamanan di sisi perangkat, bukan keamanan penuh.
- Data dari versi lama otomatis dimigrasi.
