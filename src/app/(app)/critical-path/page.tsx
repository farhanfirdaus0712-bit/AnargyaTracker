"use client";

import Link from "next/link";
import { useMemo } from "react";
import { useData } from "@/components/DataProvider";
import { DivChip, EmptyState, Icon, Loading, PageHead, StatusPill } from "@/components/ui";
import { hitungCpm, type CpmRow } from "@/lib/cpm";
import { kodeTask, tanggal } from "@/lib/format";
import type { Task } from "@/lib/types";

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export default function CriticalPathPage() {
  const { tasks, task_dependencies, task, divisi, ready } = useData();

  const hasil = useMemo(
    () =>
      hitungCpm(
        tasks.map((t) => ({ id: t.id, durasi: t.estimasi_durasi_hari == null ? null : Number(t.estimasi_durasi_hari) })),
        task_dependencies.map((d) => ({ taskId: d.task_id, prasyaratId: d.prasyarat_id })),
      ),
    [tasks, task_dependencies],
  );

  const mulai = useMemo(() => {
    const dates = tasks.map((t) => t.tanggal_mulai).filter(Boolean) as string[];
    const d = dates.length ? new Date(dates.sort()[0] + "T00:00:00") : new Date(new Date().toDateString());
    return d;
  }, [tasks]);
  const hariKe = (n: number) => new Date(mulai.getTime() + n * 86_400_000).toISOString();

  if (!ready) return <div className="content"><Loading kind="dashboard" /></div>;

  return (
    <>
      <PageHead crumb="Critical path" title="Jalur kritis proyek" />
      <div className="content">
        <p className="info-box">
          Dihitung dengan CPM dari <b>estimasi durasi</b> dan <b>dependensi</b> semua task. ES/EF = mulai/selesai
          paling awal, LS/LF = mulai/selesai paling lambat (dalam hari kerja sejak awal proyek). Task dengan slack 0
          berada di jalur kritis: keterlambatannya langsung menggeser selesainya proyek.
        </p>

        {!hasil.ok && hasil.alasan === "durasi_kosong" && (
          <section className="panel tone-top-warn">
            <div className="panel-h">
              <h3 className="h-ico">
                <Icon name="alert" />
                Critical path belum bisa dihitung
              </h3>
            </div>
            <p>
              {hasil.taskIds.length} task belum punya estimasi durasi. Angka CPM dari data yang belum lengkap akan
              menyesatkan, jadi tidak ditampilkan. Lengkapi estimasi task berikut:
            </p>
            <TaskList ids={hasil.taskIds} />
          </section>
        )}

        {!hasil.ok && hasil.alasan === "siklus" && (
          <section className="panel tone-top-danger">
            <h3 className="h-ico">
              <Icon name="alert" />
              Dependensi melingkar terdeteksi
            </h3>
            <p>Periksa dependensi task berikut:</p>
            <TaskList ids={hasil.taskIds} />
          </section>
        )}

        {hasil.ok && tasks.length === 0 && <EmptyState title="Belum ada task">Jalur kritis muncul setelah task punya estimasi durasi dan dependensi.</EmptyState>}

        {hasil.ok && tasks.length > 0 && (
          <>
            <div className="kpis">
              <div className="kpi">
                <span className="k">Durasi proyek</span>
                <span className="v">{fmt(hasil.durasiProyek)} hari</span>
                <span className="s">
                  {tanggal(mulai.toISOString())} – {tanggal(hariKe(hasil.durasiProyek))}
                </span>
              </div>
              <div className="kpi k-blocked">
                <span className="k">Task kritis</span>
                <span className="v">{hasil.rows.filter((r) => r.kritis).length}</span>
                <span className="s">slack 0</span>
              </div>
              <div className="kpi">
                <span className="k">Jalur kritis</span>
                <span className="v">{hasil.jalurKritis.length}</span>
                <span className="s">jalur paralel</span>
              </div>
              <div className="kpi k-done">
                <span className="k">Sudah Done</span>
                <span className="v">{tasks.filter((t) => t.status === "done").length}</span>
                <span className="s">dari {tasks.length} task</span>
              </div>
            </div>

            <section className="panel">
              <div className="panel-h">
                <h3>Jalur kritis</h3>
              </div>
              {hasil.jalurKritis.map((j, i) => (
                <div key={i} className="flex flex-wrap items-center gap-1">
                  {j.map((id, k) => (
                    <span key={id} className="flex items-center gap-1">
                      {k > 0 && <Icon name="arrow-right" size={14} />}
                      <Link className="review-tag tag-kritis" href={`/tasks/${id}`}>
                        {kodeTask(task(id)!.nomor)} {task(id)!.judul}
                      </Link>
                    </span>
                  ))}
                </div>
              ))}
            </section>

            <section className="panel">
              <div className="panel-h">
                <h3>Gantt</h3>
                <div className="legend">
                  <span><i className="lg-kritis" />Kritis</span>
                  <span><i className="lg-normal" />Tidak kritis</span>
                  <span><i className="lg-slack" />Slack</span>
                </div>
              </div>
              <Gantt rows={hasil.rows} durasi={hasil.durasiProyek} task={task} hariKe={hariKe} />
            </section>

            <section className="panel">
              <div className="panel-h">
                <h3>Tabel CPM</h3>
              </div>
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead>
                    <tr>
                      <th>Task</th>
                      <th>Status</th>
                      <th className="num">Durasi</th>
                      <th className="num">ES</th>
                      <th className="num">EF</th>
                      <th className="num">LS</th>
                      <th className="num">LF</th>
                      <th className="num">Slack</th>
                    </tr>
                  </thead>
                  <tbody>
                    {hasil.rows.map((r) => {
                      const t = task(r.id)!;
                      return (
                        <tr key={r.id} className={r.kritis ? "kritis" : ""}>
                          <td className="cell-lg">
                            <Link href={`/tasks/${t.id}`} className="hover:underline">
                              <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
                            </Link>
                            <div className="mt-1">
                              <DivChip d={divisi(t.divisi_id)} />
                            </div>
                          </td>
                          <td>
                            <StatusPill s={t.status} />
                          </td>
                          <td className="num">{fmt(r.durasi)}</td>
                          <td className="num">{fmt(r.es)}</td>
                          <td className="num">{fmt(r.ef)}</td>
                          <td className="num">{fmt(r.ls)}</td>
                          <td className="num">{fmt(r.lf)}</td>
                          <td className="num">
                            <b className={r.kritis ? "tone-blocked" : undefined}>{fmt(r.slack)}</b>
                          </td>
                        </tr>
                      );
                    })}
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

function TaskList({ ids }: { ids: string[] }) {
  const { task, profil } = useData();
  return (
    <ul className="list-plain">
      {ids.map((id) => {
        const t = task(id);
        if (!t) return null;
        return (
          <li key={id}>
            <Link href={`/tasks/${id}`} className="hover:underline">
              <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
            </Link>
            <span className="panel-sub">PIC: {profil(t.pic_id)?.nama ?? "—"}</span>
            <Link className="btn btn-sm ml-auto" href={`/tasks/${id}`}>
              Isi estimasi
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Gantt({
  rows,
  durasi,
  task,
  hariKe,
}: {
  rows: CpmRow[];
  durasi: number;
  task: (id: string) => Task | undefined;
  hariKe: (n: number) => string;
}) {
  const LABEL = 250;
  const DAY = 26;
  const ROW = 30;
  const HEAD = 34;
  const span = Math.max(1, Math.ceil(durasi));
  const width = LABEL + span * DAY + 16;
  const height = HEAD + rows.length * ROW + 8;

  return (
    <div className="gantt-wrap">
      <svg className="gantt" width={width} height={height} role="img" aria-label="Gantt chart dengan jalur kritis disorot">
        {Array.from({ length: span + 1 }, (_, d) => (
          <g key={d}>
            <line x1={LABEL + d * DAY} x2={LABEL + d * DAY} y1={HEAD - 6} y2={height} stroke="var(--line)" strokeWidth={d % 7 === 0 ? 1.2 : 0.6} />
            {d % 2 === 0 && d < span + 1 && (
              <text x={LABEL + d * DAY + 2} y={14} fontSize={10} fill="var(--muted)" fontFamily="var(--f-mono)">
                {d}
              </text>
            )}
            {d % 7 === 0 && (
              <text x={LABEL + d * DAY + 2} y={26} fontSize={9.5} fill="var(--muted)">
                {new Date(hariKe(d)).toLocaleDateString("id-ID", { day: "numeric", month: "short" })}
              </text>
            )}
          </g>
        ))}
        {rows.map((r, i) => {
          const t = task(r.id)!;
          const y = HEAD + i * ROW;
          const color = r.kritis ? "var(--blocked)" : "var(--progress)";
          return (
            <g key={r.id}>
              <title>{`${kodeTask(t.nomor)} ${t.judul}\nES ${r.es} · EF ${r.ef} · LS ${r.ls} · LF ${r.lf} · slack ${r.slack}`}</title>
              {i % 2 === 0 && <rect x={0} y={y} width={width} height={ROW} fill="var(--surface-2)" opacity={0.6} />}
              <text x={8} y={y + 19} fontSize={12} fill="var(--ink)" fontWeight={r.kritis ? 700 : 500}>
                <tspan fontFamily="var(--f-mono)" fill="var(--muted)">{kodeTask(t.nomor)} </tspan>
                {t.judul.length > 26 ? t.judul.slice(0, 25) + "…" : t.judul}
              </text>
              {r.slack > 0 && (
                <rect
                  x={LABEL + r.ef * DAY}
                  y={y + 9}
                  width={r.slack * DAY}
                  height={12}
                  rx={3}
                  fill="none"
                  stroke="var(--muted)"
                  strokeDasharray="3 3"
                />
              )}
              <rect x={LABEL + r.es * DAY} y={y + 6} width={Math.max(2, r.durasi * DAY - 2)} height={18} rx={4} fill={color} opacity={t.status === "done" ? 0.55 : 1} />
              {t.status === "done" && (
                <path
                  d={`M${LABEL + r.es * DAY + 6} ${y + 15} l3 3 l6 -7`}
                  fill="none"
                  stroke="var(--surface)"
                  strokeWidth={2}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
