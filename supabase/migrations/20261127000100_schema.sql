-- Anargya Tracker — skema inti
-- Tabel, tipe, dan indeks. Aturan bisnis ada di 20261127000200_logic.sql,
-- hak akses (GRANT + RLS) di 20261127000300_security.sql.

create type public.peran as enum ('anggota', 'kepala_divisi', 'manajer');
create type public.jenis_task as enum ('desain', 'simulasi', 'manufaktur', 'umum');
create type public.status_task as enum ('todo', 'in_progress', 'blocked', 'done');
create type public.status_cr as enum ('diajukan', 'disetujui', 'ditolak');

create table public.divisions (
  id uuid primary key default gen_random_uuid(),
  nama text not null unique check (length(trim(nama)) > 0),
  warna text not null default '#55657A' check (warna ~ '^#[0-9A-Fa-f]{6}$'),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nama text not null check (length(trim(nama)) > 0),
  email text,
  divisi_id uuid references public.divisions (id) on delete set null,
  peran public.peran not null default 'anggota',
  created_at timestamptz not null default now()
);

create table public.change_requests (
  id uuid primary key default gen_random_uuid(),
  nomor int not null,
  revisi int not null default 1 check (revisi >= 1),
  nomor_revisi text generated always as ('CR-' || lpad(nomor::text, 3, '0') || ' Rev.' || revisi::text) stored,
  revisi_dari uuid references public.change_requests (id) on delete set null,
  judul text not null check (length(trim(judul)) > 0),
  pengusul_id uuid references public.profiles (id) on delete set null,
  alasan text not null check (length(trim(alasan)) > 0),
  dampak text not null check (length(trim(dampak)) > 0),
  status public.status_cr not null default 'diajukan',
  pemberi_keputusan_id uuid references public.profiles (id) on delete set null,
  diputuskan_at timestamptz,
  catatan_keputusan text,
  created_at timestamptz not null default now(),
  unique (nomor, revisi)
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  nomor int generated always as identity unique,
  judul text not null check (length(trim(judul)) > 0),
  deskripsi text,
  divisi_id uuid not null references public.divisions (id),
  pic_id uuid references public.profiles (id) on delete set null,
  jenis public.jenis_task not null default 'umum',
  status public.status_task not null default 'todo',
  -- true = diblokir manual oleh pengguna; false = diblokir otomatis oleh prasyarat
  blocked_manual boolean not null default false,
  alasan_hambatan text,
  kontak_hambatan_id uuid references public.profiles (id) on delete set null,
  blocked_since timestamptz,
  estimasi_durasi_hari numeric(5, 1) check (estimasi_durasi_hari > 0),
  tanggal_mulai date,
  perlu_review_ulang boolean not null default false,
  review_cr_id uuid references public.change_requests (id) on delete set null,
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  constraint reviewer_bukan_pic check (reviewer_id is null or pic_id is null or reviewer_id <> pic_id)
);
create index tasks_divisi_idx on public.tasks (divisi_id);
create index tasks_status_idx on public.tasks (status);

create table public.task_dependencies (
  task_id uuid not null references public.tasks (id) on delete cascade,
  prasyarat_id uuid not null references public.tasks (id) on delete cascade,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id) on delete set null default auth.uid(),
  primary key (task_id, prasyarat_id),
  constraint bukan_diri_sendiri check (task_id <> prasyarat_id)
);
create index task_dependencies_prasyarat_idx on public.task_dependencies (prasyarat_id);

create table public.task_updates (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  catatan_singkat text,
  status_lama public.status_task,
  status_baru public.status_task,
  otomatis boolean not null default false,
  created_at timestamptz not null default now()
);
create index task_updates_task_idx on public.task_updates (task_id, created_at desc);

create table public.cr_divisions (
  cr_id uuid not null references public.change_requests (id) on delete cascade,
  divisi_id uuid not null references public.divisions (id) on delete cascade,
  primary key (cr_id, divisi_id)
);

create table public.cr_tasks (
  cr_id uuid not null references public.change_requests (id) on delete cascade,
  task_id uuid not null references public.tasks (id) on delete cascade,
  primary key (cr_id, task_id)
);
create index cr_tasks_task_idx on public.cr_tasks (task_id);

create table public.cr_reads (
  cr_id uuid not null references public.change_requests (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade default auth.uid(),
  read_at timestamptz not null default now(),
  primary key (cr_id, user_id)
);

create table public.dod_templates (
  id uuid primary key default gen_random_uuid(),
  jenis public.jenis_task not null,
  urutan int not null default 0,
  item text not null check (length(trim(item)) > 0)
);
create index dod_templates_jenis_idx on public.dod_templates (jenis, urutan);

create table public.task_dod (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks (id) on delete cascade,
  urutan int not null default 0,
  item text not null,
  tercentang boolean not null default false,
  tautan_bukti text check (tautan_bukti is null or tautan_bukti ~* '^https?://\S+$'),
  reviewer_id uuid references public.profiles (id) on delete set null,
  reviewed_at timestamptz,
  updated_at timestamptz not null default now()
);
create index task_dod_task_idx on public.task_dod (task_id, urutan);

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles (id) on delete set null default auth.uid(),
  halaman text not null,
  deskripsi text not null check (length(trim(deskripsi)) > 0),
  created_at timestamptz not null default now()
);
