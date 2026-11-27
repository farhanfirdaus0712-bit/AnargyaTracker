"use client";

import { useCallback, useEffect, useState } from "react";
import { useData } from "@/components/DataProvider";
import { PageHead, Person, useToast } from "@/components/ui";
import { JENIS_LABEL, PERAN_LABEL, pesanError, tanggal } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { DodTemplate, Feedback, JenisTask, Peran } from "@/lib/types";

export default function AdminPage() {
  const { me } = useData();
  if (me.peran !== "manajer")
    return (
      <>
        <PageHead crumb="Admin" title="Khusus manajer" />
        <div className="content">
          <p className="info-box">Halaman ini hanya untuk manajer. Hubungi manajer tim bila peran atau divisi Anda keliru.</p>
        </div>
      </>
    );
  return (
    <>
      <PageHead crumb="Admin" title="Pengaturan tim" />
      <div className="content">
        <Users />
        <div className="dash-grid">
          <Divisions />
          <Templates />
        </div>
        <FeedbackList />
      </div>
    </>
  );
}

function Users() {
  const { profiles, divisions, reload } = useData();
  const toast = useToast();

  async function simpan(id: string, peran: Peran, divisi: string | null) {
    const { error } = await supabaseBrowser().rpc("admin_set_profile", { p_user: id, p_peran: peran, p_divisi: divisi });
    if (error) return toast(pesanError(error), true);
    await reload("profiles");
    toast("Peran dan divisi diperbarui.");
  }

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Pengguna dan peran</h3>
        <span className="panel-sub">Pengguna baru mendaftar sendiri di halaman masuk, lalu diatur di sini.</span>
      </div>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Email</th>
              <th>Peran</th>
              <th>Divisi</th>
            </tr>
          </thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td>
                  <Person id={p.id} />
                </td>
                <td className="mono" style={{ fontSize: 12 }}>
                  {p.email}
                </td>
                <td>
                  <select
                    className="in"
                    aria-label={`Peran ${p.nama}`}
                    value={p.peran}
                    onChange={(e) => simpan(p.id, e.target.value as Peran, p.divisi_id)}
                  >
                    {(Object.keys(PERAN_LABEL) as Peran[]).map((r) => (
                      <option key={r} value={r}>
                        {PERAN_LABEL[r]}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <select
                    className="in"
                    aria-label={`Divisi ${p.nama}`}
                    value={p.divisi_id ?? ""}
                    onChange={(e) => simpan(p.id, p.peran, e.target.value || null)}
                  >
                    <option value="">Tanpa divisi</option>
                    {divisions.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.nama}
                      </option>
                    ))}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function Divisions() {
  const { divisions, tasks, reload } = useData();
  const toast = useToast();
  const [nama, setNama] = useState("");
  const [warna, setWarna] = useState("#3567D6");

  const sb = () => supabaseBrowser().from("divisions");

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!nama.trim()) return;
    const { error } = await sb().insert({ nama: nama.trim(), warna: warna.toUpperCase() });
    if (error) return toast(pesanError(error), true);
    setNama("");
    await reload("divisions");
    toast("Divisi ditambahkan.");
  }

  async function ubah(id: string, change: { nama?: string; warna?: string }) {
    const { error } = await sb().update(change).eq("id", id);
    if (error) return toast(pesanError(error), true);
    await reload("divisions");
  }

  async function hapus(id: string) {
    if (tasks.some((t) => t.divisi_id === id)) return toast("Divisi masih punya task. Pindahkan task-nya dulu.", true);
    const { error } = await sb().delete().eq("id", id);
    if (error) return toast(pesanError(error), true);
    await reload(["divisions", "profiles"]);
    toast("Divisi dihapus.");
  }

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Divisi</h3>
      </div>
      <ul className="list-plain">
        {divisions.map((d) => (
          <li key={d.id}>
            <input
              type="color"
              aria-label={`Warna ${d.nama}`}
              defaultValue={d.warna}
              onBlur={(e) => e.target.value.toUpperCase() !== d.warna.toUpperCase() && ubah(d.id, { warna: e.target.value.toUpperCase() })}
              style={{ width: 34, height: 30, border: 0, background: "none", padding: 0 }}
            />
            <input
              className="in"
              style={{ flex: "1 1 160px", width: "auto" }}
              aria-label="Nama divisi"
              defaultValue={d.nama}
              onBlur={(e) => e.target.value.trim() && e.target.value.trim() !== d.nama && ubah(d.id, { nama: e.target.value.trim() })}
            />
            <span className="panel-sub">{tasks.filter((t) => t.divisi_id === d.id).length} task</span>
            <button className="btn btn-sm btn-danger" onClick={() => hapus(d.id)}>
              Hapus
            </button>
          </li>
        ))}
      </ul>
      <form onSubmit={tambah} className="flex flex-wrap gap-2">
        <input type="color" aria-label="Warna divisi baru" value={warna} onChange={(e) => setWarna(e.target.value)} style={{ width: 40, height: 40, border: 0, background: "none" }} />
        <input className="in" style={{ flex: "1 1 160px", width: "auto" }} placeholder="Nama divisi baru" value={nama} onChange={(e) => setNama(e.target.value)} aria-label="Nama divisi baru" />
        <button className="btn" disabled={!nama.trim()}>
          Tambah
        </button>
      </form>
    </section>
  );
}

function Templates() {
  const toast = useToast();
  const [rows, setRows] = useState<DodTemplate[]>([]);
  const [jenis, setJenis] = useState<JenisTask>("desain");
  const [baru, setBaru] = useState("");

  const load = useCallback(async () => {
    const { data } = await supabaseBrowser().from("dod_templates").select("*").order("jenis").order("urutan");
    setRows((data as DodTemplate[]) ?? []);
  }, []);
  useEffect(() => {
    // Ambil data dari Supabase (sistem eksternal); setState terjadi setelah request selesai.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const list = rows.filter((r) => r.jenis === jenis);

  async function run(p: PromiseLike<{ error: unknown }>, ok?: string) {
    const { error } = await p;
    if (error) return toast(pesanError(error), true);
    await load();
    if (ok) toast(ok);
  }

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Template checklist DoD</h3>
        <span className="panel-sub">Berlaku untuk task baru atau saat jenis task diganti.</span>
      </div>
      <div className="toolbar" role="group" aria-label="Jenis task">
        {(Object.keys(JENIS_LABEL) as JenisTask[]).map((j) => (
          <button key={j} className={`btn btn-sm${jenis === j ? " btn-primary" : ""}`} aria-pressed={jenis === j} onClick={() => setJenis(j)}>
            {JENIS_LABEL[j]} ({rows.filter((r) => r.jenis === j).length})
          </button>
        ))}
      </div>
      {list.length === 0 && <p className="empty-line">Belum ada item. Task jenis ini cukup diverifikasi reviewer.</p>}
      <ol className="list-plain">
        {list.map((r) => (
          <li key={r.id}>
            <input
              className="in"
              style={{ flex: "1 1 200px", width: "auto" }}
              aria-label="Item checklist"
              defaultValue={r.item}
              onBlur={(e) =>
                e.target.value.trim() &&
                e.target.value.trim() !== r.item &&
                run(supabaseBrowser().from("dod_templates").update({ item: e.target.value.trim() }).eq("id", r.id), "Item disimpan.")
              }
            />
            <button className="btn btn-sm btn-danger" onClick={() => run(supabaseBrowser().from("dod_templates").delete().eq("id", r.id))}>
              Hapus
            </button>
          </li>
        ))}
      </ol>
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!baru.trim()) return;
          run(
            supabaseBrowser()
              .from("dod_templates")
              .insert({ jenis, item: baru.trim(), urutan: Math.max(0, ...list.map((r) => r.urutan)) + 1 }),
            "Item ditambahkan.",
          ).then(() => setBaru(""));
        }}
      >
        <input className="in" style={{ flex: "1 1 200px", width: "auto" }} placeholder={`Item baru untuk ${JENIS_LABEL[jenis]}`} value={baru} onChange={(e) => setBaru(e.target.value)} aria-label="Item checklist baru" />
        <button className="btn" disabled={!baru.trim()}>
          Tambah
        </button>
      </form>
    </section>
  );
}

function FeedbackList() {
  const [rows, setRows] = useState<Feedback[] | null>(null);
  const { version } = useData();
  useEffect(() => {
    supabaseBrowser()
      .from("feedback")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100)
      .then(({ data }) => setRows((data as Feedback[]) ?? []));
  }, [version.feedback]);

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Masukan uji pengguna</h3>
        <span className="panel-sub">Dari tombol “Laporkan masalah”. Salin ke backlog Jira (SCRUM-28).</span>
      </div>
      {!rows ? null : rows.length === 0 ? (
        <p className="empty-line">Belum ada masukan.</p>
      ) : (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Pengguna</th>
                <th>Halaman</th>
                <th>Masukan</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((f) => (
                <tr key={f.id}>
                  <td style={{ whiteSpace: "nowrap" }}>{tanggal(f.created_at, true)}</td>
                  <td>
                    <Person id={f.user_id} />
                  </td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {f.halaman}
                  </td>
                  <td>{f.deskripsi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
