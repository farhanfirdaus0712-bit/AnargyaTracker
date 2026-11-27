# Anargya Tracker

Alat koordinasi pekerjaan lintas divisi untuk mitra **Anargya ITS EV Team**. Versi ini menggantikan prototipe
Sprint 1 (localStorage, tersimpan di `legacy/`) dengan back-end, login, dan data bersama secara realtime.

- **Stack:** Next.js 16 (App Router) + TypeScript + Tailwind CSS 4, Supabase (Postgres, Auth, Realtime, RLS), deploy ke Vercel.
- **Data:** semua data di repo ini adalah **data contoh tersamarkan** (nama, angka, dan tautan fiktif). Jangan memasukkan file CAD atau hasil uji asli.

## Fitur per Product Backlog

| PB | Fitur | Lokasi |
|---|---|---|
| PB01, PB10 | Login email + kata sandi, peran anggota/kepala divisi/manajer, halaman admin | `/login`, `/admin`, `src/proxy.ts` |
| PB02 | Board 4 kolom, filter divisi/PIC, cari judul, drag & drop atau form 3 isian, riwayat progres | `/board`, `/tasks/[id]` |
| PB03 | Prasyarat task, Blocked/terbuka otomatis, tolak siklus, halaman task tertahan | `/tasks/[id]`, `/dependensi` |
| PB04 | CR bernomor otomatis (`CR-001 Rev.1`), "Sudah dibaca" terpisah dari "Setujui", badge belum dibaca | `/change-requests` |
| PB05 | Checklist DoD per jenis, tautan bukti wajib, verifikasi reviewer, review ulang setelah CR disetujui | `/tasks/[id]#dod`, `/admin` |
| PB06 | Progres per divisi, task Blocked + lama tertahan, CR pending, review ulang, task basi (> N hari) | `/dashboard` |
| PB07 | CPM (ES/EF/LS/LF/slack), jalur kritis, Gantt; peringatan bila estimasi belum lengkap | `/critical-path`, `src/lib/cpm.ts` |
| PB08 | Seed data samaran + skenario dimensi sasis, banner di semua halaman | `supabase/seed.sql` |
| PB09 | Semua data di Supabase, perubahan tampil realtime di browser lain | `src/components/DataProvider.tsx` |
| PB11 | Tombol "Laporkan masalah" → tabel `feedback`, dibaca manajer di `/admin` | `src/components/AppShell.tsx` |

Aturan penting dijaga **di database**, bukan hanya di UI, supaya tidak bisa dilewati dengan memanggil API langsung:

- `supabase/migrations/…_schema.sql`: tabel dan tipe.
- `supabase/migrations/…_logic.sql`: trigger dan RPC untuk blokir otomatis, tolak siklus, validasi Done, review ulang, dan keputusan CR yang dicek peran.
- `supabase/migrations/…_security.sql`: GRANT per kolom dan Row Level Security. Pengunjung yang belum login tidak bisa membaca tabel apa pun.

## Setup Supabase

1. Buat project di [supabase.com](https://supabase.com) (paket Free cukup). Saat membuat project:
   - **Enable Data API**: nyala.
   - **Grant API access to new tables automatically**: mati. Izin sudah ditulis eksplisit di migration.
   - **Enable RLS on new tables automatically**: nyala.
2. Simpan **database password** di password manager. Password ini hanya dipakai CLI dan tidak dipakai aplikasi.
3. Di **Authentication → Sign In / Providers → Email**, matikan **Confirm email** bila pendaftaran tidak perlu konfirmasi email. SMTP bawaan paket Free hanya bisa mengirim beberapa email per jam.

### Menjalankan migration dan seed

```bash
npm install
npx supabase login                                   # buka browser untuk otorisasi CLI
npx supabase link --project-ref <project-ref>        # ref ada di URL project; diminta database password
npx supabase db push --include-seed                  # menjalankan supabase/migrations/* lalu supabase/seed.sql
```

Seed aman dijalankan ulang: bila tabel `divisions` sudah berisi data, seed dilewati.

### Variabel lingkungan

```bash
cp .env.example .env.local
```

Isi `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` dari **Project Settings → API** (anon/publishable key).
Jangan pernah menaruh `service_role` key atau database password di file env aplikasi.

## Menjalankan lokal

```bash
npm run dev       # http://localhost:3000
npm test          # unit test CPM (Vitest)
npm run test:db   # uji aturan database (migration + seed + RLS) di PGlite, tanpa Docker
npm run build     # build produksi
```

## Deploy ke Vercel

1. Push repo ke GitHub, lalu **Import Project** di Vercel. Folder ini sudah tertaut ke project Vercel `anargya-track` lewat `.vercel/`, jadi `npx vercel` juga bisa dipakai.
2. Tambahkan env `NEXT_PUBLIC_SUPABASE_URL` dan `NEXT_PUBLIC_SUPABASE_ANON_KEY` di **Settings → Environment Variables** untuk Production dan Preview.
3. Di Supabase **Authentication → URL Configuration**, isi **Site URL** dengan domain Vercel (mis. `https://anargya-track.vercel.app`) dan tambahkan domain itu ke **Redirect URLs**.

## Akun contoh

Semua akun memakai kata sandi **`Anargya-Demo-2026`**. Ganti kata sandi atau hapus akun-akun ini sebelum aplikasi dibagikan di luar tim.

| Peran | Nama (samaran) | Email | Divisi |
|---|---|---|---|
| Manajer | Raka Pratama | `raka.pratama@anargya.example` | — |
| Kepala divisi | Sinta Maharani | `sinta.maharani@anargya.example` | Sasis |
| Kepala divisi | Fajar Nugroho | `fajar.nugroho@anargya.example` | Baterai & Kelistrikan |
| Kepala divisi | Yoga Prasetyo | `yoga.prasetyo@anargya.example` | Powertrain |
| Kepala divisi | Laras Anindya | `laras.anindya@anargya.example` | Bodi & Aerodinamika |
| Anggota | Bima Aditya | `bima.aditya@anargya.example` | Sasis |
| Anggota | Dewi Lestari | `dewi.lestari@anargya.example` | Baterai & Kelistrikan |
| Anggota | Galih Saputra | `galih.saputra@anargya.example` | Powertrain |
| Anggota | Nadia Putri | `nadia.putri@anargya.example` | Bodi & Aerodinamika |

## Skenario uji

**Perubahan dimensi sasis (PB08, CR03).** `CR-001 Rev.1` sudah diajukan oleh Sinta (kepala Sasis).

1. Masuk sebagai **Dewi** (anggota). Badge CR belum dibaca muncul. Buka CR-001, klik **Tandai sudah dibaca**. Tombol Setujui tidak tersedia untuk anggota.
2. Masuk sebagai **Fajar** atau **Raka** di browser lain, lalu **Setujui** CR-001.
3. Hasil yang muncul di kedua browser tanpa refresh:
   - T-002 *Finalisasi dimensi sasis* keluar dari Done.
   - T-004 *Penataan modul baterai di sasis* menjadi Blocked dan berlabel **Review ulang: CR-001 Rev.1**.
   - Checklist DoD task terdampak direset.
   - Task yang menunggu task-task itu ikut Blocked.

**Alur utama (PB11).** Login → buka board → perbarui task → ajukan/setujui CR → lengkapi DoD (centang + tautan bukti, lalu reviewer klik *Verifikasi*) → pindahkan ke Done.

**Realtime (PB09).** Buka board di dua perangkat dengan akun berbeda. Selesaikan sebuah prasyarat di satu perangkat, dan task yang menunggunya terbuka otomatis di perangkat lain.

**Critical path (PB07).** Dengan data seed, durasi proyek 27 hari dan ada dua jalur kritis. Angka yang sama diuji di `src/lib/cpm.test.ts`.

## Struktur

```
src/app/login/                 halaman masuk/daftar
src/app/(app)/…                halaman yang butuh login (board, tasks, dependensi, change-requests, dashboard, critical-path, admin)
src/components/DataProvider    data bersama + langganan Supabase Realtime
src/lib/cpm.ts                 modul CPM murni (+ cpm.test.ts)
src/proxy.ts                   penyegar sesi + redirect ke /login (Next 16: pengganti middleware)
supabase/migrations/           skema, aturan bisnis, keamanan
supabase/seed.sql              data contoh tersamarkan
scripts/test-db.mjs            uji aturan database di PGlite
legacy/                        prototipe Sprint 1 (localStorage)
```

> Validasi teknis tetap dilakukan oleh mitra. Checklist DoD di aplikasi ini hanya memastikan bukti tersedia dan sudah diperiksa reviewer tim.
