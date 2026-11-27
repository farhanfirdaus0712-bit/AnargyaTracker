"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useData } from "@/components/DataProvider";
import { DivChip, Loading, PageHead, Person, ReviewTag, StatusPill } from "@/components/ui";
import { hariSejak, kodeTask } from "@/lib/format";
import type { Task } from "@/lib/types";

export default function DependensiPage() {
  const { tasks, task_dependencies, task, divisi, divisions, profil, ready } = useData();
  const [div, setDiv] = useState("all");

  const rows = useMemo(
    () =>
      tasks
        .filter((t) => t.status === "blocked" && (div === "all" || t.divisi_id === div))
        .map((t) => ({
          t,
          menunggu: task_dependencies
            .filter((d) => d.task_id === t.id)
            .map((d) => task(d.prasyarat_id))
            .filter((p): p is Task => !!p && p.status !== "done"),
          hari: hariSejak(t.blocked_since),
        }))
        .sort((a, b) => b.hari - a.hari),
    [tasks, task_dependencies, task, div],
  );

  // Task yang paling banyak ditunggu: menyelesaikannya membuka paling banyak task.
  const penghambat = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of rows) for (const p of r.menunggu) count.set(p.id, (count.get(p.id) ?? 0) + 1);
    return [...count.entries()]
      .map(([id, n]) => ({ t: task(id)!, n }))
      .filter((x) => x.t)
      .sort((a, b) => b.n - a.n)
      .slice(0, 5);
  }, [rows, task]);

  return (
    <>
      <PageHead crumb="Dependensi" title="Task yang tertahan">
        <label className="sr" htmlFor="dep-div">Filter divisi</label>
        <select id="dep-div" className="in" value={div} onChange={(e) => setDiv(e.target.value)} style={{ width: "auto" }}>
          <option value="all">Semua divisi</option>
          {divisions.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nama}
            </option>
          ))}
        </select>
      </PageHead>
      <div className="content">
        {!ready ? (
          <Loading />
        ) : rows.length === 0 ? (
          <p className="ok-box">Tidak ada task yang tertahan. Semua bisa jalan.</p>
        ) : (
          <>
            {penghambat.length > 0 && (
              <section className="panel">
                <div className="panel-h">
                  <h3>Paling banyak ditunggu</h3>
                  <span className="panel-sub">Menyelesaikan task ini membuka task lain secara otomatis.</span>
                </div>
                <ul className="list-plain">
                  {penghambat.map(({ t, n }) => (
                    <li key={t.id}>
                      <Link href={`/tasks/${t.id}`} className="hover:underline">
                        <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                      </Link>
                      <StatusPill s={t.status} />
                      <Person id={t.pic_id} empty="Belum ada PIC" />
                      <span className="days" style={{ color: "var(--ink-2)" }}>
                        ditunggu {n} task
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="panel">
              <div className="panel-h">
                <h3>{rows.length} task Blocked</h3>
                <span className="panel-sub">Urut dari yang paling lama tertahan.</span>
              </div>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Task tertahan</th>
                      <th>Prasyarat yang ditunggu</th>
                      <th>Alasan</th>
                      <th>Hubungi</th>
                      <th className="num">Lama</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ t, menunggu, hari }) => (
                      <tr key={t.id}>
                        <td style={{ minWidth: 220 }}>
                          <Link href={`/tasks/${t.id}`} className="hover:underline">
                            <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                          </Link>
                          <div className="flex flex-wrap gap-1 mt-1">
                            <DivChip d={divisi(t.divisi_id)} />
                            <ReviewTag t={t} />
                          </div>
                          <div className="panel-sub mt-1">PIC: {profil(t.pic_id)?.nama ?? "—"}</div>
                        </td>
                        <td style={{ minWidth: 220 }}>
                          {menunggu.length ? (
                            <ul className="list-plain" style={{ gap: 4 }}>
                              {menunggu.map((p) => (
                                <li key={p.id} style={{ padding: "6px 8px" }}>
                                  <Link href={`/tasks/${p.id}`} className="hover:underline">
                                    <span className="tid">{kodeTask(p.nomor)}</span> {p.judul}
                                  </Link>
                                  <StatusPill s={p.status} />
                                </li>
                              ))}
                            </ul>
                          ) : (
                            <span className="muted">— (diblokir manual)</span>
                          )}
                        </td>
                        <td style={{ minWidth: 200 }}>{t.alasan_hambatan ?? "—"}</td>
                        <td style={{ minWidth: 160 }}>
                          <Person id={t.kontak_hambatan_id} />
                          {profil(t.kontak_hambatan_id)?.email && (
                            <div className="mono panel-sub">{profil(t.kontak_hambatan_id)!.email}</div>
                          )}
                        </td>
                        <td className="num">{hari} hr</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}
      </div>
    </>
  );
}
