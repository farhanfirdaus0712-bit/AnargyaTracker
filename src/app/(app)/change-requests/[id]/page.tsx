"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CrFormModal } from "@/components/CrForm";
import { useData } from "@/components/DataProvider";
import { Busy, CrPill, DivChip, EmptyState, Icon, Loading, Modal, PageHead, Person, ReviewTag, StatusPill, useToast } from "@/components/ui";
import { PERAN_LABEL, kodeTask, pesanError, tanggal, waktuRelatif } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ChangeRequest, StatusCr } from "@/lib/types";

export default function CrDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { cr, ready } = useData();
  const c = cr(id);
  if (!ready) return <div className="content"><Loading kind="detail" /></div>;
  if (!c)
    return (
      <>
        <PageHead crumb="Change request" title="CR tidak ditemukan" />
        <div className="content">
          <EmptyState
            title="CR tidak ditemukan"
            action={
              <Link className="btn" href="/change-requests">
                <Icon name="arrow-left" />
                Kembali ke daftar CR
              </Link>
            }
          >
            CR ini mungkin sudah dihapus atau tautannya keliru.
          </EmptyState>
        </div>
      </>
    );
  return <CrDetail c={c} />;
}

function CrDetail({ c }: { c: ChangeRequest }) {
  const { me, change_requests, cr_divisions, cr_tasks, cr_reads, profiles, divisi, task, profil, reload } = useData();
  const toast = useToast();
  const [revisi, setRevisi] = useState(false);
  const [putus, setPutus] = useState<StatusCr | null>(null);

  const divs = cr_divisions.filter((d) => d.cr_id === c.id).map((d) => d.divisi_id);
  const tks = cr_tasks.filter((d) => d.cr_id === c.id).map((d) => task(d.task_id)).filter((t) => !!t);
  const reads = cr_reads.filter((r) => r.cr_id === c.id);
  const sudahBaca = reads.some((r) => r.user_id === me.id);
  const revisions = change_requests.filter((x) => x.nomor === c.nomor).sort((a, b) => a.revisi - b.revisi);
  const terbaru = revisions[revisions.length - 1];
  const berlaku = [...revisions].reverse().find((x) => x.status === "disetujui");

  // Yang perlu membaca: anggota divisi terdampak + manajer.
  const perluBaca = profiles.filter((p) => (p.divisi_id && divs.includes(p.divisi_id)) || p.peran === "manajer");
  const pembacaLain = reads.filter((r) => !perluBaca.some((p) => p.id === r.user_id));

  const bolehPutus = me.peran === "kepala_divisi" || me.peran === "manajer";
  const pengusul = c.pengusul_id === me.id;

  async function tandaiBaca() {
    const { error } = await supabaseBrowser().from("cr_reads").insert({ cr_id: c.id });
    if (error && error.code !== "23505") return toast(pesanError(error), true);
    await reload("cr_reads");
    toast(`${c.nomor_revisi} ditandai sudah dibaca. Ini belum berarti disetujui.`);
  }

  return (
    <>
      <PageHead crumb="Change request" title={c.nomor_revisi}>
        <Link className="btn" href="/change-requests">
          <Icon name="arrow-left" />
          Daftar CR
        </Link>
        <button className="btn" onClick={() => setRevisi(true)}>
          Ajukan revisi
        </button>
      </PageHead>
      <div className="content">
        <section className="detail-head">
          <div className="head-row">
            <span className="cr-code">{c.nomor_revisi}</span>
            <CrPill s={c.status} />
            {berlaku?.id === c.id && <span className="pill st-done">Revisi berlaku</span>}
            {terbaru.id !== c.id && (
              <Link className="review-tag" href={`/change-requests/${terbaru.id}`}>
                Ada revisi lebih baru: {terbaru.nomor_revisi}
              </Link>
            )}
          </div>
          <h2>{c.judul}</h2>
          <div className="head-row panel-sub">
            Diajukan <Person id={c.pengusul_id} /> · {tanggal(c.created_at, true)}
          </div>
        </section>

        <div className="grid-detail">
          <div className="stack">
            <section className="panel">
              <div className="panel-h">
                <h3>Isi perubahan</h3>
              </div>
              <dl className="kv">
                <dt>Alasan</dt>
                <dd className="desc">{c.alasan}</dd>
                <dt>Dampak</dt>
                <dd className="desc">{c.dampak}</dd>
                <dt>Divisi</dt>
                <dd className="flex flex-wrap gap-1">
                  {divs.map((d) => (
                    <DivChip key={d} d={divisi(d)} />
                  ))}
                </dd>
              </dl>
              {revisions.length > 1 && (
                <div>
                  <span className="col-lbl">Riwayat revisi</span>
                  <div className="rev-list">
                    {revisions.map((r) => (
                      <Link key={r.id} className="rev" href={`/change-requests/${r.id}`} aria-current={r.id === c.id}>
                        Rev.{r.revisi} <CrPill s={r.status} />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </section>

            <section className="panel">
              <div className="panel-h">
                <h3>Task terdampak ({tks.length})</h3>
                <span className="panel-sub">
                  {c.status === "disetujui"
                    ? "Sudah ditandai review ulang."
                    : "Akan ditandai review ulang dan checklist-nya direset bila CR disetujui."}
                </span>
              </div>
              {tks.length ? (
                <ul className="dep-list">
                  {tks.map((t) => (
                    <li key={t!.id}>
                      <Link className={`dep${t!.status === "blocked" ? " is-blocked" : ""}`} href={`/tasks/${t!.id}`}>
                        <span className="t">
                          <span className="tid">{kodeTask(t!.nomor)}</span> {t!.judul}
                          <small>
                            {divisi(t!.divisi_id)?.nama} · PIC {profil(t!.pic_id)?.nama ?? "—"}
                          </small>
                        </span>
                        <ReviewTag t={t!} />
                        <StatusPill s={t!.status} />
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty-line">Tidak ada task spesifik.</p>
              )}
            </section>
          </div>

          <div className="stack">
            <section className="panel tone-top-accent">
              <div className="panel-h">
                <h3>Keputusan</h3>
                <span className="panel-sub">Kepala divisi atau manajer</span>
              </div>
              {c.status === "diajukan" ? (
                <div className="decision wait">
                  <b>MENUNGGU KEPUTUSAN</b>
                  <p>Belum ada yang menyetujui atau menolak.</p>
                </div>
              ) : (
                <div className={`decision ${c.status === "disetujui" ? "ok" : "no"}`}>
                  <b>{c.status === "disetujui" ? "DISETUJUI" : "DITOLAK"}</b>
                  <p>
                    oleh <b>{profil(c.pemberi_keputusan_id)?.nama ?? "—"}</b>
                    {profil(c.pemberi_keputusan_id) && ` (${PERAN_LABEL[profil(c.pemberi_keputusan_id)!.peran]})`} ·{" "}
                    {tanggal(c.diputuskan_at, true)}
                  </p>
                  {c.catatan_keputusan && <p>“{c.catatan_keputusan}”</p>}
                </div>
              )}
              {c.status === "diajukan" &&
                (bolehPutus && !pengusul ? (
                  <div className="flex flex-wrap gap-2">
                    <button className="btn btn-primary" onClick={() => setPutus("disetujui")}>
                      Setujui
                    </button>
                    <button className="btn btn-danger" onClick={() => setPutus("ditolak")}>
                      Tolak
                    </button>
                  </div>
                ) : (
                  <p className="panel-sub">
                    {pengusul
                      ? "Anda pengusul CR ini; keputusan harus dari kepala divisi lain atau manajer."
                      : "Hanya kepala divisi atau manajer yang bisa menyetujui. Anda tetap bisa menandai sudah dibaca."}
                  </p>
                ))}
            </section>

            <section className="panel tone-top-info">
              <div className="panel-h">
                <h3>Sudah dibaca</h3>
                <span className="panel-sub">
                  {reads.length} orang · terpisah dari persetujuan
                </span>
              </div>
              {sudahBaca ? (
                <p className="ok-box h-ico"><Icon name="check" />Anda sudah membaca CR ini.</p>
              ) : (
                <button className="btn self-start" onClick={tandaiBaca}>
                  Tandai sudah dibaca
                </button>
              )}
              <ul className="list-plain">
                {perluBaca.map((p) => {
                  const r = reads.find((x) => x.user_id === p.id);
                  return (
                    <li key={p.id} className={r ? "is-read" : "is-pending"}>
                      <Person id={p.id} />
                      <span className={`days ${r ? "tone-info" : "tone-muted"}`}>
                        {r ? `dibaca ${waktuRelatif(r.read_at)}` : "belum"}
                      </span>
                    </li>
                  );
                })}
                {pembacaLain.map((r) => (
                  <li key={r.user_id} className="is-read">
                    <Person id={r.user_id} />
                    <span className="days tone-info">
                      dibaca {waktuRelatif(r.read_at)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
      {revisi && <CrFormModal dari={c} onClose={() => setRevisi(false)} />}
      {putus && <DecideModal c={c} keputusan={putus} jumlahTask={tks.length} onClose={() => setPutus(null)} />}
    </>
  );
}

function DecideModal({
  c,
  keputusan,
  jumlahTask,
  onClose,
}: {
  c: ChangeRequest;
  keputusan: StatusCr;
  jumlahTask: number;
  onClose: () => void;
}) {
  const { reload } = useData();
  const toast = useToast();
  const [catatan, setCatatan] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const setuju = keputusan === "disetujui";

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    const { error } = await supabaseBrowser().rpc("decide_cr", {
      p_cr: c.id,
      p_keputusan: keputusan,
      p_catatan: catatan.trim() || null,
    });
    setBusy(false);
    if (error) return setErr(pesanError(error));
    await reload(["change_requests", "tasks"]);
    toast(setuju ? `${c.nomor_revisi} disetujui. ${jumlahTask} task ditandai review ulang.` : `${c.nomor_revisi} ditolak.`);
    onClose();
  }

  return (
    <Modal title={`${setuju ? "Setujui" : "Tolak"} ${c.nomor_revisi}?`} sub={c.judul} onClose={onClose}>
      <form onSubmit={kirim} className="flex flex-col gap-4">
        {setuju && (
          <div className="note-box">
            <b>Dampak langsung:</b> {jumlahTask} task terdampak ditandai <b>review ulang</b>, checklist DoD-nya direset,
            task yang sudah Done dibuka kembali, dan task yang menunggunya otomatis Blocked.
          </div>
        )}
        <div className="f">
          <label htmlFor="dc-cat">
            Catatan keputusan {!setuju && <span className="req">*</span>}
          </label>
          <textarea id="dc-cat" className="in" rows={3} value={catatan} onChange={(e) => setCatatan(e.target.value)} />
        </div>
        {err && <p className="err-box" role="alert">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className={`btn ${setuju ? "btn-primary" : "btn-danger"}`} disabled={busy || (!setuju && !catatan.trim())} aria-busy={busy}>
            <Busy on={busy} />
            {busy ? "Menyimpan…" : setuju ? "Setujui CR" : "Tolak CR"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
