"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { JENIS_LABEL, STATUS_LABEL, STATUS_ORDER, daftarKurang, kodeTask, pesanError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { JenisTask, StatusTask, Task } from "@/lib/types";
import { useData } from "./DataProvider";
import { Busy, FieldError, Modal, useToast } from "./ui";

const MSG_ALASAN = "Tulis alasan hambatan supaya divisi lain tahu apa yang ditunggu.";
const MSG_JUDUL = "Judul wajib diisi.";

/** Prasyarat yang belum Done untuk sebuah task. */
export function usePrasyaratTerbuka(taskId: string) {
  const { task_dependencies, task } = useData();
  return useMemo(
    () =>
      task_dependencies
        .filter((d) => d.task_id === taskId)
        .map((d) => task(d.prasyarat_id))
        .filter((t): t is Task => !!t && t.status !== "done"),
    [task_dependencies, task, taskId],
  );
}

export async function ubahStatus(taskId: string, status: StatusTask, catatan?: string, alasan?: string) {
  const { error } = await supabaseBrowser().rpc("update_task_progress", {
    p_task: taskId,
    p_status: status,
    p_catatan: catatan?.trim() || null,
    p_alasan: alasan?.trim() || null,
  });
  return error;
}

export function ErrorList({ msg }: { msg: string }) {
  const list = daftarKurang(msg);
  if (!list) return <p className="err-box" role="alert">{msg}</p>;
  return (
    <div className="err-box" role="alert">
      <b>{msg.split(":")[0]}:</b>
      <ul>
        {list.map((x) => (
          <li key={x}>{x}</li>
        ))}
      </ul>
    </div>
  );
}

export function UpdateTaskModal({
  t,
  preset,
  onClose,
}: {
  t: Task;
  preset?: StatusTask;
  onClose: () => void;
}) {
  const toast = useToast();
  const { reload } = useData();
  const terbuka = usePrasyaratTerbuka(t.id);
  const tertahanPrasyarat = t.status === "blocked" && !t.blocked_manual && terbuka.length > 0;
  const [status, setStatus] = useState<StatusTask>(preset ?? t.status);
  const [catatan, setCatatan] = useState("");
  const [alasan, setAlasan] = useState(t.blocked_manual ? (t.alasan_hambatan ?? "") : "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const butuhAlasan = status === "blocked" && (t.status !== "blocked" || t.blocked_manual);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (butuhAlasan && !alasan.trim()) {
      setErr(MSG_ALASAN);
      document.getElementById("alasan")?.focus();
      return;
    }
    setBusy(true);
    setErr(null);
    const error = await ubahStatus(t.id, status, catatan, butuhAlasan ? alasan : undefined);
    setBusy(false);
    if (error) return setErr(pesanError(error));
    await reload("tasks");
    toast(
      status === t.status
        ? `Catatan progres ${kodeTask(t.nomor)} tersimpan.`
        : `${kodeTask(t.nomor)} dipindah ke ${STATUS_LABEL[status]}.`,
    );
    onClose();
  }

  return (
    <Modal
      title="Perbarui progres"
      sub={
        <>
          <span className="tid">{kodeTask(t.nomor)}</span> {t.judul}
        </>
      }
      onClose={onClose}
    >
      <form onSubmit={simpan} className="flex flex-col gap-4">
        {tertahanPrasyarat && (
          <div className="note-box">
            <b>Tertahan otomatis.</b> Menunggu {terbuka.map((p) => kodeTask(p.nomor)).join(", ")}. Status terbuka
            sendiri setelah prasyarat Done; Anda tetap bisa menambah catatan.
          </div>
        )}
        <fieldset className="f fs">
          <legend className="lbl">
            1. Status
          </legend>
          <div className="seg">
            {STATUS_ORDER.map((s) => (
              <label key={s} className={`seg-opt seg-${s}`}>
                <input
                  type="radio"
                  name="status"
                  value={s}
                  checked={status === s}
                  disabled={tertahanPrasyarat && s !== "blocked"}
                  onChange={() => setStatus(s)}
                />
                <span>{STATUS_LABEL[s]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="f">
          <label htmlFor="catatan">2. Catatan singkat {status === t.status && <span className="req">*</span>}</label>
          <input
            id="catatan"
            className="in"
            value={catatan}
            onChange={(e) => setCatatan(e.target.value)}
            maxLength={200}
            placeholder="Mis. layout v3 diunggah, tinggal cek jalur kabel"
          />
        </div>
        {butuhAlasan && (
          <div className="f">
            <label htmlFor="alasan">
              3. Alasan hambatan <span className="req">*</span>
            </label>
            <input
              id="alasan"
              className="in"
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              maxLength={200}
              placeholder="Apa yang ditunggu, dari siapa"
              aria-invalid={err === MSG_ALASAN && !alasan.trim()}
              aria-describedby={err === MSG_ALASAN ? "alasan-err" : undefined}
            />
            {err === MSG_ALASAN && !alasan.trim() && <FieldError id="alasan-err">{MSG_ALASAN}</FieldError>}
          </div>
        )}
        {status === "done" && (
          <p className="panel-sub">
            Done butuh checklist DoD lengkap dengan tautan bukti dan verifikasi reviewer.{" "}
            <Link className="btn-link" href={`/tasks/${t.id}#dod`} onClick={onClose}>
              Buka checklist
            </Link>
          </p>
        )}
        {err && err !== MSG_ALASAN && <ErrorList msg={err} />}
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

export function NewTaskModal({ onClose, divisiAwal }: { onClose: () => void; divisiAwal?: string }) {
  const { me, divisions, profiles, reload } = useData();
  const toast = useToast();
  const router = useRouter();
  const [judul, setJudul] = useState("");
  const [jenis, setJenis] = useState<JenisTask>("desain");
  const [divisiId, setDivisiId] = useState(divisiAwal ?? me.divisi_id ?? divisions[0]?.id ?? "");
  const [picId, setPicId] = useState(me.id);
  const [durasi, setDurasi] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  async function simpan(e: React.FormEvent, buka = false) {
    e.preventDefault();
    if (!judul.trim()) {
      document.getElementById("judul")?.focus();
      return setErr(MSG_JUDUL);
    }
    setBusy(true);
    setErr(null);
    const { data, error } = await supabaseBrowser()
      .from("tasks")
      .insert({
        judul: judul.trim(),
        jenis,
        divisi_id: divisiId,
        pic_id: picId || null,
        estimasi_durasi_hari: durasi ? Number(durasi) : null,
      })
      .select("id, nomor")
      .single();
    setBusy(false);
    if (error) return setErr(pesanError(error));
    await reload("tasks");
    toast(`${kodeTask(data.nomor)} dibuat di To do.`);
    onClose();
    if (buka) router.push(`/tasks/${data.id}`);
  }

  return (
    <Modal title="Task baru" sub="Cukup isi judul; sisanya sudah terisi otomatis dan bisa diubah nanti." onClose={onClose}>
      <form onSubmit={(e) => simpan(e)} className="flex flex-col gap-4">
        <div className="f">
          <label htmlFor="judul">
            Judul <span className="req">*</span>
          </label>
          <input
            id="judul"
            className="in"
            value={judul}
            onChange={(e) => setJudul(e.target.value)}
            maxLength={140}
            aria-invalid={err === MSG_JUDUL && !judul.trim()}
            aria-describedby={err === MSG_JUDUL ? "judul-err" : undefined}
          />
          {err === MSG_JUDUL && !judul.trim() && <FieldError id="judul-err">{MSG_JUDUL}</FieldError>}
        </div>
        <div className="row2">
          <div className="f">
            <label htmlFor="jenis">Jenis</label>
            <select id="jenis" className="in" value={jenis} onChange={(e) => setJenis(e.target.value as JenisTask)}>
              {(Object.keys(JENIS_LABEL) as JenisTask[]).map((j) => (
                <option key={j} value={j}>
                  {JENIS_LABEL[j]}
                </option>
              ))}
            </select>
            <span className="help">Menentukan checklist DoD.</span>
          </div>
          <div className="f">
            <label htmlFor="divisi">Divisi</label>
            <select id="divisi" className="in" value={divisiId} onChange={(e) => setDivisiId(e.target.value)}>
              {divisions.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.nama}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="row2">
          <div className="f">
            <label htmlFor="pic">PIC</label>
            <select id="pic" className="in" value={picId} onChange={(e) => setPicId(e.target.value)}>
              <option value="">Belum ditentukan</option>
              {profiles.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nama}
                </option>
              ))}
            </select>
          </div>
          <div className="f">
            <label htmlFor="durasi">Estimasi durasi (hari)</label>
            <input
              id="durasi"
              type="number"
              min="0.5"
              step="0.5"
              inputMode="decimal"
              className="in"
              value={durasi}
              onChange={(e) => setDurasi(e.target.value)}
            />
            <span className="help">Dibutuhkan untuk critical path.</span>
          </div>
        </div>
        {err && err !== MSG_JUDUL && <p className="err-box" role="alert">{err}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button type="button" className="btn" disabled={busy} onClick={(e) => simpan(e, true)}>
            Simpan &amp; buka detail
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
