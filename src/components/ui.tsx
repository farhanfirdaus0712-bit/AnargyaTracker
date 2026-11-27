"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { CR_LABEL, JENIS_LABEL, STATUS_LABEL, inisial, kodeTask } from "@/lib/format";
import type { ChangeRequest, Division, JenisTask, Profile, StatusCr, StatusTask, Task } from "@/lib/types";
import { useData } from "./DataProvider";

export function Avatar({ p, lg }: { p?: Profile; lg?: boolean }) {
  const { divisi } = useData();
  const d = divisi(p?.divisi_id);
  return (
    <span
      className={`av${lg ? " lg" : ""}`}
      style={d ? ({ "--dc": d.warna } as React.CSSProperties) : undefined}
      title={p?.nama}
      aria-hidden="true"
    >
      {inisial(p?.nama)}
    </span>
  );
}

export function Person({ id, empty = "—" }: { id: string | null | undefined; empty?: string }) {
  const { profil } = useData();
  const p = profil(id);
  if (!p) return <span className="muted">{empty}</span>;
  return (
    <span className="pic">
      <Avatar p={p} />
      {p.nama}
    </span>
  );
}

export function StatusPill({ s }: { s: StatusTask }) {
  return <span className={`pill st-${s}`}>{STATUS_LABEL[s]}</span>;
}

export function CrPill({ s }: { s: StatusCr }) {
  return <span className={`pill cr-${s}`}>{CR_LABEL[s]}</span>;
}

export function DivChip({ d }: { d?: Division }) {
  if (!d) return null;
  return (
    <span className="chip dv" style={{ "--dc": d.warna } as React.CSSProperties}>
      {d.nama}
    </span>
  );
}

export function Jenis({ j }: { j: JenisTask }) {
  return <span className="type">{JENIS_LABEL[j]}</span>;
}

export function ReviewTag({ t }: { t: Task }) {
  const { cr } = useData();
  if (!t.perlu_review_ulang) return null;
  const c = cr(t.review_cr_id);
  return (
    <span className="review-tag" title="Task terdampak change request yang disetujui">
      ↻ Review ulang{c ? `: ${c.nomor_revisi}` : ""}
    </span>
  );
}

export function TaskLink({ t, sub }: { t?: Task; sub?: React.ReactNode }) {
  if (!t) return <span className="muted">Task dihapus</span>;
  return (
    <Link href={`/tasks/${t.id}`} className="hover:underline">
      <span className="tid">{kodeTask(t.nomor)}</span> <b>{t.judul}</b>
      {sub}
    </Link>
  );
}

export function CrCode({ c }: { c: ChangeRequest }) {
  return <span className="cr-code">{c.nomor_revisi}</span>;
}

export function PageHead({ crumb, title, children }: { crumb: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="topbar">
      <div>
        <div className="crumb">{crumb}</div>
        <h1>{title}</h1>
      </div>
      {children && <div className="top-actions">{children}</div>}
    </header>
  );
}

export function Loading() {
  return <p className="muted">Memuat data…</p>;
}

/* ---------- Modal ---------- */

export function Modal({
  title,
  sub,
  onClose,
  children,
  footer,
}: {
  title: string;
  sub?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const first = ref.current?.querySelector<HTMLElement>("input:not([type=hidden]),select,textarea,button:not(.x)");
    first?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      prev?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={ref}>
        <div className="modal-h">
          <div>
            <h2 id="modal-title">{title}</h2>
            {sub && <div className="panel-sub mt-1">{sub}</div>}
          </div>
          <button className="x" onClick={onClose} aria-label="Tutup">
            ×
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>
  );
}

/* ---------- Toast ---------- */

type ToastItem = { id: number; msg: string; err?: boolean };
const ToastCtx = createContext<(msg: string, err?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((msg: string, err?: boolean) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, msg, err }]);
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), err ? 7000 : 3500);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => (
          <div key={t.id} className={`toast${t.err ? " err" : ""}`} role={t.err ? "alert" : "status"}>
            {t.msg}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
