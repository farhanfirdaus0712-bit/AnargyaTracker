"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { PERAN_LABEL, pesanError } from "@/lib/format";
import { supabaseBrowser } from "@/lib/supabase/client";
import { useData } from "./DataProvider";
import { Avatar, Modal, useToast } from "./ui";

const I = {
  board: "M4 5h4v14H4zM10 5h4v9h-4zM16 5h4v6h-4z",
  dep: "M6 6h5v5H6zM13 13h5v5h-5zM8.5 11v4.5H13",
  cr: "M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5",
  dash: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  cpm: "M3 12h4l3-6 4 12 3-6h4",
  admin: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3",
};

function Icon({ d }: { d: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { me, unreadCr, divisi, live, tasks } = useData();
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  const blocked = tasks.filter((t) => t.status === "blocked").length;
  const nav = [
    { href: "/board", label: "Board", icon: I.board },
    { href: "/dependensi", label: "Dependensi", icon: I.dep, count: blocked, countLabel: "task tertahan" },
    { href: "/change-requests", label: "Change request", icon: I.cr, count: unreadCr.length, countLabel: "CR belum dibaca" },
    { href: "/dashboard", label: "Dashboard", icon: I.dash },
    { href: "/critical-path", label: "Critical path", icon: I.cpm },
    ...(me.peran === "manajer" ? [{ href: "/admin", label: "Admin", icon: I.admin }] : []),
  ];

  async function logout() {
    await supabaseBrowser().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="shell">
      <aside className={`side${open ? " open" : ""}`}>
        <Link href="/board" className="brand">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect x="1" y="1" width="30" height="30" rx="8" stroke="#1FD39A" strokeWidth="2" />
            <path d="M18 5 9 18h6l-2 9 10-14h-6l1-8Z" fill="#1FD39A" />
          </svg>
          <div>
            <div className="brand-name">Anargya Tracker</div>
            <div className="brand-sub">EV Team · ITS</div>
          </div>
        </Link>
        <button
          className="btn-side menu-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          onClick={() => setOpen((o) => !o)}
        >
          Menu{unreadCr.length > 0 && <span className="nav-count">{unreadCr.length}</span>}
        </button>

        <nav className="nav" id="main-nav" aria-label="Navigasi utama">
          {nav.map((n) => {
            const active = path === n.href || path.startsWith(n.href + "/");
            return (
              <Link
                key={n.href}
                href={n.href}
                className="nav-btn"
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
              >
                <Icon d={n.icon} />
                {n.label}
                {!!n.count && (
                  <span className="nav-count" aria-label={`${n.count} ${n.countLabel}`}>
                    {n.count}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="side-foot">
          <div className="me">
            <Avatar p={me} lg />
            <div className="min-w-0">
              <div className="me-name">{me.nama}</div>
              <div className="me-role">
                {PERAN_LABEL[me.peran]}
                {divisi(me.divisi_id) ? ` · ${divisi(me.divisi_id)!.nama}` : ""}
              </div>
            </div>
          </div>
          <div className="me-role flex items-center gap-2" title="Status koneksi Realtime">
            <span
              style={{ width: 8, height: 8, borderRadius: 99, background: live ? "var(--side-glow)" : "var(--blocked)" }}
              aria-hidden="true"
            />
            {live ? "Tersinkron realtime" : "Menyambungkan realtime…"}
          </div>
          <button className="btn-side" onClick={logout}>
            Keluar
          </button>
        </div>
      </aside>
      <div className="main">{children}</div>
      <ReportButton />
    </div>
  );
}

function ReportButton() {
  const [open, setOpen] = useState(false);
  const [desc, setDesc] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const path = usePathname();

  async function send() {
    if (!desc.trim()) return;
    setBusy(true);
    const { error } = await supabaseBrowser().from("feedback").insert({ halaman: path, deskripsi: desc.trim() });
    setBusy(false);
    if (error) return toast(pesanError(error), true);
    toast("Terima kasih. Masukan tersimpan dan akan dibahas di backlog.");
    setDesc("");
    setOpen(false);
  }

  return (
    <>
      <button className="report-btn" onClick={() => setOpen(true)}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 21V4h11l-1 4 6 0-2 7H6" />
        </svg>
        Laporkan masalah
      </button>
      {open && (
        <Modal
          title="Laporkan masalah"
          sub={
            <>
              Halaman <span className="mono">{path}</span> dan nama Anda ikut tersimpan.
            </>
          }
          onClose={() => setOpen(false)}
          footer={
            <>
              <button className="btn" onClick={() => setOpen(false)}>
                Batal
              </button>
              <button className="btn btn-primary" onClick={send} disabled={busy || !desc.trim()}>
                {busy ? "Mengirim…" : "Kirim"}
              </button>
            </>
          }
        >
          <div className="f">
            <label htmlFor="fb">Apa yang membingungkan atau tidak berjalan?</label>
            <textarea
              id="fb"
              className="in"
              rows={4}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Mis. saya tidak menemukan tombol untuk menambah prasyarat."
            />
          </div>
        </Modal>
      )}
    </>
  );
}
