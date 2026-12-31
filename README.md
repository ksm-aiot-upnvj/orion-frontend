# ORION Frontend — KSM AIoT UPN "Veteran" Jakarta

Antarmuka web interaktif untuk **Kelompok Studi Mahasiswa (KSM) Artificial Intelligence of Things (AIoT)**, Fakultas Ilmu Komputer, UPN "Veteran" Jakarta.

---

## 🌟 Gambaran Umum
Aplikasi frontend ORION menyajikan dua pengalaman pengguna utama:
1. **Laman Publik & Pendaftaran Calon Anggota:** Portal informasi organisasi, etalase riset & proyek AI/IoT, pengenalan divisi, serta formulir pendaftaran interaktif untuk mahasiswa baru.
2. **Panel CRM Pengurus:** Dashboard terproteksi khusus pengurus organisasi untuk meninjau seleksi berkas, mengelola anggota aktif, memonitor perangkat riset, mencatat arus kas keuangan, dan mengarsipkan surat resmi.

---

## 🧭 Struktur Halaman & Fitur

### 🌐 Laman Publik
- **Beranda (`/index.html`):** Informasi visi, statistik organisasi, struktur kepengurusan, etalase riset AIoT, serta tombol akses masuk pengurus.
- **Pendaftaran (`/orion/registration`):** Formulir pendaftaran calon anggota baru dengan validasi data diri, pilihan fokus riset, dan unggah portofolio.

### 🔒 Panel CRM Khusus Pengurus
- **Seleksi Calon Anggota (`/orion/selection`):** Panel peninjauan berkas pendaftaran calon anggota, verifikasi motivasi & komitmen, serta persetujuan penerbitan Member ID.
- **Manajemen Anggota & Alumni (`/orion/members`):** Basis data anggota aktif terdaftar lintas divisi lengkap dengan pencarian, filter, dan rekam jejak karir alumni.
- **Inventaris Lab IoT (`/orion/inventory`):** Pencatatan stok perangkat riset (NVIDIA Jetson, Raspberry Pi, Sensor, Alat Lab) dan peminjaman alat.
- **Transparansi Keuangan (`/orion/finance`):** Pencatatan arus kas masuk/keluar, iuran anggota, dan transparansi dana hibah riset.
- **Arsip Surat & Dokumen (`/orion/archive`):** Penomoran surat resmi universitas dan generator template dokumen LaTeX standar fakultas.

---

## 🛠️ Persiapan & Menjalankan Frontend

### 1. Salin Konfigurasi Lingkungan
Buat file `.env` dari template yang tersedia:
```bash
cp .env.example .env
```
Lalu isi `VITE_API_BASE_URL` dengan alamat backend API. Untuk build production nilai ini **wajib** diisi
(URL absolut atau path same-origin); nilai kosong akan **menggagalkan build** secara sengaja
(lihat guard pada `vite.config.js`).

### 2. Pasang Dependensi
Pastikan Node.js dan pnpm sudah terpasang di komputer Anda:
```bash
pnpm install
```

### 3. Jalankan Server Development
```bash
pnpm run dev
```
Aplikasi akan aktif dan dapat dibuka melalui browser pada alamat
[http://localhost:3000/orion/](http://localhost:3000/orion/) (perhatikan base path `/orion/`).

### 4. Build untuk Production
```bash
VITE_API_BASE_URL=https://api.example.com/orion/api/v1 pnpm run build
```
Hasil kompilasi siap saji akan tersimpan pada folder `dist/`.

### 5. Pemeriksaan Kualitas & Test
```bash
pnpm run lint       # node --check pada seluruh src/**/*.js
pnpm run typecheck  # node --check pada src + file konfigurasi root
pnpm run test       # unit test (node --test) untuk helper di src/modules/ui.js
```
Catatan: project ini tidak memakai TypeScript/ESLint, sehingga `lint` dan `typecheck` memvalidasi
sintaks melalui `node --check` bawaan Node tanpa dependency tambahan.


## 📚 Spesifikasi Kebutuhan

Dokumen SKPL/SRS yang dihasilkan dari implementasi backend dan frontend tersedia di [orion-backend/docs/SKPL.md](../orion-backend/docs/SKPL.md).
