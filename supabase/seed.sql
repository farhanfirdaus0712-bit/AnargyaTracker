-- Anargya Tracker — data contoh TERSAMARKAN (PB08)
-- Semua nama orang, angka, dan tautan di sini fiktif. Tidak ada nama asli anggota,
-- file CAD, maupun hasil uji asli Anargya. Domain *.example tidak bisa dibuka.
--
-- Semua akun contoh memakai kata sandi: Anargya-Demo-2026
-- (ganti sebelum aplikasi dibagikan ke luar tim).
--
-- Skenario uji utama: CR-001 Rev.1 "Perubahan dimensi sasis" masih DIAJUKAN.
-- Login sebagai kepala divisi/manajer selain pengusulnya, lalu setujui:
--   T-002 Finalisasi dimensi sasis keluar dari Done (review ulang),
--   T-004 Penataan modul baterai dan task terkait otomatis Blocked + label review ulang.

do $seed$
declare
  pw text := 'Anargya-Demo-2026';
  u record;
  v_uid uuid;
  d_sasis uuid; d_baterai uuid; d_power uuid; d_bodi uuid;
  raka uuid; sinta uuid; fajar uuid; yoga uuid; laras uuid; bima uuid; dewi uuid; galih uuid; nadia uuid;
  t1 uuid; t2 uuid; t3 uuid; t4 uuid; t5 uuid; t6 uuid; t7 uuid; t8 uuid;
  t9 uuid; t10 uuid; t11 uuid; t12 uuid; t13 uuid; t14 uuid; t15 uuid; t16 uuid;
  cr1 uuid; cr2 uuid; cr3a uuid; cr3b uuid;
  mulai date := current_date - 12;
begin
  if exists (select 1 from public.divisions) then
    raise notice 'Seed dilewati: data sudah ada.';
    return;
  end if;

  perform set_config('app.seed', '1', true);

  -- Divisi -----------------------------------------------------------------
  insert into public.divisions (nama, warna) values ('Sasis', '#3567D6') returning id into d_sasis;
  insert into public.divisions (nama, warna) values ('Baterai & Kelistrikan', '#C99400') returning id into d_baterai;
  insert into public.divisions (nama, warna) values ('Powertrain', '#7C4DEB') returning id into d_power;
  insert into public.divisions (nama, warna) values ('Bodi & Aerodinamika', '#0A9BB0') returning id into d_bodi;

  -- Pengguna (nama samaran) ------------------------------------------------
  for u in
    select * from (values
      ('raka.pratama@anargya.example',   'Raka Pratama',   'manajer'::public.peran,       null::uuid),
      ('sinta.maharani@anargya.example', 'Sinta Maharani', 'kepala_divisi'::public.peran, d_sasis),
      ('fajar.nugroho@anargya.example',  'Fajar Nugroho',  'kepala_divisi'::public.peran, d_baterai),
      ('yoga.prasetyo@anargya.example',  'Yoga Prasetyo',  'kepala_divisi'::public.peran, d_power),
      ('laras.anindya@anargya.example',  'Laras Anindya',  'kepala_divisi'::public.peran, d_bodi),
      ('bima.aditya@anargya.example',    'Bima Aditya',    'anggota'::public.peran,       d_sasis),
      ('dewi.lestari@anargya.example',   'Dewi Lestari',   'anggota'::public.peran,       d_baterai),
      ('galih.saputra@anargya.example',  'Galih Saputra',  'anggota'::public.peran,       d_power),
      ('nadia.putri@anargya.example',    'Nadia Putri',    'anggota'::public.peran,       d_bodi)
    ) as x (email, nama, peran, divisi)
  loop
    v_uid := gen_random_uuid();
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change_token_new, email_change,
      email_change_token_current, reauthentication_token, phone_change, phone_change_token
    ) values (
      '00000000-0000-0000-0000-000000000000', v_uid, 'authenticated', 'authenticated', u.email,
      extensions.crypt(pw, extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}'::jsonb, jsonb_build_object('nama', u.nama),
      now(), now(), '', '', '', '', '', '', '', ''
    );
    insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_uid, v_uid::text,
            jsonb_build_object('sub', v_uid::text, 'email', u.email, 'email_verified', true),
            'email', now(), now(), now());
    -- Profil dibuat trigger handle_new_user; lengkapi peran dan divisi.
    update public.profiles set peran = u.peran, divisi_id = u.divisi where id = v_uid;
  end loop;

  select id into raka  from public.profiles where email = 'raka.pratama@anargya.example';
  select id into sinta from public.profiles where email = 'sinta.maharani@anargya.example';
  select id into fajar from public.profiles where email = 'fajar.nugroho@anargya.example';
  select id into yoga  from public.profiles where email = 'yoga.prasetyo@anargya.example';
  select id into laras from public.profiles where email = 'laras.anindya@anargya.example';
  select id into bima  from public.profiles where email = 'bima.aditya@anargya.example';
  select id into dewi  from public.profiles where email = 'dewi.lestari@anargya.example';
  select id into galih from public.profiles where email = 'galih.saputra@anargya.example';
  select id into nadia from public.profiles where email = 'nadia.putri@anargya.example';

  -- Task -------------------------------------------------------------------
  -- Jaringan ini juga dipakai unit test CPM (src/lib/cpm.test.ts): durasi proyek 27 hari,
  -- jalur kritis T-001→T-002→T-004→T-006→T-012→T-016 dan T-001→T-002→T-009→T-010→T-015→T-016.
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, tanggal_mulai, reviewer_id, created_by)
  values ('Konsep layout sasis', 'Tata letak awal rangka tubular (data contoh).', d_sasis, bima, 'desain', 'done', 4, mulai, sinta, sinta)
  returning id into t1;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Finalisasi dimensi sasis', 'Wheelbase, track width, dan titik mounting utama (angka samaran).', d_sasis, bima, 'desain', 'done', 5, sinta, sinta)
  returning id into t2;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Simulasi kekakuan torsional sasis', 'FEA kekakuan torsional dengan beban contoh.', d_sasis, sinta, 'simulasi', 'in_progress', 4, bima, sinta)
  returning id into t3;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Penataan modul baterai di sasis', 'Susunan modul dan jalur kabel di bawah lantai sasis.', d_baterai, dewi, 'desain', 'in_progress', 6, fajar, fajar)
  returning id into t4;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Desain bracket dudukan baterai', 'Bracket yang menahan pack ke rangka.', d_baterai, dewi, 'desain', 'todo', 3, fajar, fajar)
  returning id into t5;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Simulasi termal pack baterai', 'Sebaran suhu modul pada skenario balap contoh.', d_baterai, fajar, 'simulasi', 'todo', 4, dewi, fajar)
  returning id into t6;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, tanggal_mulai, reviewer_id, created_by)
  values ('Pemilihan motor dan rasio gigi', 'Perbandingan tiga opsi motor (spesifikasi samaran).', d_power, galih, 'simulasi', 'done', 3, mulai, yoga, yoga)
  returning id into t7;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Desain mounting motor', 'Dudukan motor ke rangka belakang.', d_power, galih, 'desain', 'in_progress', 4, yoga, yoga)
  returning id into t8;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Desain panel bodi depan', 'Permukaan panel depan mengikuti dimensi sasis.', d_bodi, nadia, 'desain', 'in_progress', 5, laras, laras)
  returning id into t9;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Simulasi CFD bodi', 'Koefisien drag dengan geometri contoh.', d_bodi, laras, 'simulasi', 'todo', 4, nadia, laras)
  returning id into t10;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Fabrikasi rangka sasis', 'Pemotongan, pengelasan, dan pengecekan dimensi rangka.', d_sasis, bima, 'manufaktur', 'todo', 7, sinta, sinta)
  returning id into t11;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Perakitan pack baterai', 'Perakitan modul, BMS, dan casing.', d_baterai, dewi, 'manufaktur', 'todo', 5, fajar, fajar)
  returning id into t12;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Instalasi powertrain ke sasis', 'Pemasangan motor, controller, dan transmisi.', d_power, galih, 'manufaktur', 'todo', 3, yoga, yoga)
  returning id into t13;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Wiring harness utama', 'Harness tegangan rendah dari panel ke controller.', d_baterai, fajar, 'manufaktur', 'todo', 4, dewi, fajar)
  returning id into t14;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Laminasi panel bodi', 'Laminasi panel komposit dari cetakan.', d_bodi, nadia, 'manufaktur', 'todo', 6, laras, laras)
  returning id into t15;
  insert into public.tasks (judul, deskripsi, divisi_id, pic_id, jenis, status, estimasi_durasi_hari, reviewer_id, created_by)
  values ('Integrasi dan uji jalan awal', 'Integrasi semua subsistem lalu uji jalan pelan.', d_sasis, sinta, 'umum', 'todo', 3, raka, raka)
  returning id into t16;

  -- Hambatan manual (bukan karena prasyarat)
  update public.tasks
     set status = 'blocked', blocked_manual = true,
         alasan_hambatan = 'Menunggu konektor dari vendor (contoh); estimasi datang minggu depan.',
         kontak_hambatan_id = fajar, blocked_since = now() - interval '2 days'
   where id = t14;

  -- Checklist DoD untuk task Done: lengkap dan terverifikasi
  update public.task_dod d
     set tercentang = true,
         tautan_bukti = 'https://drive.anargya.example/contoh/' || lower(replace(t.judul, ' ', '-')) || '/' || d.urutan,
         reviewer_id = t.reviewer_id,
         reviewed_at = now() - interval '6 days'
    from public.tasks t
   where t.id = d.task_id and t.id in (t1, t2, t7);
  update public.tasks set reviewed_at = now() - interval '6 days' where id in (t1, t2, t7);

  -- Sebagian checklist T-004 sudah terisi
  update public.task_dod
     set tercentang = true, tautan_bukti = 'https://drive.anargya.example/contoh/penataan-baterai/layout-v2'
   where task_id = t4 and urutan = 1;

  -- Dependensi (trigger menghitung blokir otomatis) -----------------------
  insert into public.task_dependencies (task_id, prasyarat_id, created_by) values
    (t2, t1, sinta),
    (t3, t2, sinta),
    (t4, t2, fajar),
    (t5, t4, fajar),
    (t6, t4, fajar),
    (t8, t2, yoga), (t8, t7, yoga),
    (t9, t2, laras),
    (t10, t9, laras),
    (t11, t3, sinta),
    (t12, t5, fajar), (t12, t6, fajar),
    (t13, t8, yoga), (t13, t11, yoga),
    (t15, t10, laras),
    (t16, t12, raka), (t16, t13, raka), (t16, t15, raka);

  -- Riwayat progres (asinkron) --------------------------------------------
  insert into public.task_updates (task_id, user_id, catatan_singkat, status_lama, status_baru, created_at) values
    (t1, bima, 'Task dibuat', null, 'todo', now() - interval '12 days'),
    (t1, bima, 'Mulai sketsa layout', 'todo', 'in_progress', now() - interval '12 days'),
    (t1, bima, 'Layout disetujui reviewer', 'in_progress', 'done', now() - interval '8 days'),
    (t2, bima, 'Task dibuat', null, 'todo', now() - interval '12 days'),
    (t2, bima, 'Mulai finalisasi dimensi', 'todo', 'in_progress', now() - interval '8 days'),
    (t2, bima, 'Dimensi final versi contoh dibagikan', 'in_progress', 'done', now() - interval '6 days'),
    (t7, galih, 'Perbandingan opsi motor selesai', 'in_progress', 'done', now() - interval '7 days'),
    (t3, sinta, 'Setup model FEA', 'todo', 'in_progress', now() - interval '4 days'),
    (t4, dewi, 'Mulai susun modul', 'todo', 'in_progress', now() - interval '3 days'),
    (t4, dewi, 'Layout v2 diunggah, menunggu cek kabel', 'in_progress', 'in_progress', now() - interval '1 day'),
    (t8, galih, 'Mulai desain dudukan', 'todo', 'in_progress', now() - interval '2 days'),
    (t9, nadia, 'Mulai permukaan panel', 'todo', 'in_progress', now() - interval '5 days'),
    (t14, fajar, 'Konektor belum datang', 'todo', 'blocked', now() - interval '2 days');

  -- Cap waktu supaya dashboard menunjukkan task basi (T01)
  update public.tasks set updated_at = now() - interval '6 days', updated_by = bima where id in (t1, t2);
  update public.tasks set updated_at = now() - interval '7 days', updated_by = galih where id = t7;
  update public.tasks set updated_at = now() - interval '4 days', updated_by = sinta where id = t3;
  update public.tasks set updated_at = now() - interval '1 day', updated_by = dewi where id = t4;
  update public.tasks set updated_at = now() - interval '2 days', updated_by = galih where id = t8;
  update public.tasks set updated_at = now() - interval '5 days', updated_by = nadia where id = t9;
  update public.tasks set updated_at = now() - interval '2 days', updated_by = fajar where id = t14;
  update public.tasks set updated_at = now() - interval '9 days', created_at = now() - interval '12 days'
   where id in (t5, t6, t10, t11, t12, t13, t15, t16);
  update public.tasks set blocked_since = now() - interval '3 days' where status = 'blocked' and not blocked_manual;
  update public.tasks set blocked_since = now() - interval '5 days' where id in (t10, t15);

  -- Change request ---------------------------------------------------------
  -- CR-001 Rev.1: skenario uji dimensi sasis (masih diajukan)
  insert into public.change_requests (nomor, revisi, judul, pengusul_id, alasan, dampak, created_at)
  values (1, 1, 'Perubahan dimensi sasis: wheelbase +40 mm (contoh)', sinta,
          'Hasil konsep ergonomi pengemudi (data contoh) membutuhkan ruang kaki lebih panjang.',
          'Titik mounting berubah. Penataan modul baterai, mounting motor, dan panel bodi depan harus menyesuaikan; simulasi torsional perlu diulang.',
          now() - interval '1 day')
  returning id into cr1;
  insert into public.cr_divisions (cr_id, divisi_id) values (cr1, d_sasis), (cr1, d_baterai), (cr1, d_power), (cr1, d_bodi);
  insert into public.cr_tasks (cr_id, task_id) values (cr1, t2), (cr1, t4), (cr1, t8), (cr1, t9);
  insert into public.cr_reads (cr_id, user_id, read_at) values
    (cr1, sinta, now() - interval '1 day'),
    (cr1, bima, now() - interval '20 hours'),
    (cr1, fajar, now() - interval '18 hours');

  -- CR-002 Rev.1: sudah disetujui, bracket baterai jadi review ulang
  insert into public.change_requests (nomor, revisi, judul, pengusul_id, alasan, dampak, status,
                                      pemberi_keputusan_id, diputuskan_at, catatan_keputusan, created_at)
  values (2, 1, 'Ganti material bracket baterai ke aluminium 6061 (contoh)', fajar,
          'Massa bracket versi awal melebihi target bobot contoh.',
          'Desain bracket dudukan baterai perlu ditinjau ulang; tidak memengaruhi divisi lain.',
          'disetujui', raka, now() - interval '3 days', 'Disetujui. Pastikan faktor keamanan tetap di atas target contoh.',
          now() - interval '4 days')
  returning id into cr2;
  insert into public.cr_divisions (cr_id, divisi_id) values (cr2, d_baterai);
  insert into public.cr_tasks (cr_id, task_id) values (cr2, t5);
  insert into public.cr_reads (cr_id, user_id, read_at)
  select cr2, id, now() - interval '3 days' from public.profiles where id in (fajar, dewi, raka, sinta);
  update public.tasks set perlu_review_ulang = true, review_cr_id = cr2 where id = t5;
  insert into public.task_updates (task_id, user_id, catatan_singkat, status_lama, status_baru, otomatis, created_at)
  values (t5, raka, 'Review ulang: CR-002 Rev.1 disetujui, checklist direset', 'blocked', 'blocked', true, now() - interval '3 days');

  -- CR-003: Rev.1 ditolak, Rev.2 diajukan (menunjukkan revisi mana yang berlaku)
  insert into public.change_requests (nomor, revisi, judul, pengusul_id, alasan, dampak, status,
                                      pemberi_keputusan_id, diputuskan_at, catatan_keputusan, created_at)
  values (3, 1, 'Ubah sudut kemiringan kaca depan (contoh)', nadia,
          'Mengurangi pantulan cahaya ke pengemudi.',
          'Panel bodi depan dan simulasi CFD perlu diulang.',
          'ditolak', laras, now() - interval '5 days',
          'Ditolak: belum ada perbandingan dampak ke drag. Lampirkan estimasi CFD kasar di revisi berikutnya.',
          now() - interval '6 days')
  returning id into cr3a;
  insert into public.cr_divisions (cr_id, divisi_id) values (cr3a, d_bodi);
  insert into public.cr_tasks (cr_id, task_id) values (cr3a, t9), (cr3a, t10);
  insert into public.cr_reads (cr_id, user_id, read_at)
  select cr3a, id, now() - interval '5 days' from public.profiles where id in (nadia, laras);

  insert into public.change_requests (nomor, revisi, revisi_dari, judul, pengusul_id, alasan, dampak, created_at)
  values (3, 2, cr3a, 'Ubah sudut kemiringan kaca depan + estimasi drag (contoh)', nadia,
          'Mengurangi pantulan cahaya ke pengemudi. Estimasi CFD kasar: kenaikan drag di bawah ambang contoh.',
          'Panel bodi depan dan simulasi CFD perlu diulang.',
          now() - interval '2 days')
  returning id into cr3b;
  insert into public.cr_divisions (cr_id, divisi_id) values (cr3b, d_bodi);
  insert into public.cr_tasks (cr_id, task_id) values (cr3b, t9), (cr3b, t10);
  insert into public.cr_reads (cr_id, user_id, read_at) values (cr3b, nadia, now() - interval '2 days');

  perform set_config('app.seed', '', true);
end
$seed$;
