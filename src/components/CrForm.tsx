"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { kodeTask, pesanError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import type { ChangeRequest } from "@/lib/types";
import { useData } from "./DataProvider";
import { Busy, FieldError, Modal, useToast } from "./ui";

const MSG_WAJIB = "Judul, alasan, dan dampak wajib diisi.";
const MSG_TERDAMPAK = "Pilih minimal satu divisi atau task terdampak.";

export function CrFormModal({ onClose, dari }: { onClose: () => void; dari?: ChangeRequest }) {
  const { divisions, tasks, cr_divisions, cr_tasks, change_requests, reload } = useData();
  const toast = useToast();
  const router = useRouter();
  const [judul, setJudul] = useState(dari?.judul ?? "");
  const [alasan, setAlasan] = useState(dari?.alasan ?? "");
  const [dampak, setDampak] = useState(dari?.dampak ?? "");
  const [divs, setDivs] = useState<string[]>(dari ? cr_divisions.filter((d) => d.cr_id === dari.id).map((d) => d.divisi_id) : []);
  const [tks, setTks] = useState<string[]>(dari ? cr_tasks.filter((d) => d.cr_id === dari.id).map((d) => d.task_id) : []);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const nomorBaru = dari
    ? `${dari.nomor_revisi.split(" ")[0]} Rev.${Math.max(...change_requests.filter((c) => c.nomor === dari.nomor).map((c) => c.revisi)) + 1}`
    : `CR-${String(Math.max(0, ...change_requests.map((c) => c.nomor)) + 1).padStart(3, "0")} Rev.1`;

  // Tanda error per field, diturunkan dari pesan validasi yang sama (validasinya tidak berubah).
  const kosong = (v: string) => err === MSG_WAJIB && !v.trim();
  const wajib = (id: string, v: string) => ({
    "aria-invalid": kosong(v),
    "aria-describedby": kosong(v) ? `${id}-err` : undefined,
  });
  const terdampakErr = err === MSG_TERDAMPAK && !divs.length && !tks.length;

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  async function kirim(e: React.FormEvent) {
    e.preventDefault();
    if (!judul.trim() || !alasan.trim() || !dampak.trim()) {
      const pertama = !judul.trim() ? "cr-judul" : !alasan.trim() ? "cr-alasan" : "cr-dampak";
      document.getElementById(pertama)?.focus();
      return setErr(MSG_WAJIB);
    }
    if (!divs.length && !tks.length) {
      document.getElementById("cr-terdampak")?.scrollIntoView({ block: "nearest" });
      return setErr(MSG_TERDAMPAK);
    }
    setBusy(true);
    setErr(null);
    const { data, error } = await supabaseBrowser().rpc("create_cr", {
      p_judul: judul,
      p_alasan: alasan,
      p_dampak: dampak,
      p_divisi: divs,
      p_tasks: tks,
      p_revisi_dari: dari?.id ?? null,
    });
    setBusy(false);
    if (error) return setErr(pesanError(error));
    await reload(["change_requests", "cr_divisions", "cr_tasks", "cr_reads"]);
    toast("CR diajukan. Divisi terdampak melihatnya di daftar CR belum dibaca.");
    onClose();
    router.push(`/change-requests/${data}`);
  }

  return (
    <Modal
      title={dari ? "Ajukan revisi CR" : "Ajukan change request"}
      sub={
        <>
          Nomor otomatis: <span className="mono">{nomorBaru}</span>
        </>
      }
      onClose={onClose}
    >
      <form onSubmit={kirim} className="flex flex-col gap-4">
        <div className="f">
          <label htmlFor="cr-judul">
            Judul perubahan <span className="req">*</span>
          </label>
          <input id="cr-judul" className="in" value={judul} onChange={(e) => setJudul(e.target.value)} maxLength={160} {...wajib("cr-judul", judul)} />
          {kosong(judul) && <FieldError id="cr-judul-err">Judul wajib diisi.</FieldError>}
        </div>
        <div className="f">
          <label htmlFor="cr-alasan">
            Alasan <span className="req">*</span>
          </label>
          <textarea id="cr-alasan" className="in" rows={2} value={alasan} onChange={(e) => setAlasan(e.target.value)} {...wajib("cr-alasan", alasan)} />
          {kosong(alasan) && <FieldError id="cr-alasan-err">Alasan wajib diisi.</FieldError>}
        </div>
        <div className="f">
          <label htmlFor="cr-dampak">
            Dampak <span className="req">*</span>
          </label>
          <textarea
            id="cr-dampak"
            className="in"
            rows={2}
            value={dampak}
            onChange={(e) => setDampak(e.target.value)}
            placeholder="Apa yang harus disesuaikan divisi lain?"
            {...wajib("cr-dampak", dampak)}
          />
          {kosong(dampak) && <FieldError id="cr-dampak-err">Dampak wajib diisi.</FieldError>}
        </div>
        <fieldset className="f fs" id="cr-terdampak" aria-describedby={terdampakErr ? "cr-terdampak-err" : undefined}>
          <legend className="lbl">
            Divisi terdampak
          </legend>
          <div className="chkgrp inline">
            {divisions.map((d) => (
              <label key={d.id}>
                <input type="checkbox" checked={divs.includes(d.id)} onChange={() => toggle(divs, setDivs, d.id)} />
                {d.nama}
              </label>
            ))}
          </div>
        </fieldset>
        {terdampakErr && <FieldError id="cr-terdampak-err">{MSG_TERDAMPAK}</FieldError>}
        <fieldset className="f fs">
          <legend className="lbl">
            Task terdampak
          </legend>
          <div className="chkgrp">
            {divisions.map((d) => {
              const list = tasks.filter((t) => t.divisi_id === d.id);
              if (!list.length) return null;
              return (
                <div key={d.id}>
                  <div className="grp">{d.nama}</div>
                  {list.map((t) => (
                    <label key={t.id}>
                      <input type="checkbox" checked={tks.includes(t.id)} onChange={() => toggle(tks, setTks, t.id)} />
                      <span>
                        <span className="tid">{kodeTask(t.nomor)}</span> {t.judul}
                      </span>
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
          <span className="help">
            Saat CR disetujui, task ini ditandai review ulang dan checklist DoD-nya direset. Divisi pemilik task otomatis
            ikut terdampak.
          </span>
        </fieldset>
        {err && err !== MSG_TERDAMPAK && <p className="err-box" role="alert">{err}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>
            Batal
          </button>
          <button className="btn btn-primary" disabled={busy} aria-busy={busy}>
            <Busy on={busy} />
            {busy ? "Mengirim…" : "Ajukan"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
