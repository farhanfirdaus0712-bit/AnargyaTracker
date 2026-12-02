"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useData } from "@/components/DataProvider";
import { NewTaskModal, UpdateTaskModal, ubahStatus } from "@/components/TaskForms";
import { DivChip, Icon, Jenis, Loading, PageHead, Person, ReviewTag, useToast } from "@/components/ui";
import { STATUS_LABEL, STATUS_ORDER, kodeTask, pesanError, waktuRelatif } from "@/lib/format";
import type { StatusTask, Task } from "@/lib/types";

const KOSONG: Record<StatusTask, string> = {
  todo: "Belum ada task di sini. Buat lewat tombol Task baru.",
  in_progress: "Belum ada yang dikerjakan. Seret kartu dari To do ke sini.",
  blocked: "Tidak ada yang tertahan. Semua bisa jalan.",
  done: "Belum ada task yang selesai.",
};

export default function BoardPage() {
  const { tasks, divisions, profiles, me, ready, divisi, profil, reload } = useData();
  const toast = useToast();
  const [div, setDiv] = useState<string>(me.peran === "manajer" || !me.divisi_id ? "all" : me.divisi_id);
  const [pic, setPic] = useState("all");
  const [q, setQ] = useState("");
  const [baru, setBaru] = useState(false);
  const [edit, setEdit] = useState<{ t: Task; preset?: StatusTask } | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<StatusTask | null>(null);

  const visible = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return tasks.filter(
      (t) =>
        (div === "all" || t.divisi_id === div) &&
        (pic === "all" || (pic === "none" ? !t.pic_id : t.pic_id === pic)) &&
        (!needle || t.judul.toLowerCase().includes(needle) || kodeTask(t.nomor).toLowerCase().includes(needle)),
    );
  }, [tasks, div, pic, q]);

  async function drop(status: StatusTask) {
    setOver(null);
    const t = tasks.find((x) => x.id === dragId);
    setDragId(null);
    if (!t || t.status === status) return;
    if (status === "blocked") return setEdit({ t, preset: "blocked" });
    const error = await ubahStatus(t.id, status);
    if (error) return toast(pesanError(error), true);
    await reload("tasks");
    toast(`${kodeTask(t.nomor)} dipindah ke ${STATUS_LABEL[status]}.`);
  }

  return (
    <>
      <PageHead crumb="Task board" title={div === "all" ? "Semua divisi" : (divisi(div)?.nama ?? "Board")}>
        <button className="btn btn-primary" onClick={() => setBaru(true)}>
          <Icon name="plus" />
          Task baru
        </button>
      </PageHead>
      <div className="content">
        <div className="toolbar" role="search">
          <label className="sr" htmlFor="f-div">Filter divisi</label>
          <select id="f-div" className="in" value={div} onChange={(e) => setDiv(e.target.value)}>
            <option value="all">Semua divisi</option>
            {divisions.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nama}
              </option>
            ))}
          </select>
          <label className="sr" htmlFor="f-pic">Filter PIC</label>
          <select id="f-pic" className="in" value={pic} onChange={(e) => setPic(e.target.value)}>
            <option value="all">Semua PIC</option>
            <option value={me.id}>Saya ({me.nama})</option>
            <option value="none">Belum ada PIC</option>
            {profiles
              .filter((p) => p.id !== me.id)
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
          </select>
          <label className="sr" htmlFor="f-q">Cari judul</label>
          <input
            id="f-q"
            className="in grow"
            type="search"
            placeholder="Cari judul atau kode (T-004)…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
        </div>
        <p className="panel-sub">
          Seret kartu ke kolom lain, atau pakai tombol <b>Perbarui</b> di kartu. Perubahan langsung terlihat oleh
          divisi lain.
        </p>

        {!ready ? (
          <Loading kind="board" />
        ) : (
          <div className="board-wrap">
            <div className="board">
              {STATUS_ORDER.map((s) => {
                const list = visible.filter((t) => t.status === s);
                return (
                  <section
                    key={s}
                    className={`col col-${s}${over === s ? " drop" : ""}`}
                    aria-label={`Kolom ${STATUS_LABEL[s]}`}
                    onDragOver={(e) => {
                      if (!dragId) return;
                      e.preventDefault();
                      setOver(s);
                    }}
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      drop(s);
                    }}
                  >
                    <div className="col-head">
                      <span className="col-dot" aria-hidden="true" />
                      <h2>{STATUS_LABEL[s]}</h2>
                      <span className="cnt">{list.length}</span>
                    </div>
                    {list.length === 0 && (
                      <div className="col-empty">{KOSONG[s]}</div>
                    )}
                    {list.map((t) => (
                      <Card
                        key={t.id}
                        t={t}
                        dragging={dragId === t.id}
                        onDragStart={() => setDragId(t.id)}
                        onDragEnd={() => {
                          setDragId(null);
                          setOver(null);
                        }}
                        onEdit={() => setEdit({ t })}
                        divColor={divisi(t.divisi_id)?.warna}
                        updatedBy={profil(t.updated_by)?.nama}
                      />
                    ))}
                  </section>
                );
              })}
            </div>
          </div>
        )}
      </div>
      {baru && <NewTaskModal onClose={() => setBaru(false)} divisiAwal={div !== "all" ? div : undefined} />}
      {edit && <UpdateTaskModal t={edit.t} preset={edit.preset} onClose={() => setEdit(null)} />}
    </>
  );
}

function Card({
  t,
  dragging,
  onDragStart,
  onDragEnd,
  onEdit,
  divColor,
  updatedBy,
}: {
  t: Task;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onEdit: () => void;
  divColor?: string;
  updatedBy?: string;
}) {
  const { divisi } = useData();
  const blocked = t.status === "blocked";
  return (
    <article
      className={`card${blocked ? " is-blocked" : ""}${dragging ? " dragging" : ""}`}
      style={{ "--dc": divColor } as React.CSSProperties}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", t.id);
        onDragStart();
      }}
      onDragEnd={onDragEnd}
    >
      {blocked && (
        <div className="blk-tag">
          <span>{t.blocked_manual ? "BLOCKED" : "BLOCKED · PRASYARAT"}</span>
        </div>
      )}
      <div className="card-top">
        <span className="tid">{kodeTask(t.nomor)}</span>
        <Jenis j={t.jenis} />
      </div>
      <h3>
        <Link href={`/tasks/${t.id}`}>{t.judul}</Link>
      </h3>
      <div className="card-meta">
        <DivChip d={divisi(t.divisi_id)} />
        <ReviewTag t={t} />
      </div>
      <Person id={t.pic_id} empty="Belum ada PIC" />
      {blocked && t.alasan_hambatan && (
        <div className="blk-box">
          <span>{t.alasan_hambatan}</span>
          {t.kontak_hambatan_id && (
            <span>
              Hubungi: <ContactName id={t.kontak_hambatan_id} />
            </span>
          )}
        </div>
      )}
      <div className="card-foot">
        <span title={new Date(t.updated_at).toLocaleString("id-ID")}>
          {waktuRelatif(t.updated_at)}
          {updatedBy ? ` · ${updatedBy.split(" ")[0]}` : ""}
        </span>
        <button className="btn btn-sm" onClick={onEdit}>
          Perbarui
        </button>
      </div>
    </article>
  );
}

function ContactName({ id }: { id: string }) {
  const { profil } = useData();
  return <b>{profil(id)?.nama ?? "—"}</b>;
}
