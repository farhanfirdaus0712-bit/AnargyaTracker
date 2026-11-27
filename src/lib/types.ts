export type Peran = "anggota" | "kepala_divisi" | "manajer";
export type JenisTask = "desain" | "simulasi" | "manufaktur" | "umum";
export type StatusTask = "todo" | "in_progress" | "blocked" | "done";
export type StatusCr = "diajukan" | "disetujui" | "ditolak";

export type Division = { id: string; nama: string; warna: string };

export type Profile = {
  id: string;
  nama: string;
  email: string | null;
  divisi_id: string | null;
  peran: Peran;
};

export type Task = {
  id: string;
  nomor: number;
  judul: string;
  deskripsi: string | null;
  divisi_id: string;
  pic_id: string | null;
  jenis: JenisTask;
  status: StatusTask;
  blocked_manual: boolean;
  alasan_hambatan: string | null;
  kontak_hambatan_id: string | null;
  blocked_since: string | null;
  estimasi_durasi_hari: number | null;
  tanggal_mulai: string | null;
  perlu_review_ulang: boolean;
  review_cr_id: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  updated_by: string | null;
};

export type TaskDependency = { task_id: string; prasyarat_id: string };

export type TaskUpdate = {
  id: string;
  task_id: string;
  user_id: string | null;
  catatan_singkat: string | null;
  status_lama: StatusTask | null;
  status_baru: StatusTask | null;
  otomatis: boolean;
  created_at: string;
};

export type ChangeRequest = {
  id: string;
  nomor: number;
  revisi: number;
  nomor_revisi: string;
  revisi_dari: string | null;
  judul: string;
  pengusul_id: string | null;
  alasan: string;
  dampak: string;
  status: StatusCr;
  pemberi_keputusan_id: string | null;
  diputuskan_at: string | null;
  catatan_keputusan: string | null;
  created_at: string;
};

export type CrDivision = { cr_id: string; divisi_id: string };
export type CrTask = { cr_id: string; task_id: string };
export type CrRead = { cr_id: string; user_id: string; read_at: string };

export type DodTemplate = { id: string; jenis: JenisTask; urutan: number; item: string };

export type TaskDod = {
  id: string;
  task_id: string;
  urutan: number;
  item: string;
  tercentang: boolean;
  tautan_bukti: string | null;
  reviewer_id: string | null;
  reviewed_at: string | null;
};

export type Feedback = {
  id: string;
  user_id: string | null;
  halaman: string;
  deskripsi: string;
  created_at: string;
};
