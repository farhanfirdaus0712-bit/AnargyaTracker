import type { JenisTask, Peran, StatusCr, StatusTask } from "./types";

export const STATUS_ORDER: StatusTask[] = ["todo", "in_progress", "blocked", "done"];

export const STATUS_LABEL: Record<StatusTask, string> = {
  todo: "To do",
  in_progress: "In progress",
  blocked: "Blocked",
  done: "Done",
};

export const JENIS_LABEL: Record<JenisTask, string> = {
  desain: "Desain",
  simulasi: "Simulasi",
  manufaktur: "Manufaktur",
  umum: "Umum",
};

export const PERAN_LABEL: Record<Peran, string> = {
  anggota: "Anggota",
  kepala_divisi: "Kepala divisi",
  manajer: "Manajer",
};

export const CR_LABEL: Record<StatusCr, string> = {
  diajukan: "Diajukan",
  disetujui: "Disetujui",
  ditolak: "Ditolak",
};

export const kodeTask = (nomor: number) => `T-${String(nomor).padStart(3, "0")}`;

export const inisial = (nama?: string | null) =>
  (nama ?? "?")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]!.toUpperCase())
    .join("");

const DAY = 86_400_000;

export function hariSejak(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return 0;
  return Math.max(0, Math.floor((now - new Date(iso).getTime()) / DAY));
}

export function waktuRelatif(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return "—";
  const diff = now - new Date(iso).getTime();
  const m = Math.round(diff / 60_000);
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} jam lalu`;
  const d = Math.round(h / 24);
  if (d < 30) return `${d} hari lalu`;
  return tanggal(iso);
}

export function tanggal(iso: string | null | undefined, withTime = false) {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("id-ID", {
    day: "numeric",
    month: "short",
    year: "numeric",
    ...(withTime ? { hour: "2-digit", minute: "2-digit" } : {}),
  });
}

/** Pesan error Postgres/Supabase → teks yang bisa ditampilkan. */
export function pesanError(e: unknown): string {
  if (!e) return "Terjadi kesalahan.";
  if (typeof e === "string") return e;
  const err = e as { message?: string; code?: string };
  if (err.code === "42501" && !/[a-z]{4,}/i.test(err.message ?? "")) return "Anda tidak punya akses untuk tindakan ini.";
  if (err.message?.includes("row-level security")) return "Anda tidak punya akses untuk tindakan ini.";
  if (err.message?.includes("tautan_bukti_check") || err.message?.includes("task_dod_tautan_bukti_check"))
    return "Tautan bukti harus berupa URL lengkap yang diawali http:// atau https://";
  if (err.message?.includes("reviewer_bukan_pic")) return "Reviewer tidak boleh sama dengan PIC task.";
  return err.message ?? "Terjadi kesalahan.";
}

/** Pecah pesan "Belum bisa Done. Yang kurang: a; b" menjadi daftar. */
export function daftarKurang(msg: string): string[] | null {
  const m = msg.match(/(?:Yang kurang|Checklist belum lengkap):\s*([\s\S]+)$/);
  return m ? m[1].split(";").map((s) => s.trim()).filter(Boolean) : null;
}
