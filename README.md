# MejaQR

Buku menu digital QR untuk cafe/restoran. Next.js 16 + Tailwind 4 + PostgreSQL (Supabase).

## Setup lokal
```bash
npm install
cp .env.example .env.local        # isi DATABASE_URL, DATABASE_SSL, AUTH_SECRET
# 1) Supabase > SQL Editor: tempel dan jalankan isi db/schema.sql
# 2) (hanya untuk uji coba) tempel dan jalankan isi db/seed.sql
npm run test:rls                  # WAJIB: memastikan data terkunci dari API publik Supabase
npm run create-admin -- email@kamu.com "PasswordKuat123" "Nama Pemilik"
npm run dev
```

Alamat penting:
- Menu pelanggan: `/kopi-senja?t=TOKEN_MEJA` (token ada di tabel `tables`, kolom `qr_token`)
- Keranjang: `/kopi-senja/pesanan?t=TOKEN_MEJA`; tiket status: `/kopi-senja/status/ID_PESANAN`
- Login staf: `/admin/login`, papan barista: `/admin/pesanan`, kelola menu: `/admin/menu`, meja dan QR: `/admin/meja`

## Cara aplikasi memakai Supabase
Aplikasi **tidak** memakai API, Auth, atau kunci `anon` milik Supabase. Server terhubung langsung ke Postgres lewat
`DATABASE_URL`. Karena itu `db/schema.sql` mengaktifkan RLS di semua tabel tanpa policy dan mencabut hak peran
`anon`/`authenticated`, sehingga data tidak bisa dibaca atau ditulis lewat API publik Supabase. Periksa dengan `npm run test:rls`.

## Model keamanan
- Browser tidak pernah terhubung ke database; semua akses lewat kode server (`src/lib/*`).
- Harga selalu dihitung ulang di server. Semua query memakai parameter, tidak ada penggabungan string.
- Fungsi staf (`listOrders`, `updateOrderStatus`, `markOrderPaid`, kelola menu/meja) menerima `cafeId` dari sesi login, bukan input.
- Login: bcrypt, sesi JWT di cookie httpOnly 12 jam, akun terkunci 15 menit setelah 5 kali salah.
  `src/proxy.ts` jadi gerbang pertama, lalu setiap halaman/aksi admin memanggil `requireStaff()` (peran dan kafe dibaca dari database).
- Pemilik: kelola menu, kategori, meja, QR. Staf: papan barista dan menandai Habis/Tersedia.

## Menjalankan di PC kafe (jaringan lokal)
1. Isi `APP_BASE_URL=http://IP_PC:3000` (IP tetap). Cookie login otomatis non-Secure untuk alamat `http://`.
2. Klik dua kali `start-mejaqr.bat` (membangun lalu menjalankan di `0.0.0.0:3000`). Izinkan Node.js di Windows Firewall (jaringan privat).
3. Pelanggan harus tersambung ke Wi-Fi kafe. Pastikan router tidak mengaktifkan "AP/client isolation".

## Cadangan
`npm run backup` membuat berkas `.sql` di folder `backup/` memakai `pg_dump` (versi `pg_dump` harus sama atau lebih baru dari versi Postgres server).
Proyek Supabase gratis tidak menyertakan cadangan harian dan dijeda jika sepi seminggu; untuk kafe sungguhan pertimbangkan paket berbayar.

## Pengujian
- `npm run smoke`: logika pesanan, login, sesi, kelola menu dan meja (database DEV saja, jangan di produksi yang sudah berisi data)
- `npm run test:rls`: memastikan peran publik Supabase tidak bisa mengakses data (aman di produksi, hanya membaca)
- `npm run test:ui`: tampilan dan interaksi (tanpa database)
- `npm run test:qr`: membaca ulang QR dari piksel, dan aturan cookie

## Catatan Next.js 16
Project memakai `cacheComponents`: data yang diambil saat request harus dibungkus `<Suspense>` dan memanggil `await connection()`.
