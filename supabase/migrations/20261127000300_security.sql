-- Anargya Tracker — hak akses
-- Project dibuat dengan "Grant API access to new tables automatically" = off,
-- jadi semua izin ditulis eksplisit. Pengunjung anonim (anon) tidak mendapat akses tabel.
-- Prinsip: semua yang login boleh membaca; perubahan dibatasi RLS + izin per kolom;
-- kolom sensitif (status CR, verifikasi reviewer, review ulang) hanya bisa diubah lewat RPC.

-- ---------------------------------------------------------------------------
-- Fungsi: cabut eksekusi default dari PUBLIC/anon, buka yang perlu untuk authenticated
-- ---------------------------------------------------------------------------

revoke execute on all functions in schema public from public, anon;

grant execute on function
  public.app_flag(text),
  public.my_role(),
  public.my_divisi(),
  public.is_manajer(),
  public.can_edit_task(uuid, uuid),
  public.task_label(int, text),
  public.dod_missing(uuid),
  public.update_task_progress(uuid, public.status_task, text, text),
  public.review_task(uuid),
  public.clear_review(uuid, text),
  public.create_cr(text, text, text, uuid[], uuid[], uuid),
  public.decide_cr(uuid, public.status_cr, text),
  public.admin_set_profile(uuid, public.peran, uuid)
to authenticated;

-- Fungsi internal: hanya dipanggil trigger/RPC lain.
revoke execute on function
  public.log_task(uuid, text, public.status_task, public.status_task, boolean),
  public.recompute_block(uuid),
  public.recompute_dependents(uuid),
  public.apply_dod_template(uuid, public.jenis_task),
  public.dod_missing_core(uuid, public.jenis_task, uuid, timestamptz)
from authenticated;

-- ---------------------------------------------------------------------------
-- Izin tabel
-- ---------------------------------------------------------------------------

grant usage on schema public to authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;

grant select on all tables in schema public to authenticated;
revoke select on public.feedback from authenticated;
grant select (id, user_id, halaman, deskripsi, created_at) on public.feedback to authenticated;

-- divisions: manajer saja yang menulis (dicek RLS)
grant insert (nama, warna), update (nama, warna), delete on public.divisions to authenticated;

-- profiles: pengguna hanya bisa mengganti namanya; peran/divisi lewat admin_set_profile()
grant update (nama) on public.profiles to authenticated;

-- tasks: status sebaiknya lewat update_task_progress(); kolom sistem tidak dibuka
grant insert (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, tanggal_mulai, reviewer_id)
  on public.tasks to authenticated;
grant update (judul, deskripsi, divisi_id, pic_id, jenis, status, alasan_hambatan,
              estimasi_durasi_hari, tanggal_mulai, reviewer_id)
  on public.tasks to authenticated;
grant delete on public.tasks to authenticated;

grant insert (task_id, prasyarat_id), delete on public.task_dependencies to authenticated;

-- task_dod: hanya centang dan tautan; verifikasi lewat review_task()
grant update (tercentang, tautan_bukti) on public.task_dod to authenticated;

-- CR: dibuat lewat create_cr(), diputuskan lewat decide_cr(). Tanpa izin UPDATE langsung.
grant insert (cr_id) on public.cr_reads to authenticated;

grant insert (jenis, urutan, item), update (jenis, urutan, item), delete on public.dod_templates to authenticated;

grant insert (halaman, deskripsi) on public.feedback to authenticated;

-- ---------------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------------

alter table public.divisions enable row level security;
alter table public.profiles enable row level security;
alter table public.tasks enable row level security;
alter table public.task_dependencies enable row level security;
alter table public.task_updates enable row level security;
alter table public.change_requests enable row level security;
alter table public.cr_divisions enable row level security;
alter table public.cr_tasks enable row level security;
alter table public.cr_reads enable row level security;
alter table public.dod_templates enable row level security;
alter table public.task_dod enable row level security;
alter table public.feedback enable row level security;

-- Baca: semua pengguna yang login.
create policy baca_login on public.divisions for select to authenticated using (true);
create policy baca_login on public.profiles for select to authenticated using (true);
create policy baca_login on public.tasks for select to authenticated using (true);
create policy baca_login on public.task_dependencies for select to authenticated using (true);
create policy baca_login on public.task_updates for select to authenticated using (true);
create policy baca_login on public.change_requests for select to authenticated using (true);
create policy baca_login on public.cr_divisions for select to authenticated using (true);
create policy baca_login on public.cr_tasks for select to authenticated using (true);
create policy baca_login on public.cr_reads for select to authenticated using (true);
create policy baca_login on public.dod_templates for select to authenticated using (true);
create policy baca_login on public.task_dod for select to authenticated using (true);

-- divisions
create policy manajer_tulis on public.divisions for insert to authenticated with check (public.is_manajer());
create policy manajer_ubah on public.divisions for update to authenticated using (public.is_manajer()) with check (public.is_manajer());
create policy manajer_hapus on public.divisions for delete to authenticated using (public.is_manajer());

-- profiles
create policy ubah_diri on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- tasks: PIC/anggota divisi/manajer
create policy divisi_buat on public.tasks for insert to authenticated
  with check (public.can_edit_task(divisi_id, pic_id));
create policy divisi_ubah on public.tasks for update to authenticated
  using (public.can_edit_task(divisi_id, pic_id))
  with check (public.can_edit_task(divisi_id, pic_id));
create policy pimpinan_hapus on public.tasks for delete to authenticated
  using (public.is_manajer() or (public.my_role() = 'kepala_divisi' and divisi_id = public.my_divisi()));

-- dependensi: yang boleh mengubah task yang menunggu
create policy divisi_tulis on public.task_dependencies for insert to authenticated
  with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_edit_task(t.divisi_id, t.pic_id)));
create policy divisi_hapus on public.task_dependencies for delete to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and public.can_edit_task(t.divisi_id, t.pic_id)));

-- task_dod
create policy divisi_ubah on public.task_dod for update to authenticated
  using (exists (select 1 from public.tasks t where t.id = task_id and public.can_edit_task(t.divisi_id, t.pic_id)))
  with check (exists (select 1 from public.tasks t where t.id = task_id and public.can_edit_task(t.divisi_id, t.pic_id)));

-- cr_reads: hanya mencatat diri sendiri
create policy tandai_diri on public.cr_reads for insert to authenticated with check (user_id = auth.uid());

-- dod_templates: manajer
create policy manajer_tulis on public.dod_templates for insert to authenticated with check (public.is_manajer());
create policy manajer_ubah on public.dod_templates for update to authenticated using (public.is_manajer()) with check (public.is_manajer());
create policy manajer_hapus on public.dod_templates for delete to authenticated using (public.is_manajer());

-- feedback: semua bisa mengirim; hanya manajer yang membaca
create policy kirim_diri on public.feedback for insert to authenticated with check (user_id = auth.uid());
create policy manajer_baca on public.feedback for select to authenticated using (public.is_manajer());

-- ---------------------------------------------------------------------------
-- Realtime (PB09)
-- ---------------------------------------------------------------------------

alter publication supabase_realtime add table
  public.divisions,
  public.profiles,
  public.tasks,
  public.task_dependencies,
  public.task_updates,
  public.task_dod,
  public.change_requests,
  public.cr_divisions,
  public.cr_tasks,
  public.cr_reads;

-- ---------------------------------------------------------------------------
-- Template DoD awal (bisa diedit manajer di /admin)
-- ---------------------------------------------------------------------------

insert into public.dod_templates (jenis, urutan, item) values
  ('desain', 1, 'File desain (contoh) diunggah ke folder bersama'),
  ('desain', 2, 'Gambar kerja memuat dimensi dan toleransi'),
  ('desain', 3, 'Dicek kesesuaian antarmuka dengan divisi terkait'),
  ('simulasi', 1, 'Parameter dan asumsi simulasi terdokumentasi'),
  ('simulasi', 2, 'Hasil simulasi dan grafik dilampirkan'),
  ('simulasi', 3, 'Batas aman / target dibandingkan dengan hasil'),
  ('manufaktur', 1, 'Dikerjakan sesuai gambar kerja revisi terbaru'),
  ('manufaktur', 2, 'Dimensi kritis diukur dan dicatat'),
  ('manufaktur', 3, 'Foto hasil pekerjaan diunggah');
