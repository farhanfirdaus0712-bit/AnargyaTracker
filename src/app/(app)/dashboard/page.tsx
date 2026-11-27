"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useData } from "@/components/DataProvider";
import { CrPill, DivChip, Loading, PageHead, Person, ReviewTag, StatusPill } from "@/components/ui";
import { STATUS_LABEL, STATUS_ORDER, hariSejak, kodeTask, tanggal } from "@/lib/format";
import type { StatusTask, Task } from "@/lib/types";

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);

export default function DashboardPage() {
  const { tasks, divisions, change_requests, divisi, profil, ready } = useData();
  const [n, setN] = useState(3);

  const hitung = (list: Task[]) =>
    Object.fromEntries(STATUS_ORDER.map((s) => [s, list.filter((t) => t.status === s).length])) as Record<StatusTask, number>;
  const total = hitung(tasks);

  const perDivisi = useMemo(
    () =>
      divisions.map((d) => {
        const list = tasks.filter((t) => t.divisi_id === d.id);
        return { d, total: list.length, c: hitung(list) };
      }),
    [divisions, tasks],
  );

  const blocked = tasks
    .filter((t) => t.status === "blocked")
    .map((t) => ({ t, hari: hariSejak(t.blocked_since) }))
    .sort((a, b) => b.hari - a.hari);
  const pending = change_requests.filter((c) => c.status === "diajukan");
  const review = tasks.filter((t) => t.perlu_review_ulang);
  const basi = tasks
    .filter((t) => t.status !== "done" && hariSejak(t.updated_at) > n)
    .sort((a, b) => a.updated_at.localeCompare(b.updated_at));

  if (!ready) return <div className="content"><Loading /></div>;

  return (
    <>
      <PageHead crumb="Dashboard" title="Ringkasan tim" />
      <div className="content">
        <div className="kpis">
          {STATUS_ORDER.map((s) => (
            <div key={s} className={`kpi k-${s}`}>
              <span className="k">{STATUS_LABEL[s]}</span>
              <span className="v">{total[s]}</span>
              <span className="s">{pct(total[s], tasks.length)}% dari {tasks.length} task</span>
            </div>
          ))}
        </div>

        <div className="dash-grid">
          <section className="panel">
            <div className="panel-h">
              <h3>Progres per divisi</h3>
              <div className="legend" aria-hidden="true">
                {STATUS_ORDER.map((s) => (
                  <span key={s}>
                    <i className={`b-${s}`} style={{ background: `var(--${s === "in_progress" ? "progress" : s})` }} />
                    {STATUS_LABEL[s]}
                  </span>
                ))}
              </div>
            </div>
            {perDivisi.map(({ d, total: tot, c }) => (
              <div key={d.id} className="div-row">
                <div className="hd">
                  <DivChip d={d} />
                  <span className="nums">
                    {pct(c.done, tot)}% Done · {tot} task
                  </span>
                </div>
                <div className="stackbar" role="img" aria-label={STATUS_ORDER.map((s) => `${STATUS_LABEL[s]} ${c[s]}`).join(", ")}>
                  {STATUS_ORDER.map((s) => (c[s] ? <i key={s} className={`b-${s}`} style={{ width: `${pct(c[s], tot)}%` }} /> : null))}
                </div>
                <div className="nums">
                  {STATUS_ORDER.map((s) => `${STATUS_LABEL[s]} ${c[s]} (${pct(c[s], tot)}%)`).join(" · ")}
                </div>
              </div>
            ))}
          </section>

          <section className="panel">
            <div className="panel-h">
              <h3>Task Blocked ({blocked.length})</h3>
              <Link className="btn-link" href="/dependensi">
                Lihat dependensi
              </Link>
            </div>
            {blocked.length ? (
              <ul className="list-plain">
                {blocked.map(({ t, hari }) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="hover:underline">
                      <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                    </Link>
                    <span className="days">{hari} hari</span>
                    <span className="panel-sub w-full">
                      Hubungi <b>{profil(t.kontak_hambatan_id)?.nama ?? profil(t.pic_id)?.nama ?? "—"}</b> ·{" "}
                      {t.alasan_hambatan}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ok-box">Tidak ada task tertahan.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel-h">
              <h3>CR menunggu keputusan ({pending.length})</h3>
              <Link className="btn-link" href="/change-requests">
                Semua CR
              </Link>
            </div>
            {pending.length ? (
              <ul className="list-plain">
                {pending.map((c) => (
                  <li key={c.id}>
                    <Link href={`/change-requests/${c.id}`} className="hover:underline">
                      <span className="tid">{c.nomor_revisi}</span> <b>{c.judul}</b>
                    </Link>
                    <CrPill s={c.status} />
                    <span className="panel-sub w-full">
                      {profil(c.pengusul_id)?.nama} · {tanggal(c.created_at)} · {hariSejak(c.created_at)} hari menunggu
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-line">Tidak ada CR yang menunggu.</p>
            )}

            <div className="panel-h mt-2">
              <h3>Sedang review ulang ({review.length})</h3>
            </div>
            {review.length ? (
              <ul className="list-plain">
                {review.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="hover:underline">
                      <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                    </Link>
                    <ReviewTag t={t} />
                    <StatusPill s={t.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty-line">Tidak ada task yang perlu ditinjau ulang.</p>
            )}
          </section>

          <section className="panel">
            <div className="panel-h">
              <h3>Tidak diperbarui &gt; {n} hari ({basi.length})</h3>
              <label className="panel-sub flex items-center gap-2">
                N =
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={n}
                  onChange={(e) => setN(Math.max(1, Number(e.target.value) || 1))}
                  className="in"
                  style={{ width: 72, minHeight: 32 }}
                  aria-label="Batas hari task basi"
                />
              </label>
            </div>
            <p className="panel-sub">Task belum Done yang progresnya tidak diperbarui. Ingatkan PIC tanpa menunggu rakor.</p>
            {basi.length ? (
              <ul className="list-plain">
                {basi.map((t) => (
                  <li key={t.id}>
                    <Link href={`/tasks/${t.id}`} className="hover:underline">
                      <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                    </Link>
                    <DivChip d={divisi(t.divisi_id)} />
                    <span className="days" style={{ color: "var(--warn)" }}>
                      {hariSejak(t.updated_at)} hari
                    </span>
                    <span className="w-full">
                      <Person id={t.pic_id} empty="Belum ada PIC" />
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ok-box">Semua task aktif diperbarui dalam {n} hari terakhir.</p>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
