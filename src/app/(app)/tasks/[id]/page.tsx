"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useData } from "@/components/DataProvider";
import { ErrorList, UpdateTaskModal } from "@/components/TaskForms";
import { Busy, CrPill, DivChip, EmptyState, FieldError, Icon, Jenis, Loading, Modal, PageHead, Person, ReviewTag, StatusPill, useToast } from "@/components/ui";

const MSG_E_JUDUL = "Judul wajib diisi.";
const MSG_E_REV = "Reviewer tidak boleh sama dengan PIC.";
import {
  JENIS_LABEL,
  STATUS_LABEL,
  hariSejak,
  kodeTask,
  pesanError,
  tanggal,
  waktuRelatif,
} from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { JenisTask, Task, TaskDod, TaskUpdate } from "@/lib/types";

export default function TaskPage() {
  const { id } = useParams<{ id: string }>();
  const { task, ready } = useData();
  const t = task(id);

  if (!ready) return <div className="content"><Loading kind="detail" /></div>;
  if (!t)
    return (
      <>
        <PageHead crumb="Task" title="Task tidak ditemukan" />
        <div className="content">
          <EmptyState
            title="Task tidak ditemukan"
            action={
              <Link className="btn" href="/board">
                <Icon name="arrow-left" />
                Kembali ke board
              </Link>
            }
          >
            Task ini mungkin sudah dihapus atau tautannya keliru.
          </EmptyState>
        </div>
      </>
    );
  return <TaskDetail t={t} />;
}

function useCanEdit(t: Task) {
  const { me } = useData();
  return me.peran === "manajer" || t.pic_id === me.id || t.divisi_id === me.divisi_id;
}

function TaskDetail({ t }: { t: Task }) {
  const { divisi, me } = useData();
  const router = useRouter();
  const toast = useToast();
  const canEdit = useCanEdit(t);
  const canDelete = me.peran === "manajer" || (me.peran === "kepala_divisi" && me.divisi_id === t.divisi_id);
  const [modal, setModal] = useState<"update" | "edit" | "hapus" | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  async function hapus() {
    setMenghapus(true);
    const { data, error } = await supabaseBrowser().from("tasks").delete().eq("id", t.id).select("id");
    if (error || !data?.length) {
      setMenghapus(false);
      return toast(error ? pesanError(error) : "Anda tidak punya akses menghapus task ini.", true);
    }
    toast(`${kodeTask(t.nomor)} dihapus.`);
    router.replace("/board");
  }

  return (
    <>
      <PageHead crumb={`Task · ${divisi(t.divisi_id)?.nama ?? ""}`} title={kodeTask(t.nomor)}>
        <Link className="btn" href="/board">
          <Icon name="arrow-left" />
          Board
        </Link>
      </PageHead>
      <div className="content">
        <section className={`detail-head${t.status === "blocked" ? " is-blocked" : ""}`}>
          <div className="head-row">
            <span className="tid">{kodeTask(t.nomor)}</span>
            <StatusPill s={t.status} />
            <Jenis j={t.jenis} />
            <DivChip d={divisi(t.divisi_id)} />
            <ReviewTag t={t} />
          </div>
          <h2>{t.judul}</h2>
          <div className="head-row">
            {canEdit ? (
              <>
                <button className="btn btn-primary" onClick={() => setModal("update")}>
                  Perbarui progres
                </button>
                <button className="btn" onClick={() => setModal("edit")}>
                  Ubah detail
                </button>
              </>
            ) : (
              <span className="panel-sub">
                Hanya PIC, anggota divisi {divisi(t.divisi_id)?.nama}, atau manajer yang bisa mengubah task ini.
              </span>
            )}
            {canDelete && (
              <button className="btn btn-danger" onClick={() => setModal("hapus")}>
                Hapus
              </button>
            )}
          </div>
        </section>

        <div className="grid-detail">
          <div className="stack">
            {t.status === "blocked" && <BlockedPanel t={t} />}
            {t.perlu_review_ulang && <ReviewPanel t={t} canEdit={canEdit} />}
            <DodPanel t={t} canEdit={canEdit} />
            <HistoryPanel t={t} />
          </div>
          <div className="stack">
            <InfoPanel t={t} />
            <DepsPanel t={t} canEdit={canEdit} />
            <CrPanel t={t} />
          </div>
        </div>
      </div>

      {modal === "update" && <UpdateTaskModal t={t} onClose={() => setModal(null)} />}
      {modal === "edit" && <EditTaskModal t={t} onClose={() => setModal(null)} />}
      {modal === "hapus" && (
        <Modal
          title={`Hapus ${kodeTask(t.nomor)}?`}
          sub="Dependensi, checklist, dan riwayatnya ikut terhapus. Tindakan ini tidak bisa dibatalkan."
          onClose={() => setModal(null)}
          footer={
            <>
              <button className="btn" onClick={() => setModal(null)}>
                Batal
              </button>
              <button className="btn btn-danger" onClick={hapus} disabled={menghapus} aria-busy={menghapus}>
                <Busy on={menghapus} />
                {menghapus ? "Menghapus…" : "Hapus task"}
              </button>
            </>
          }
        >
          <p>{t.judul}</p>
        </Modal>
      )}
    </>
  );
}

function BlockedPanel({ t }: { t: Task }) {
  const { profil, task_dependencies, task } = useData();
  const kontak = profil(t.kontak_hambatan_id);
  const terbuka = task_dependencies
    .filter((d) => d.task_id === t.id)
    .map((d) => task(d.prasyarat_id))
    .filter((p): p is Task => !!p && p.status !== "done");
  return (
    <section className="panel blocked-panel" aria-labelledby="blk-h">
      <h3 id="blk-h" className="h-ico">
        <Icon name="alert" />
        Tertahan {t.blocked_manual ? "(manual)" : "(otomatis oleh prasyarat)"}
      </h3>
      <dl className="kv">
        <dt>Alasan</dt>
        <dd>{t.alasan_hambatan ?? "—"}</dd>
        <dt>Sejak</dt>
        <dd>
          {tanggal(t.blocked_since, true)} · {hariSejak(t.blocked_since)} hari
        </dd>
        {terbuka.length > 0 && (
          <>
            <dt>Menunggu</dt>
            <dd>
              <ul className="dep-list">
                {terbuka.map((p) => (
                  <li key={p.id}>
                    <Link className="dep" href={`/tasks/${p.id}`}>
                      <span className="t">
                        <span className="tid">{kodeTask(p.nomor)}</span> {p.judul}
                        <small>PIC: {profil(p.pic_id)?.nama ?? "belum ada"}</small>
                      </span>
                      <StatusPill s={p.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            </dd>
          </>
        )}
        <dt>Hubungi</dt>
        <dd>
          {kontak ? (
            <>
              <Person id={kontak.id} />
              {kontak.email && (
                <div className="cell-mono">
                  {kontak.email}
                </div>
              )}
            </>
          ) : (
            "—"
          )}
        </dd>
      </dl>
    </section>
  );
}

function ReviewPanel({ t, canEdit }: { t: Task; canEdit: boolean }) {
  const { cr, reload } = useData();
  const toast = useToast();
  const c = cr(t.review_cr_id);
  const [note, setNote] = useState("");
  const [err, setErr] = useState<string | null>(null);

  async function selesai(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabaseBrowser().rpc("clear_review", { p_task: t.id, p_catatan: note });
    if (error) return setErr(pesanError(error));
    await reload("tasks");
    toast("Review ulang ditandai selesai.");
  }

  return (
    <section className="panel tone-top-warn">
      <div className="panel-h">
        <h3 className="h-ico">
          <Icon name="refresh" />
          Perlu review ulang
        </h3>
        {c && (
          <Link className="btn-link" href={`/change-requests/${c.id}`}>
            {c.nomor_revisi}
          </Link>
        )}
      </div>
      <p>
        {c ? (
          <>
            <b>{c.judul}</b> disetujui {tanggal(c.diputuskan_at)}. Checklist DoD task ini sudah direset; tinjau dampaknya
            lalu lengkapi checklist sampai Done, atau tandai selesai bila tidak ada yang perlu diubah.
          </>
        ) : (
          "Task ini terdampak change request yang disetujui."
        )}
      </p>
      {canEdit && (
        <form onSubmit={selesai} className="flex flex-wrap gap-2 items-end">
          <div className="f f-grow">
            <label htmlFor="rv-note">Hasil peninjauan</label>
            <input
              id="rv-note"
              className="in"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Mis. dimensi bracket sudah disesuaikan dengan Rev.1"
            />
          </div>
          <button className="btn" disabled={!note.trim()}>
            Tandai selesai ditinjau
          </button>
          {err && <p className="err-box w-full">{err}</p>}
        </form>
      )}
    </section>
  );
}

function InfoPanel({ t }: { t: Task }) {
  const { profil } = useData();
  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Detail</h3>
      </div>
      {t.deskripsi ? <p className="desc">{t.deskripsi}</p> : <p className="empty-line">Belum ada deskripsi.</p>}
      <dl className="kv">
        <dt>PIC</dt>
        <dd>
          <Person id={t.pic_id} empty="Belum ditentukan" />
        </dd>
        <dt>Reviewer</dt>
        <dd>
          <Person id={t.reviewer_id} empty="Belum ditentukan" />
        </dd>
        <dt>Jenis</dt>
        <dd>{JENIS_LABEL[t.jenis]}</dd>
        <dt>Estimasi</dt>
        <dd>{t.estimasi_durasi_hari ? `${t.estimasi_durasi_hari} hari` : <span className="muted">Belum diisi</span>}</dd>
        <dt>Mulai</dt>
        <dd>{t.tanggal_mulai ? tanggal(t.tanggal_mulai) : <span className="muted">—</span>}</dd>
        <dt>Diperbarui</dt>
        <dd>
          {waktuRelatif(t.updated_at)}
          {profil(t.updated_by) ? ` oleh ${profil(t.updated_by)!.nama}` : ""}
        </dd>
      </dl>
    </section>
  );
}

function DepsPanel({ t, canEdit }: { t: Task; canEdit: boolean }) {
  const { task_dependencies, tasks, task, profil, reload } = useData();
  const toast = useToast();
  const [pilih, setPilih] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const prasyarat = task_dependencies.filter((d) => d.task_id === t.id).map((d) => task(d.prasyarat_id)).filter(Boolean) as Task[];
  const penerus = task_dependencies.filter((d) => d.prasyarat_id === t.id).map((d) => task(d.task_id)).filter(Boolean) as Task[];
  const kandidat = tasks.filter((x) => x.id !== t.id && !prasyarat.some((p) => p.id === x.id));

  async function tambah(e: React.FormEvent) {
    e.preventDefault();
    if (!pilih) return;
    setBusy(true);
    setErr(null);
    const { error } = await supabaseBrowser().from("task_dependencies").insert({ task_id: t.id, prasyarat_id: pilih });
    setBusy(false);
    if (error) return setErr(pesanError(error));
    setPilih("");
    await reload(["task_dependencies", "tasks"]);
    toast("Prasyarat ditambahkan.");
  }

  async function hapus(p: Task) {
    const { error } = await supabaseBrowser()
      .from("task_dependencies")
      .delete()
      .eq("task_id", t.id)
      .eq("prasyarat_id", p.id);
    if (error) return toast(pesanError(error), true);
    await reload(["task_dependencies", "tasks"]);
    toast(`${kodeTask(p.nomor)} dilepas dari prasyarat.`);
  }

  const Row = ({ x, onRemove }: { x: Task; onRemove?: () => void }) => (
    <li className={`dep${x.status === "blocked" ? " is-blocked" : ""}`}>
      <Link href={`/tasks/${x.id}`} className="t">
        <span className="tid">{kodeTask(x.nomor)}</span> {x.judul}
        <small>PIC: {profil(x.pic_id)?.nama ?? "belum ada"}</small>
      </Link>
      <StatusPill s={x.status} />
      {onRemove && (
        <button className="btn btn-sm" onClick={onRemove} aria-label={`Lepas prasyarat ${kodeTask(x.nomor)}`}>
          Lepas
        </button>
      )}
    </li>
  );

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Dependensi</h3>
        <span className="panel-sub">Task otomatis Blocked bila ada prasyarat belum Done.</span>
      </div>
      <div>
        <h4 className="col-lbl">Prasyarat (ditunggu task ini)</h4>
        {prasyarat.length ? (
          <ul className="dep-list">
            {prasyarat.map((p) => (
              <Row key={p.id} x={p} onRemove={canEdit ? () => hapus(p) : undefined} />
            ))}
          </ul>
        ) : (
          <p className="empty-line">Tidak ada prasyarat.</p>
        )}
      </div>
      {canEdit && (
        <form onSubmit={tambah} className="flex flex-col gap-2">
          <label className="sr" htmlFor="dep-add">Tambah prasyarat</label>
          <div className="flex gap-2">
            <select id="dep-add" className="in" value={pilih} onChange={(e) => setPilih(e.target.value)}>
              <option value="">Tambah prasyarat…</option>
              {kandidat.map((x) => (
                <option key={x.id} value={x.id}>
                  {kodeTask(x.nomor)} {x.judul} ({STATUS_LABEL[x.status]})
                </option>
              ))}
            </select>
            <button className="btn" disabled={!pilih || busy}>
              Tambah
            </button>
          </div>
          {err && <p className="err-box" role="alert">{err}</p>}
        </form>
      )}
      <div>
        <h4 className="col-lbl">Ditunggu oleh</h4>
        {penerus.length ? (
          <ul className="dep-list">
            {penerus.map((p) => (
              <Row key={p.id} x={p} />
            ))}
          </ul>
        ) : (
          <p className="empty-line">Tidak ada task yang menunggu task ini.</p>
        )}
      </div>
    </section>
  );
}

function DodPanel({ t, canEdit }: { t: Task; canEdit: boolean }) {
  const { me, version, reload } = useData();
  const toast = useToast();
  const [items, setItems] = useState<TaskDod[] | null>(null);
  const [kurang, setKurang] = useState<string[]>([]);
  const [draft, setDraft] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    const supabase = supabaseBrowser();
    const [a, b] = await Promise.all([
      supabase.from("task_dod").select("*").eq("task_id", t.id).order("urutan"),
      supabase.rpc("dod_missing", { p_task: t.id }),
    ]);
    if (a.data) setItems(a.data as TaskDod[]);
    setKurang((b.data as string[] | null) ?? []);
  }, [t.id]);

  useEffect(() => {
    // Ambil data dari Supabase (sistem eksternal); setState terjadi setelah request selesai.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load, version.task_dod, t.reviewer_id, t.reviewed_at, t.status, t.jenis]);

  const locked = t.status === "done";
  const editable = canEdit && !locked;
  const isReviewer = me.id === t.reviewer_id || me.peran === "manajer";

  async function patch(it: TaskDod, change: Partial<Pick<TaskDod, "tercentang" | "tautan_bukti">>) {
    setErr(null);
    const { data, error } = await supabaseBrowser().from("task_dod").update(change).eq("id", it.id).select("id");
    if (error || !data?.length) {
      setErr(error ? pesanError(error) : "Anda tidak punya akses mengubah checklist ini.");
      return load();
    }
    await load();
  }

  async function verifikasi() {
    setErr(null);
    const { error } = await supabaseBrowser().rpc("review_task", { p_task: t.id });
    if (error) return setErr(pesanError(error));
    await Promise.all([load(), reload("tasks")]);
    toast("Checklist diverifikasi. Task siap dipindah ke Done.");
  }

  const done = items?.filter((i) => i.tercentang && i.tautan_bukti).length ?? 0;
  const total = items?.length ?? 0;

  return (
    <section className="panel" id="dod">
      <div className="panel-h">
        <h3>Definition of Done · {JENIS_LABEL[t.jenis]}</h3>
        <span className="panel-sub">
          {done}/{total} item lengkap
        </span>
      </div>
      {total > 0 && (
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <i style={{ width: `${(done / total) * 100}%` }} />
        </div>
      )}
      {items === null ? (
        <Loading />
      ) : total === 0 ? (
        <p className="empty-line">
          Jenis {JENIS_LABEL[t.jenis]} tidak punya checklist. Done cukup dengan verifikasi reviewer.
        </p>
      ) : (
        <div className="chk-wrap">
          <table className="chk">
            <thead>
              <tr>
                <th className="col-item">Item</th>
                <th>Tautan bukti</th>
              </tr>
            </thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.id} className={it.tercentang && it.tautan_bukti ? "row-ok" : ""}>
                  <td>
                    <div className="item">
                      <input
                        id={`c-${it.id}`}
                        type="checkbox"
                        checked={it.tercentang}
                        disabled={!editable}
                        onChange={(e) => patch(it, { tercentang: e.target.checked })}
                      />
                      <label htmlFor={`c-${it.id}`}>{it.item}</label>
                    </div>
                  </td>
                  <td>
                    {editable ? (
                      <input
                        className="ev-in"
                        type="url"
                        inputMode="url"
                        aria-label={`Tautan bukti untuk ${it.item}`}
                        placeholder="https://…"
                        value={draft[it.id] ?? it.tautan_bukti ?? ""}
                        aria-invalid={!!draft[it.id] && !/^https?:\/\/\S+$/i.test(draft[it.id])}
                        onChange={(e) => setDraft((d) => ({ ...d, [it.id]: e.target.value }))}
                        onBlur={async () => {
                          const v = draft[it.id];
                          if (v === undefined || v === (it.tautan_bukti ?? "")) return;
                          await patch(it, { tautan_bukti: v.trim() || null });
                          setDraft((d) => {
                            const n = { ...d };
                            delete n[it.id];
                            return n;
                          });
                        }}
                      />
                    ) : it.tautan_bukti ? (
                      <a className="ev" href={it.tautan_bukti} target="_blank" rel="noreferrer">
                        {it.tautan_bukti}
                      </a>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <dl className="kv">
        <dt>Reviewer</dt>
        <dd>
          <Person id={t.reviewer_id} empty="Belum ditentukan — atur lewat Ubah detail" />
        </dd>
        <dt>Verifikasi</dt>
        <dd>
          {t.reviewed_at ? (
            <span className="h-ico tone-done">
              <Icon name="check" size={14} />
              Diverifikasi {waktuRelatif(t.reviewed_at)}
            </span>
          ) : (
            <span className="muted">Belum</span>
          )}
        </dd>
      </dl>

      {locked ? (
        <p className="ok-box">Task sudah Done. Checklist terkunci.</p>
      ) : kurang.length > 0 ? (
        <div className="note-box">
          <b>Belum bisa Done:</b>
          <ul className="bullets">
            {kurang.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="ok-box">Checklist lengkap dan terverifikasi. Task bisa dipindah ke Done.</p>
      )}

      {!locked && isReviewer && !t.reviewed_at && t.reviewer_id && (
        <button className="btn btn-primary self-start" onClick={verifikasi}>
          Verifikasi checklist sebagai reviewer
        </button>
      )}
      {err && <ErrorList msg={err} />}
      <p className="panel-sub">
        Checklist ini memastikan bukti tersedia dan sudah diperiksa reviewer tim. Validasi teknis akhir tetap
        dilakukan oleh mitra (Anargya ITS EV Team).
      </p>
    </section>
  );
}

function HistoryPanel({ t }: { t: Task }) {
  const { profil, version } = useData();
  const [rows, setRows] = useState<TaskUpdate[] | null>(null);

  useEffect(() => {
    let alive = true;
    supabaseBrowser()
      .from("task_updates")
      .select("*")
      .eq("task_id", t.id)
      .order("created_at", { ascending: false })
      .limit(50)
      .then(({ data }) => alive && setRows((data as TaskUpdate[]) ?? []));
    return () => {
      alive = false;
    };
  }, [t.id, version.task_updates, t.updated_at, t.status]);

  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Riwayat progres</h3>
        <span className="panel-sub">Setiap perubahan tercatat dengan waktu dan pengubahnya.</span>
      </div>
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <p className="empty-line">Belum ada riwayat.</p>
      ) : (
        <ol className="log">
          {rows.map((r) => {
            const p = profil(r.user_id);
            const pindah = r.status_lama && r.status_baru && r.status_lama !== r.status_baru;
            return (
              <li key={r.id}>
                <span className="av" aria-hidden="true">
                  {r.otomatis ? <Icon name="gear" size={14} /> : (p?.nama ?? "?").slice(0, 1)}
                </span>
                <div>
                  <div className="txt">
                    <b>{r.otomatis ? "Sistem" : (p?.nama ?? "—")}</b>{" "}
                    {pindah ? (
                      <>
                        memindahkan {STATUS_LABEL[r.status_lama!]} <Icon name="arrow-right" size={12} /> <b>{STATUS_LABEL[r.status_baru!]}</b>
                      </>
                    ) : !r.status_lama && r.status_baru ? (
                      "membuat task"
                    ) : (
                      "menambah catatan"
                    )}
                    {r.otomatis && p ? <span className="muted"> (dipicu {p.nama})</span> : null}
                  </div>
                  <div className="meta" title={new Date(r.created_at).toLocaleString("id-ID")}>
                    {waktuRelatif(r.created_at)}
                  </div>
                  {r.catatan_singkat && <div className={`note${r.otomatis ? " auto" : ""}`}>{r.catatan_singkat}</div>}
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function CrPanel({ t }: { t: Task }) {
  const { cr_tasks, cr } = useData();
  const list = useMemo(
    () => cr_tasks.filter((x) => x.task_id === t.id).map((x) => cr(x.cr_id)).filter((c) => !!c),
    [cr_tasks, cr, t.id],
  );
  return (
    <section className="panel">
      <div className="panel-h">
        <h3>Change request terkait</h3>
      </div>
      {list.length ? (
        <ul className="dep-list">
          {list.map((c) => (
            <li key={c!.id}>
              <Link className="dep" href={`/change-requests/${c!.id}`}>
                <span className="t">
                  <span className="tid">{c!.nomor_revisi}</span> {c!.judul}
                </span>
                <CrPill s={c!.status} />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty-line">Belum ada CR yang menyentuh task ini.</p>
      )}
    </section>
  );
}

function EditTaskModal({ t, onClose }: { t: Task; onClose: () => void }) {
  const { divisions, profiles, reload } = useData();
  const toast = useToast();
  const [f, setF] = useState({
    judul: t.judul,
    deskripsi: t.deskripsi ?? "",
    divisi_id: t.divisi_id,
    pic_id: t.pic_id ?? "",
    jenis: t.jenis,
    reviewer_id: t.reviewer_id ?? "",
    estimasi: t.estimasi_durasi_hari?.toString() ?? "",
    tanggal_mulai: t.tanggal_mulai ?? "",
  });
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const revSalah = err === MSG_E_REV && !!f.reviewer_id && f.reviewer_id === f.pic_id;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!f.judul.trim()) {
      document.getElementById("e-judul")?.focus();
      return setErr(MSG_E_JUDUL);
    }
    if (f.reviewer_id && f.reviewer_id === f.pic_id) {
      document.getElementById("e-rev")?.focus();
      return setErr(MSG_E_REV);
    }
    setBusy(true);
    setErr(null);
    const { data, error } = await supabaseBrowser()
      .from("tasks")
      .update({
        judul: f.judul.trim(),
        deskripsi: f.deskripsi.trim() || null,
        divisi_id: f.divisi_id,
        pic_id: f.pic_id || null,
        jenis: f.jenis,
        reviewer_id: f.reviewer_id || null,
        estimasi_durasi_hari: f.estimasi ? Number(f.estimasi) : null,
        tanggal_mulai: f.tanggal_mulai || null,
      })
      .eq("id", t.id)
      .select("id");
    setBusy(false);
    if (error || !data?.length) return setErr(error ? pesanError(error) : "Anda tidak punya akses mengubah task ini.");
    await reload("tasks");
    toast("Detail task disimpan.");
    onClose();
  }

  return (
    <Modal title="Ubah detail task" sub={kodeTask(t.nomor)} onClose={onClose}>
      <form onSubmit={simpan} className="flex flex-col gap-4">
        <div className="f">
          <label htmlFor="e-judul">Judul</label>
          <input
            id="e-judul"
            className="in"
            value={f.judul}
            onChange={set("judul")}
            maxLength={140}
            aria-invalid={err === MSG_E_JUDUL && !f.judul.trim()}
            aria-describedby={err === MSG_E_JUDUL ? "e-judul-err" : undefined}
          />
          {err === MSG_E_JUDUL && !f.judul.trim() && <FieldError id="e-judul-err">{MSG_E_JUDUL}</FieldError>}
        </div>
        <div className="f">
          <label htmlFor="e-desk">Deskripsi</label>
          <textarea id="e-desk" className="in" value={f.deskripsi} onChange={set("deskripsi")} rows={3} />
        </div>
        <div className="row2">
          <div className="f">
            <label htmlFor="e-div">Divisi</label>
            <select id="e-div" className="in" value={f.divisi_id} onChange={set("divisi_id")}>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="f">
            <label htmlFor="e-jenis">Jenis</label>
            <select id="e-jenis" className="in" value={f.jenis} onChange={set("jenis")} disabled={t.status === "done"}>
              {(Object.keys(JENIS_LABEL) as JenisTask[]).map((j) => (
                <option key={j} value={j}>
                  {JENIS_LABEL[j]}
                </option>
              ))}
            </select>
            {f.jenis !== t.jenis && <span className="help tone-warn">Checklist DoD akan diganti template baru.</span>}
          </div>
        </div>
        <div className="row2">
          <div className="f">
            <label htmlFor="e-pic">PIC</label>
            <select id="e-pic" className="in" value={f.pic_id} onChange={set("pic_id")}>
              <option value="">Belum ditentukan</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="f">
            <label htmlFor="e-rev">Reviewer DoD</label>
            <select
              id="e-rev"
              className="in"
              value={f.reviewer_id}
              onChange={set("reviewer_id")}
              aria-invalid={revSalah}
              aria-describedby={revSalah ? "e-rev-err" : undefined}
            >
              <option value="">Belum ditentukan</option>
              {profiles
                .filter((p) => p.id !== f.pic_id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama}
                  </option>
                ))}
            </select>
            {revSalah && <FieldError id="e-rev-err">{MSG_E_REV}</FieldError>}
          </div>
        </div>
        <div className="row2">
          <div className="f">
            <label htmlFor="e-est">Estimasi durasi (hari)</label>
            <input id="e-est" className="in" type="number" min="0.5" step="0.5" value={f.estimasi} onChange={set("estimasi")} />
          </div>
          <div className="f">
            <label htmlFor="e-mulai">Tanggal mulai</label>
            <input id="e-mulai" className="in" type="date" value={f.tanggal_mulai} onChange={set("tanggal_mulai")} />
          </div>
        </div>
        {err && err !== MSG_E_JUDUL && err !== MSG_E_REV && <p className="err-box" role="alert">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={busy} aria-busy={busy}>
            <Busy on={busy} />
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
