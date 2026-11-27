// Uji aturan database (migration + seed) di PGlite — Postgres WASM, tanpa Docker/Supabase.
// Skema auth/realtime Supabase diganti stub minimal. Jalankan: npm run test:db
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = process.argv[2] ?? process.cwd();
const db = new PGlite({ extensions: { pgcrypto } });

const stub = `
create schema auth; create schema extensions;
create extension pgcrypto schema extensions;
create role authenticated nologin; create role anon nologin; create role service_role nologin;
create table auth.users (instance_id uuid, id uuid primary key, aud text, role text, email text, encrypted_password text,
  email_confirmed_at timestamptz, raw_app_meta_data jsonb, raw_user_meta_data jsonb, created_at timestamptz, updated_at timestamptz,
  confirmation_token text, recovery_token text, email_change_token_new text, email_change text,
  email_change_token_current text, reauthentication_token text, phone_change text, phone_change_token text);
create table auth.identities (id uuid primary key, user_id uuid, provider_id text, identity_data jsonb, provider text,
  last_sign_in_at timestamptz, created_at timestamptz, updated_at timestamptz);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated;
create publication supabase_realtime;
`;
await db.exec(stub);

const migDir = join(root, "supabase", "migrations");
for (const f of readdirSync(migDir).sort()) {
  await db.exec(readFileSync(join(migDir, f), "utf8"));
  console.log("migration ok:", f);
}
await db.exec(readFileSync(join(root, "supabase", "seed.sql"), "utf8"));
console.log("seed ok");
await db.exec(readFileSync(join(root, "supabase", "seed.sql"), "utf8"));
console.log("seed ulang dilewati ok");

const uid = async (email) => (await db.query("select id from public.profiles where email = $1", [email])).rows[0].id;
const U = {
  raka: await uid("raka.pratama@anargya.example"),
  sinta: await uid("sinta.maharani@anargya.example"),
  fajar: await uid("fajar.nugroho@anargya.example"),
  dewi: await uid("dewi.lestari@anargya.example"),
  bima: await uid("bima.aditya@anargya.example"),
  nadia: await uid("nadia.putri@anargya.example"),
};

// Jalankan SQL sebagai pengguna login (role authenticated + RLS aktif).
async function as(user, sql, params = []) {
  await db.exec("begin");
  try {
    await db.query("select set_config('request.jwt.claim.sub', $1, true)", [user]);
    await db.exec("set local role authenticated");
    const r = await db.query(sql, params);
    await db.exec("commit");
    return { rows: r.rows, affected: r.affectedRows };
  } catch (e) {
    await db.exec("rollback");
    return { error: e.message };
  }
}
const T = async (nomor) => (await db.query("select * from public.tasks where nomor = $1", [nomor])).rows[0];
const status = async () =>
  Object.fromEntries((await db.query("select nomor, status, perlu_review_ulang from public.tasks order by nomor")).rows.map((r) => [r.nomor, r.status + (r.perlu_review_ulang ? "*" : "")]));

let fails = 0;
const check = (name, cond, extra = "") => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`);
  if (!cond) fails++;
};

const s0 = await status();
console.log("status awal:", JSON.stringify(s0));
check("seed: T5,T6,T10,T11,T12,T13,T15,T16 auto-blocked; T14 manual", [5, 6, 10, 11, 12, 13, 15, 16, 14].every((n) => s0[n].startsWith("blocked")));
check("seed: T5 review ulang dari CR-002", s0[5] === "blocked*");
check("seed: auth.users 9 akun", (await db.query("select count(*)::int n from auth.users")).rows[0].n === 9);
check(
  "seed: CR nomor_revisi",
  (await db.query("select string_agg(nomor_revisi, ',' order by nomor, revisi) s from change_requests")).rows[0].s ===
    "CR-001 Rev.1,CR-002 Rev.1,CR-003 Rev.1,CR-003 Rev.2",
);

// PB01: anggota tidak bisa memutuskan CR, termasuk lewat update langsung
const cr1 = (await db.query("select id from change_requests where nomor = 1")).rows[0].id;
let r = await as(U.dewi, "select public.decide_cr($1, 'disetujui', null)", [cr1]);
check("PB01: anggota ditolak decide_cr", !!r.error && r.error.includes("Hanya kepala divisi"), r.error);
r = await as(U.dewi, "update change_requests set status = 'disetujui' where id = $1", [cr1]);
check("PB01: anggota ditolak update langsung", !!r.error, r.error ?? `affected ${r.affected}`);
r = await as(U.sinta, "select public.decide_cr($1, 'disetujui', null)", [cr1]);
check("PB04: pengusul tidak bisa memutuskan sendiri", !!r.error && r.error.includes("Pengusul"), r.error);

// PB04: dibaca terpisah
r = await as(U.dewi, "insert into cr_reads (cr_id) values ($1)", [cr1]);
check("PB04: anggota bisa tandai dibaca", !r.error, r.error);
r = await as(U.dewi, "insert into cr_reads (cr_id, user_id) values ($1, $2)", [cr1, U.raka]);
check("PB04: tidak bisa tandai dibaca atas nama orang lain", !!r.error, r.error);
check("PB04: CR-001 masih diajukan setelah dibaca", (await db.query("select status from change_requests where id=$1", [cr1])).rows[0].status === "diajukan");

// PB03: siklus
const t1 = await T(1), t4 = await T(4), t16 = await T(16), t3 = await T(3), t11 = await T(11);
r = await as(U.sinta, "insert into task_dependencies (task_id, prasyarat_id) values ($1, $2)", [t1.id, t16.id]);
check("PB03: siklus ditolak", !!r.error && r.error.includes("melingkar"), r.error);

// PB02: anggota divisi lain tidak bisa ubah task
r = await as(U.dewi, "select public.update_task_progress($1, 'done', 'x', null)", [t3.id]);
check("PB02: anggota Baterai tidak bisa ubah task Sasis", !!r.error, r.error);
r = await as(U.dewi, "update tasks set judul = 'hack' where id = $1", [t3.id]);
check("PB02: update langsung ke divisi lain tidak mengenai baris", !r.error && r.affected === 0, r.error ?? `affected ${r.affected}`);
r = await as(U.dewi, "update tasks set perlu_review_ulang = false where id = $1", [t4.id]);
check("PB05: kolom review ulang tidak bisa diubah langsung", !!r.error, r.error);

// PB02: task baru + pindah status
r = await as(U.dewi, "insert into tasks (judul, divisi_id, pic_id, jenis) values ('Uji task baru', $1, $2, 'umum') returning id", [t4.divisi_id, U.dewi]);
check("PB02: anggota membuat task di divisinya", !r.error, r.error);
const newId = r.rows?.[0]?.id;
r = await as(U.dewi, "select public.update_task_progress($1, 'blocked', 'tunggu', null)", [newId]);
check("PB02: Blocked tanpa alasan ditolak", !!r.error && r.error.includes("Alasan"), r.error);
r = await as(U.dewi, "select public.update_task_progress($1, 'blocked', 'tunggu', 'Menunggu alat ukur')", [newId]);
check("PB02: Blocked dengan alasan", !r.error, r.error);
const upd = (await db.query("select count(*)::int n from task_updates where task_id = $1", [newId])).rows[0].n;
check("PB02: riwayat tercatat (buat + blocked)", upd === 2, `n=${upd}`);

// PB05: Done ditolak bila DoD kurang
r = await as(U.dewi, "select public.update_task_progress($1, 'done', 'selesai', null)", [t4.id]);
check("PB05: Done ditolak bila DoD kurang", !!r.error && r.error.includes("Yang kurang"), r.error);
// lengkapi DoD T4 lalu reviewer verifikasi
r = await as(U.dewi, "update task_dod set tercentang = true, tautan_bukti = 'https://drive.anargya.example/x/' || urutan where task_id = $1", [t4.id]);
check("PB05: PIC mengisi checklist", !r.error, r.error);
r = await as(U.dewi, "update task_dod set tautan_bukti = 'bukan-url' where task_id = $1 and urutan = 1", [t4.id]);
check("PB05: tautan bukan URL ditolak", !!r.error, r.error);
r = await as(U.dewi, "select public.review_task($1)", [t4.id]);
check("PB05: bukan reviewer tidak bisa verifikasi", !!r.error, r.error);
r = await as(U.fajar, "select public.review_task($1)", [t4.id]);
check("PB05: reviewer memverifikasi", !r.error, r.error);
r = await as(U.dewi, "select public.update_task_progress($1, 'done', 'selesai', null)", [t4.id]);
check("PB05: Done diterima setelah lengkap", !r.error, r.error);

// PB03: T4 Done → T5 dan T6 terbuka otomatis (T5 tetap review ulang)
let s = await status();
check("PB03: prasyarat Done membuka T5/T6", s[5] === "todo*" && s[6] === "todo", JSON.stringify({ 5: s[5], 6: s[6] }));
check("PB03: T12 masih blocked (menunggu T5/T6)", s[12] === "blocked");

// PB04/PB05: CR-001 disetujui manajer → T2 keluar Done, T4 keluar Done; penerus Blocked
r = await as(U.raka, "select public.decide_cr($1, 'disetujui', 'Ok')", [cr1]);
check("PB04: manajer menyetujui CR-001", !r.error, r.error);
s = await status();
console.log("status setelah CR-001:", JSON.stringify(s));
check("PB05: T2 keluar Done + review ulang", s[2] === "in_progress*");
check("PB08: T4 penataan baterai Blocked + review ulang", s[4] === "blocked*");
check("PB08: T3, T9 ikut Blocked (menunggu T2)", s[3] === "blocked" && s[9] === "blocked*");
check("PB08: T5, T6 kembali Blocked (menunggu T4)", s[5].startsWith("blocked") && s[6] === "blocked");
const dodT4 = (await db.query("select bool_or(tercentang) c, count(tautan_bukti)::int l from task_dod where task_id = $1", [t4.id])).rows[0];
check("PB05: checklist T4 direset", dodT4.c === false && dodT4.l === 0);
const t4b = await T(4);
check("PB05: review_cr_id menunjuk CR-001", t4b.review_cr_id === cr1);
r = await as(U.raka, "select public.decide_cr($1, 'ditolak', 'x')", [cr1]);
check("PB04: CR yang sudah diputuskan tidak bisa diputuskan ulang", !!r.error, r.error);

// Blocked manual tidak dibuka otomatis
r = await as(U.sinta, "select public.update_task_progress($1, 'blocked', null, 'Menunggu material')", [t11.id]);
check("Status sama (Blocked) tanpa catatan pada task auto-blocked ditolak", !!r.error, r.error);

// Admin
r = await as(U.dewi, "select public.admin_set_profile($1, 'manajer', null)", [U.dewi]);
check("PB01: anggota tidak bisa menaikkan peran sendiri", !!r.error, r.error);
r = await as(U.dewi, "update profiles set peran = 'manajer' where id = $1", [U.dewi]);
check("PB01: update peran langsung ditolak", !!r.error, r.error);
r = await as(U.raka, "select public.admin_set_profile($1, 'kepala_divisi', $2)", [U.dewi, t4.divisi_id]);
check("PB01: manajer mengatur peran", !r.error, r.error);

// PB11 feedback
r = await as(U.nadia, "insert into feedback (halaman, deskripsi) values ('/board', 'Tombol prasyarat kurang terlihat')");
check("PB11: feedback tersimpan", !r.error, r.error);
r = await as(U.nadia, "select * from feedback");
check("PB11: anggota tidak bisa membaca feedback", !r.error && r.rows.length === 0, r.error ?? `rows ${r.rows.length}`);
r = await as(U.raka, "select * from feedback");
check("PB11: manajer membaca feedback", !r.error && r.rows.length === 1, r.error);

// create_cr revisi
const cr3 = (await db.query("select id from change_requests where nomor = 3 and revisi = 2")).rows[0].id;
r = await as(U.nadia, "select public.create_cr('Rev 3', 'a', 'b', array[$2]::uuid[], '{}', $1) id", [cr3, t4.divisi_id]);
const nr = r.rows ? (await db.query("select nomor_revisi from change_requests where id = $1", [r.rows[0].id])).rows[0].nomor_revisi : null;
check("PB04: revisi baru bernomor CR-003 Rev.3", nr === "CR-003 Rev.3", r.error ?? nr);
r = await as(U.nadia, "select public.create_cr('Baru', 'a', 'b', array[$1]::uuid[], '{}', null) id", [t4.divisi_id]);
const nb = r.rows ? (await db.query("select nomor_revisi from change_requests where id = $1", [r.rows[0].id])).rows[0].nomor_revisi : null;
check("PB04: CR baru bernomor CR-004 Rev.1", nb === "CR-004 Rev.1", r.error ?? nb);

// anon tidak bisa baca apa pun
await db.exec("begin; set local role anon;");
let anonErr = null;
try { await db.query("select * from tasks"); } catch (e) { anonErr = e.message; }
await db.exec("rollback");
check("Anon tidak punya akses tabel", !!anonErr, anonErr);

console.log(fails ? `\n${fails} GAGAL` : "\nSEMUA LULUS");
process.exit(fails ? 1 : 0);
