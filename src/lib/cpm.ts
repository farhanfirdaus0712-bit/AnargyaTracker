// Critical Path Method (PB07) — modul murni tanpa ketergantungan UI/database.
// Forward pass menghitung ES/EF, backward pass menghitung LS/LF, slack = LS − ES.

export type CpmTask = { id: string; durasi: number | null | undefined };
export type CpmDep = { taskId: string; prasyaratId: string };

export type CpmRow = {
  id: string;
  durasi: number;
  es: number;
  ef: number;
  ls: number;
  lf: number;
  slack: number;
  kritis: boolean;
};

export type CpmResult =
  | {
      ok: true;
      rows: CpmRow[]; // urut topologis, lalu ES
      byId: Record<string, CpmRow>;
      durasiProyek: number;
      jalurKritis: string[][]; // semua jalur dari awal ke akhir yang slack-nya 0
    }
  | { ok: false; alasan: "durasi_kosong"; taskIds: string[] }
  | { ok: false; alasan: "siklus"; taskIds: string[] };

const EPS = 1e-9;
const round = (n: number) => Math.round(n * 1000) / 1000;

export function hitungCpm(tasks: CpmTask[], deps: CpmDep[]): CpmResult {
  const ids = new Set(tasks.map((t) => t.id));

  // Estimasi wajib lengkap; angka parsial akan menyesatkan (T06).
  const kosong = tasks
    .filter((t) => t.durasi == null || !Number.isFinite(t.durasi) || t.durasi <= 0)
    .map((t) => t.id);
  if (kosong.length > 0) return { ok: false, alasan: "durasi_kosong", taskIds: kosong };

  const durasi = new Map(tasks.map((t) => [t.id, Number(t.durasi)]));
  const pred = new Map<string, string[]>();
  const succ = new Map<string, string[]>();
  for (const id of ids) {
    pred.set(id, []);
    succ.set(id, []);
  }
  const seen = new Set<string>();
  for (const d of deps) {
    if (!ids.has(d.taskId) || !ids.has(d.prasyaratId)) continue;
    const key = `${d.prasyaratId}>${d.taskId}`;
    if (seen.has(key)) continue;
    seen.add(key);
    pred.get(d.taskId)!.push(d.prasyaratId);
    succ.get(d.prasyaratId)!.push(d.taskId);
  }

  // Urutan topologis (Kahn); urutan input dipertahankan supaya hasil stabil.
  const indeg = new Map<string, number>();
  for (const id of ids) indeg.set(id, pred.get(id)!.length);
  const antre = tasks.filter((t) => indeg.get(t.id) === 0).map((t) => t.id);
  const urutan: string[] = [];
  while (antre.length) {
    const id = antre.shift()!;
    urutan.push(id);
    for (const s of succ.get(id)!) {
      indeg.set(s, indeg.get(s)! - 1);
      if (indeg.get(s) === 0) antre.push(s);
    }
  }
  if (urutan.length !== ids.size) {
    return { ok: false, alasan: "siklus", taskIds: [...ids].filter((id) => indeg.get(id)! > 0) };
  }

  // Forward pass
  const es = new Map<string, number>();
  const ef = new Map<string, number>();
  for (const id of urutan) {
    const mulai = Math.max(0, ...pred.get(id)!.map((p) => ef.get(p)!));
    es.set(id, mulai);
    ef.set(id, mulai + durasi.get(id)!);
  }
  const durasiProyek = Math.max(0, ...urutan.map((id) => ef.get(id)!));

  // Backward pass
  const ls = new Map<string, number>();
  const lf = new Map<string, number>();
  for (const id of [...urutan].reverse()) {
    const s = succ.get(id)!;
    const selesai = s.length ? Math.min(...s.map((x) => ls.get(x)!)) : durasiProyek;
    lf.set(id, selesai);
    ls.set(id, selesai - durasi.get(id)!);
  }

  const byId: Record<string, CpmRow> = {};
  const rows = urutan.map((id) => {
    const slack = ls.get(id)! - es.get(id)!;
    const row: CpmRow = {
      id,
      durasi: durasi.get(id)!,
      es: round(es.get(id)!),
      ef: round(ef.get(id)!),
      ls: round(ls.get(id)!),
      lf: round(lf.get(id)!),
      slack: round(Math.abs(slack) < EPS ? 0 : slack),
      kritis: Math.abs(slack) < EPS,
    };
    byId[id] = row;
    return row;
  });
  rows.sort((a, b) => a.es - b.es || urutan.indexOf(a.id) - urutan.indexOf(b.id));

  // Telusuri jalur kritis: mulai dari task kritis tanpa prasyarat kritis (ES = 0),
  // lanjut ke penerus kritis yang ES-nya = EF task sekarang.
  const jalurKritis: string[][] = [];
  const telusuri = (id: string, jalur: string[]) => {
    const lanjut = succ
      .get(id)!
      .filter((s) => byId[s].kritis && Math.abs(es.get(s)! - ef.get(id)!) < EPS);
    if (lanjut.length === 0) {
      if (Math.abs(ef.get(id)! - durasiProyek) < EPS) jalurKritis.push(jalur);
      return;
    }
    for (const s of lanjut) telusuri(s, [...jalur, s]);
  };
  for (const id of urutan) {
    if (byId[id].kritis && es.get(id)! < EPS) telusuri(id, [id]);
  }

  return { ok: true, rows, byId, durasiProyek: round(durasiProyek), jalurKritis };
}
