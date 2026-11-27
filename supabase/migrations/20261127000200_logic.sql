-- Anargya Tracker — aturan bisnis di database
-- Semua aturan penerimaan (blokir otomatis, tolak siklus, validasi DoD, review ulang,
-- keputusan CR) dijaga di sini supaya tidak bisa dilewati dengan memanggil API langsung.
--
-- Flag sesi (set_config, berlaku per transaksi):
--   app.auto    = '1' saat perubahan dibuat sistem (blokir/buka otomatis, review ulang)
--   app.seed    = '1' saat menjalankan supabase/seed.sql (lewati validasi dan cap waktu)
--   app.catatan = catatan singkat dari pengguna untuk riwayat task_updates

-- ---------------------------------------------------------------------------
-- Helper
-- ---------------------------------------------------------------------------

create or replace function public.app_flag(p_name text)
returns boolean language sql stable as $$
  select coalesce(current_setting('app.' || p_name, true), '') = '1'
$$;

create or replace function public.my_role()
returns public.peran language sql stable security definer set search_path = public as $$
  select peran from public.profiles where id = auth.uid()
$$;

create or replace function public.my_divisi()
returns uuid language sql stable security definer set search_path = public as $$
  select divisi_id from public.profiles where id = auth.uid()
$$;

create or replace function public.is_manajer()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() = 'manajer', false)
$$;

-- PIC task, anggota divisi task, atau manajer.
create or replace function public.can_edit_task(p_divisi uuid, p_pic uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select auth.uid() is not null and (
    public.is_manajer()
    or p_pic = auth.uid()
    or p_divisi = public.my_divisi()
  )
$$;

create or replace function public.task_label(p_nomor int, p_judul text)
returns text language sql immutable as $$
  select 'T-' || lpad(p_nomor::text, 3, '0') || ' ' || p_judul
$$;

create or replace function public.log_task(
  p_task uuid, p_catatan text, p_lama public.status_task, p_baru public.status_task, p_otomatis boolean
) returns void language sql security definer set search_path = public as $$
  insert into public.task_updates (task_id, user_id, catatan_singkat, status_lama, status_baru, otomatis)
  values (p_task, auth.uid(), nullif(trim(p_catatan), ''), p_lama, p_baru, p_otomatis)
$$;

-- ---------------------------------------------------------------------------
-- Profil otomatis untuk pengguna baru
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, nama, email)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'nama'), ''), split_part(new.email, '@', 1)),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- DoD
-- ---------------------------------------------------------------------------

-- Daftar kekurangan DoD untuk nilai task tertentu (dipakai trigger sebelum baris tersimpan).
create or replace function public.dod_missing_core(
  p_task uuid, p_jenis public.jenis_task, p_reviewer uuid, p_reviewed_at timestamptz
) returns text[] language plpgsql stable security definer set search_path = public as $$
declare
  r record;
  hasil text[] := '{}';
  ada_item boolean := false;
begin
  for r in
    select item, tercentang, tautan_bukti from public.task_dod where task_id = p_task order by urutan, item
  loop
    ada_item := true;
    if not r.tercentang then
      hasil := hasil || format('"%s" belum dicentang', r.item);
    end if;
    if coalesce(trim(r.tautan_bukti), '') = '' then
      hasil := hasil || format('"%s" belum punya tautan bukti', r.item);
    end if;
  end loop;

  if not ada_item and p_jenis <> 'umum' then
    hasil := hasil || 'Checklist DoD kosong'::text;
  end if;

  if p_reviewer is null then
    hasil := hasil || 'Reviewer belum ditentukan'::text;
  elsif p_reviewed_at is null then
    hasil := hasil || 'Reviewer belum memverifikasi checklist'::text;
  end if;

  return hasil;
end $$;

create or replace function public.dod_missing(p_task uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select public.dod_missing_core(t.id, t.jenis, t.reviewer_id, t.reviewed_at)
  from public.tasks t where t.id = p_task
$$;

create or replace function public.apply_dod_template(p_task uuid, p_jenis public.jenis_task)
returns void language sql security definer set search_path = public as $$
  insert into public.task_dod (task_id, urutan, item)
  select p_task, urutan, item from public.dod_templates where jenis = p_jenis order by urutan
$$;

-- ---------------------------------------------------------------------------
-- Blokir otomatis berdasarkan prasyarat (PB03)
-- ---------------------------------------------------------------------------

create or replace function public.recompute_block(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tasks;
  v_open text;
  v_kontak uuid;
  v_prev text := coalesce(current_setting('app.auto', true), '');
begin
  select * into t from public.tasks where id = p_task for update;
  if not found or t.status = 'done' then
    return;
  end if;

  select string_agg(public.task_label(p.nomor, p.judul), ', ' order by p.nomor),
         (array_agg(p.pic_id order by p.nomor) filter (where p.pic_id is not null))[1]
    into v_open, v_kontak
    from public.task_dependencies d
    join public.tasks p on p.id = d.prasyarat_id
   where d.task_id = p_task and p.status <> 'done';

  perform set_config('app.auto', '1', true);

  if v_open is not null then
    if t.status <> 'blocked' then
      update public.tasks
         set status = 'blocked', blocked_manual = false,
             alasan_hambatan = 'Menunggu prasyarat: ' || v_open,
             kontak_hambatan_id = v_kontak
       where id = p_task;
      perform public.log_task(p_task, 'Otomatis Blocked — menunggu ' || v_open, t.status, 'blocked', true);
    elsif not t.blocked_manual then
      update public.tasks
         set alasan_hambatan = 'Menunggu prasyarat: ' || v_open, kontak_hambatan_id = v_kontak
       where id = p_task;
    end if;
  elsif t.status = 'blocked' and not t.blocked_manual then
    update public.tasks set status = 'todo' where id = p_task;
    perform public.log_task(p_task, 'Otomatis terbuka — semua prasyarat sudah Done', 'blocked', 'todo', true);
  end if;

  perform set_config('app.auto', v_prev, true);
end $$;

create or replace function public.recompute_dependents(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
begin
  for r in select task_id from public.task_dependencies where prasyarat_id = p_task loop
    perform public.recompute_block(r.task_id);
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Trigger tasks
-- ---------------------------------------------------------------------------

create or replace function public.tg_tasks_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_auto boolean := public.app_flag('auto');
  v_seed boolean := public.app_flag('seed');
  v_open text;
  v_missing text[];
begin
  if tg_op = 'INSERT' then
    if not v_seed then
      new.status := case when new.status in ('todo', 'in_progress') then new.status else 'todo' end;
      new.blocked_manual := false;
      new.perlu_review_ulang := false;
      new.review_cr_id := null;
      new.reviewed_at := null;
      new.created_by := auth.uid();
      new.created_at := now();
      new.updated_by := auth.uid();
      new.updated_at := now();
    end if;
    return new;
  end if;

  if v_seed then
    return new;
  end if;

  if not v_auto then
    new.updated_at := now();
    new.updated_by := auth.uid();
  end if;

  if new.jenis is distinct from old.jenis and old.status = 'done' then
    raise exception 'Jenis task yang sudah Done tidak bisa diubah.';
  end if;

  -- Ganti reviewer atau ganti jenis = verifikasi lama tidak berlaku.
  if new.reviewer_id is distinct from old.reviewer_id or new.jenis is distinct from old.jenis then
    new.reviewed_at := null;
  end if;

  if new.status is distinct from old.status then
    if new.status = 'blocked' then
      new.blocked_since := now();
      if not v_auto then
        new.blocked_manual := true;
        if coalesce(trim(new.alasan_hambatan), '') = '' then
          raise exception 'Alasan hambatan wajib diisi saat memindahkan task ke Blocked.';
        end if;
      end if;
    else
      if not v_auto then
        select string_agg(public.task_label(p.nomor, p.judul), ', ' order by p.nomor) into v_open
          from public.task_dependencies d
          join public.tasks p on p.id = d.prasyarat_id
         where d.task_id = new.id and p.status <> 'done';
        if v_open is not null then
          raise exception 'Task masih menunggu prasyarat: %. Status akan terbuka otomatis setelah prasyarat Done.', v_open;
        end if;
      end if;
      new.blocked_manual := false;
      new.alasan_hambatan := null;
      new.kontak_hambatan_id := null;
      new.blocked_since := null;
    end if;

    if old.status = 'done' then
      new.reviewed_at := null;
    end if;

    if new.status = 'done' then
      v_missing := public.dod_missing_core(new.id, new.jenis, new.reviewer_id, new.reviewed_at);
      if coalesce(array_length(v_missing, 1), 0) > 0 then
        raise exception 'Belum bisa Done. Yang kurang: %', array_to_string(v_missing, '; ')
          using hint = 'dod';
      end if;
      new.perlu_review_ulang := false;
      new.review_cr_id := null;
    end if;
  elsif new.status = 'blocked' and new.blocked_manual and coalesce(trim(new.alasan_hambatan), '') = '' then
    raise exception 'Alasan hambatan tidak boleh kosong selama task Blocked.';
  end if;

  return new;
end $$;

create trigger tasks_before
  before insert or update on public.tasks
  for each row execute function public.tg_tasks_before();

create or replace function public.tg_tasks_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    perform public.apply_dod_template(new.id, new.jenis);
    if not public.app_flag('seed') then
      perform public.log_task(new.id, coalesce(nullif(current_setting('app.catatan', true), ''), 'Task dibuat'), null, new.status, false);
    end if;
    return null;
  end if;

  if new.jenis is distinct from old.jenis then
    delete from public.task_dod where task_id = new.id;
    perform public.apply_dod_template(new.id, new.jenis);
  end if;

  if new.status is distinct from old.status then
    if not public.app_flag('auto') and not public.app_flag('seed') then
      perform public.log_task(new.id, current_setting('app.catatan', true), old.status, new.status, false);
    end if;
    if new.status = 'done' or old.status = 'done' then
      perform public.recompute_dependents(new.id);
    end if;
  end if;

  return null;
end $$;

create trigger tasks_after
  after insert or update on public.tasks
  for each row execute function public.tg_tasks_after();

-- ---------------------------------------------------------------------------
-- Trigger dependensi: tolak siklus, hitung ulang blokir
-- ---------------------------------------------------------------------------

create or replace function public.tg_dependencies_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_path uuid[];
  v_desc text;
begin
  -- Apakah task_id sudah (langsung/tidak langsung) menjadi prasyarat dari prasyarat_id?
  with recursive rantai (id, path) as (
    select new.prasyarat_id, array[new.prasyarat_id]
    union all
    select d.prasyarat_id, r.path || d.prasyarat_id
      from public.task_dependencies d
      join rantai r on d.task_id = r.id
     where not d.prasyarat_id = any (r.path)
  )
  select path into v_path from rantai where id = new.task_id limit 1;

  if v_path is not null then
    select string_agg(public.task_label(t.nomor, t.judul), ' → ' order by u.ord) into v_desc
      from unnest(array[new.task_id] || v_path) with ordinality as u (id, ord)
      join public.tasks t on t.id = u.id;
    raise exception 'Dependensi melingkar ditolak. Rantai tunggu: %', v_desc
      using hint = 'Setiap panah berarti "menunggu". Hapus salah satu dependensi di rantai ini terlebih dahulu.';
  end if;

  return new;
end $$;

create trigger dependencies_before
  before insert or update on public.task_dependencies
  for each row execute function public.tg_dependencies_before();

create or replace function public.tg_dependencies_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.recompute_block(new.task_id);
  end if;
  if tg_op in ('DELETE', 'UPDATE') then
    perform public.recompute_block(old.task_id);
  end if;
  return null;
end $$;

create trigger dependencies_after
  after insert or update or delete on public.task_dependencies
  for each row execute function public.tg_dependencies_after();

-- ---------------------------------------------------------------------------
-- Trigger checklist DoD
-- ---------------------------------------------------------------------------

create or replace function public.tg_task_dod_before()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_status public.status_task;
begin
  if public.app_flag('seed') or public.app_flag('auto') then
    return new;
  end if;

  select status into v_status from public.tasks where id = new.task_id;
  if v_status = 'done' then
    raise exception 'Checklist task yang sudah Done terkunci. Pindahkan task keluar dari Done untuk mengubahnya.';
  end if;

  if new.tercentang is distinct from old.tercentang or new.tautan_bukti is distinct from old.tautan_bukti then
    new.tautan_bukti := nullif(trim(new.tautan_bukti), '');
    new.reviewer_id := null;
    new.reviewed_at := null;
    new.updated_at := now();
  end if;
  return new;
end $$;

create trigger task_dod_before
  before update on public.task_dod
  for each row execute function public.tg_task_dod_before();

-- Perubahan item membatalkan verifikasi reviewer pada task.
create or replace function public.tg_task_dod_after()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if public.app_flag('seed') or public.app_flag('auto') then
    return null;
  end if;
  if new.tercentang is distinct from old.tercentang or new.tautan_bukti is distinct from old.tautan_bukti then
    update public.tasks set reviewed_at = null where id = new.task_id and reviewed_at is not null;
  end if;
  return null;
end $$;

create trigger task_dod_after
  after update on public.task_dod
  for each row execute function public.tg_task_dod_after();

-- ---------------------------------------------------------------------------
-- RPC: pembaruan progres task (PB02) — status + catatan + alasan hambatan
-- ---------------------------------------------------------------------------

create or replace function public.update_task_progress(
  p_task uuid,
  p_status public.status_task,
  p_catatan text default null,
  p_alasan text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tasks;
  v_ubah_alasan boolean;
begin
  select * into t from public.tasks where id = p_task;
  if not found then
    raise exception 'Task tidak ditemukan.';
  end if;
  if not public.can_edit_task(t.divisi_id, t.pic_id) then
    raise exception 'Anda tidak punya akses untuk mengubah task divisi lain.' using errcode = '42501';
  end if;

  perform set_config('app.catatan', coalesce(p_catatan, ''), true);

  if p_status = t.status then
    -- Alasan hanya bisa diganti untuk blokir manual; blokir otomatis alasannya dari prasyarat.
    v_ubah_alasan := p_status = 'blocked' and t.blocked_manual
                     and coalesce(trim(p_alasan), '') <> ''
                     and trim(p_alasan) is distinct from t.alasan_hambatan;
    if coalesce(trim(p_catatan), '') = '' and not v_ubah_alasan then
      raise exception 'Tidak ada perubahan. Pilih status lain atau tulis catatan progres.';
    end if;
    if v_ubah_alasan then
      update public.tasks set alasan_hambatan = trim(p_alasan) where id = p_task;
    end if;
    perform public.log_task(
      p_task,
      coalesce(nullif(trim(p_catatan), ''), 'Alasan hambatan diperbarui: ' || trim(p_alasan)),
      t.status, t.status, false);
  else
    update public.tasks
       set status = p_status,
           alasan_hambatan = case when p_status = 'blocked' then nullif(trim(p_alasan), '') else alasan_hambatan end,
           kontak_hambatan_id = case when p_status = 'blocked' then null else kontak_hambatan_id end
     where id = p_task;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- RPC: verifikasi reviewer (PB05)
-- ---------------------------------------------------------------------------

create or replace function public.review_task(p_task uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tasks;
  v_kurang text[];
begin
  select * into t from public.tasks where id = p_task for update;
  if not found then
    raise exception 'Task tidak ditemukan.';
  end if;
  if t.reviewer_id is null then
    raise exception 'Tentukan reviewer task ini terlebih dahulu.';
  end if;
  if auth.uid() is distinct from t.reviewer_id and not public.is_manajer() then
    raise exception 'Hanya reviewer yang ditunjuk (atau manajer) yang bisa memverifikasi checklist ini.' using errcode = '42501';
  end if;
  if t.status = 'done' then
    raise exception 'Task sudah Done.';
  end if;

  select array_agg(x) into v_kurang
    from unnest(public.dod_missing_core(t.id, t.jenis, t.reviewer_id, now())) as x;
  if coalesce(array_length(v_kurang, 1), 0) > 0 then
    raise exception 'Checklist belum lengkap: %', array_to_string(v_kurang, '; ') using hint = 'dod';
  end if;

  perform set_config('app.auto', '1', true);
  update public.task_dod set reviewer_id = auth.uid(), reviewed_at = now() where task_id = p_task;
  perform set_config('app.auto', '', true);
  update public.tasks set reviewed_at = now() where id = p_task;
  perform public.log_task(p_task, 'Checklist DoD diverifikasi reviewer', t.status, t.status, false);
end $$;

-- ---------------------------------------------------------------------------
-- RPC: tandai review ulang selesai tanpa melewati Done
-- ---------------------------------------------------------------------------

create or replace function public.clear_review(p_task uuid, p_catatan text)
returns void language plpgsql security definer set search_path = public as $$
declare
  t public.tasks;
begin
  select * into t from public.tasks where id = p_task;
  if not found then
    raise exception 'Task tidak ditemukan.';
  end if;
  if not public.can_edit_task(t.divisi_id, t.pic_id) then
    raise exception 'Anda tidak punya akses untuk mengubah task ini.' using errcode = '42501';
  end if;
  if not t.perlu_review_ulang then
    return;
  end if;
  if coalesce(trim(p_catatan), '') = '' then
    raise exception 'Tulis hasil peninjauan singkat (mis. "dimensi bracket sudah disesuaikan").';
  end if;
  update public.tasks set perlu_review_ulang = false, review_cr_id = null where id = p_task;
  perform public.log_task(p_task, 'Review ulang selesai: ' || trim(p_catatan), t.status, t.status, false);
end $$;

-- ---------------------------------------------------------------------------
-- RPC: change request (PB04)
-- ---------------------------------------------------------------------------

create or replace function public.create_cr(
  p_judul text,
  p_alasan text,
  p_dampak text,
  p_divisi uuid[],
  p_tasks uuid[] default '{}',
  p_revisi_dari uuid default null
) returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_nomor int;
  v_revisi int := 1;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Harus login.' using errcode = '42501';
  end if;
  if coalesce(trim(p_judul), '') = '' or coalesce(trim(p_alasan), '') = '' or coalesce(trim(p_dampak), '') = '' then
    raise exception 'Judul, alasan, dan dampak wajib diisi.';
  end if;
  if coalesce(array_length(p_divisi, 1), 0) = 0 and coalesce(array_length(p_tasks, 1), 0) = 0 then
    raise exception 'Pilih minimal satu divisi atau task terdampak.';
  end if;

  lock table public.change_requests in share row exclusive mode;

  if p_revisi_dari is not null then
    select nomor into v_nomor from public.change_requests where id = p_revisi_dari;
    if v_nomor is null then
      raise exception 'CR asal revisi tidak ditemukan.';
    end if;
    select max(revisi) + 1 into v_revisi from public.change_requests where nomor = v_nomor;
  else
    select coalesce(max(nomor), 0) + 1 into v_nomor from public.change_requests;
  end if;

  insert into public.change_requests (nomor, revisi, revisi_dari, judul, pengusul_id, alasan, dampak)
  values (v_nomor, v_revisi, p_revisi_dari, trim(p_judul), auth.uid(), trim(p_alasan), trim(p_dampak))
  returning id into v_id;

  insert into public.cr_tasks (cr_id, task_id)
  select v_id, t.id from public.tasks t where t.id = any (coalesce(p_tasks, '{}'))
  on conflict do nothing;

  -- Divisi terdampak = pilihan pengguna + divisi pemilik task terdampak.
  insert into public.cr_divisions (cr_id, divisi_id)
  select v_id, d.id from public.divisions d where d.id = any (coalesce(p_divisi, '{}'))
  union
  select v_id, t.divisi_id from public.tasks t where t.id = any (coalesce(p_tasks, '{}'))
  on conflict do nothing;

  insert into public.cr_reads (cr_id, user_id) values (v_id, auth.uid()) on conflict do nothing;
  return v_id;
end $$;

create or replace function public.decide_cr(
  p_cr uuid,
  p_keputusan public.status_cr,
  p_catatan text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  c public.change_requests;
  r record;
  v_prev_status public.status_task;
begin
  if coalesce(public.my_role()::text, '') not in ('kepala_divisi', 'manajer') then
    raise exception 'Hanya kepala divisi atau manajer yang bisa menyetujui atau menolak CR.' using errcode = '42501';
  end if;
  if p_keputusan not in ('disetujui', 'ditolak') then
    raise exception 'Keputusan harus disetujui atau ditolak.';
  end if;

  select * into c from public.change_requests where id = p_cr for update;
  if not found then
    raise exception 'CR tidak ditemukan.';
  end if;
  if c.status <> 'diajukan' then
    raise exception '% sudah diputuskan (%).', c.nomor_revisi, c.status;
  end if;
  if c.pengusul_id = auth.uid() then
    raise exception 'Pengusul tidak bisa memutuskan CR-nya sendiri. Minta kepala divisi lain atau manajer.' using errcode = '42501';
  end if;
  if p_keputusan = 'ditolak' and coalesce(trim(p_catatan), '') = '' then
    raise exception 'Tulis alasan penolakan supaya pengusul tahu apa yang perlu direvisi.';
  end if;

  update public.change_requests
     set status = p_keputusan,
         pemberi_keputusan_id = auth.uid(),
         diputuskan_at = now(),
         catatan_keputusan = nullif(trim(p_catatan), '')
   where id = p_cr;

  if p_keputusan = 'disetujui' then
    for r in
      select t.* from public.cr_tasks ct join public.tasks t on t.id = ct.task_id
       where ct.cr_id = p_cr order by t.nomor
    loop
      v_prev_status := r.status;
      perform set_config('app.auto', '1', true);
      update public.task_dod
         set tercentang = false, tautan_bukti = null, reviewer_id = null, reviewed_at = null, updated_at = now()
       where task_id = r.id;
      update public.tasks
         set perlu_review_ulang = true,
             review_cr_id = p_cr,
             reviewed_at = null,
             status = case when status = 'done' then 'in_progress'::public.status_task else status end
       where id = r.id;
      perform set_config('app.auto', '', true);

      perform public.log_task(
        r.id,
        format('Review ulang: %s disetujui%s', c.nomor_revisi,
               case when v_prev_status = 'done' then ' — keluar dari Done, checklist direset' else ', checklist direset' end),
        v_prev_status,
        case when v_prev_status = 'done' then 'in_progress'::public.status_task else v_prev_status end,
        true);

      -- Task yang dibuka kembali mungkin perlu diblokir lagi karena prasyaratnya.
      perform public.recompute_block(r.id);
    end loop;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- RPC: admin (PB01)
-- ---------------------------------------------------------------------------

create or replace function public.admin_set_profile(p_user uuid, p_peran public.peran, p_divisi uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_manajer() then
    raise exception 'Hanya manajer yang bisa mengatur peran pengguna.' using errcode = '42501';
  end if;
  if p_user = auth.uid() and p_peran <> 'manajer'
     and not exists (select 1 from public.profiles where peran = 'manajer' and id <> auth.uid()) then
    raise exception 'Tidak bisa menurunkan peran: Anda satu-satunya manajer.';
  end if;
  update public.profiles set peran = p_peran, divisi_id = p_divisi where id = p_user;
  if not found then
    raise exception 'Pengguna tidak ditemukan.';
  end if;
end $$;
