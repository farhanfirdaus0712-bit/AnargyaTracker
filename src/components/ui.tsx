"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CR_LABEL, JENIS_LABEL, STATUS_LABEL, inisial, kodeTask } from "@/lib/format";
import type { ChangeRequest, Division, JenisTask, Profile, StatusCr, StatusTask, Task } from "@/lib/types";
import { BrandMark } from "./Brand";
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
      <Icon name="refresh" size={12} />
      Review ulang{c ? `: ${c.nomor_revisi}` : ""}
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

/* ---------- Ikon (satu gaya: stroke 2, ujung bulat) ---------- */

const ICONS = {
  alert: "M12 3 2 20h20L12 3zM12 10v4M12 17v.5",
  refresh: "M20 11a8 8 0 0 0-14.6-4.5M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5M20 20v-4h-4",
  check: "M5 12.5 10 17 19 7",
  dot: "M12 12h.01",
  "arrow-right": "M5 12h14M13 6l6 6-6 6",
  "arrow-left": "M19 12H5M11 6l-6 6 6 6",
  plus: "M12 5v14M5 12h14",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1",
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 16 }: { name: IconName; size?: number }) {
  return (
    <svg
      className={`ico ico-${name}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "dot" ? 7 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

/** Spinner kecil untuk tombol yang sedang memproses. */
export function Busy({ on }: { on: boolean }) {
  return on ? <span className="spin" aria-hidden="true" /> : null;
}

/** Pesan error yang menempel di bawah field; pasangkan dengan aria-describedby. */
export function FieldError({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <span id={id} className="field-err">
      <Icon name="alert" size={13} />
      {children}
    </span>
  );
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

/* ---------- Loading (skeleton sesuai bentuk halaman) ---------- */

type SkeletonKind = "board" | "dashboard" | "table" | "detail" | "list" | "lines";

const Bone = ({ className = "" }: { className?: string }) => <span className={`bone ${className}`} />;

export function Loading({ kind = "lines" }: { kind?: SkeletonKind }) {
  return (
    <div className={`skel skel-${kind}`} role="status" aria-live="polite">
      <span className="sr">Memuat data…</span>
      {kind === "board" &&
        [3, 2, 2, 3].map((n, c) => (
          <div key={c} className="skel-col" aria-hidden="true">
            <Bone className="b-head" />
            {Array.from({ length: n }, (_, i) => (
              <Bone key={i} className="b-card" />
            ))}
          </div>
        ))}
      {kind === "dashboard" && (
        <div aria-hidden="true" className="skel-stack">
          <div className="skel-kpis">
            {[0, 1, 2, 3].map((i) => (
              <Bone key={i} className="b-kpi" />
            ))}
          </div>
          <div className="skel-grid">
            <Bone className="b-panel" />
            <Bone className="b-panel" />
          </div>
        </div>
      )}
      {kind === "detail" && (
        <div aria-hidden="true" className="skel-stack">
          <Bone className="b-hero" />
          <div className="skel-grid">
            <Bone className="b-panel" />
            <Bone className="b-panel" />
          </div>
        </div>
      )}
      {(kind === "table" || kind === "list" || kind === "lines") && (
        <div aria-hidden="true" className="skel-stack">
          {Array.from({ length: kind === "lines" ? 3 : 5 }, (_, i) => (
            <Bone key={i} className={kind === "table" ? "b-row" : kind === "list" ? "b-item" : "b-line"} />
          ))}
        </div>
      )}
    </div>
  );
}

/** State kosong dengan mark Anargya; pakai untuk daftar/halaman tanpa data. */
export function EmptyState({ title, children, action }: { title?: string; children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="state">
      <span className="only-light">
        <BrandMark width={72} tone="dark" decorative />
      </span>
      <span className="only-dark">
        <BrandMark width={72} tone="light" decorative />
      </span>
      {title && <p className="state-title">{title}</p>}
      <div>{children}</div>
      {action}
    </div>
  );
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
  // Simpan onClose terbaru di ref: efek di bawah cukup jalan sekali saat modal dibuka, sehingga
  // re-render halaman (mis. update realtime) tidak memindahkan fokus saat pengguna mengetik.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const box = ref.current;
    const first = box?.querySelector<HTMLElement>("input:not([type=hidden]),select,textarea,button:not(.x)");
    first?.focus();

    // Kunci scroll halaman di belakang overlay.
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const focusables = () =>
      [...(box?.querySelectorAll<HTMLElement>("a[href],button,input,select,textarea,[tabindex]:not([tabindex='-1'])") ?? [])].filter(
        (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
      );
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") return closeRef.current();
      if (e.key !== "Tab" || !box) return;
      // Focus trap: Tab / Shift+Tab berputar di dalam modal.
      const list = focusables();
      if (!list.length) return;
      const [a, z] = [list[0], list[list.length - 1]];
      if (e.shiftKey && (document.activeElement === a || !box.contains(document.activeElement))) {
        e.preventDefault();
        z.focus();
      } else if (!e.shiftKey && (document.activeElement === z || !box.contains(document.activeElement))) {
        e.preventDefault();
        a.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);

  // Portal ke <body> supaya modal tidak terperangkap stacking context sidebar yang sticky.
  return createPortal(
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && closeRef.current()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" ref={ref}>
        <div className="modal-h">
          <div>
            <h2 id="modal-title">{title}</h2>
            {sub && <div className="panel-sub mt-1">{sub}</div>}
          </div>
          <button className="x" onClick={onClose} aria-label="Tutup">
            <svg className="ico" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </div>
        <div className="modal-b">{children}</div>
        {footer && <div className="modal-f">{footer}</div>}
      </div>
    </div>,
    document.body,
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
