import { describe, expect, it } from "vitest";
import { hitungCpm, type CpmDep, type CpmTask } from "./cpm";

// Jaringan yang sama dengan supabase/seed.sql (T-001 … T-016).
const seedTasks: CpmTask[] = [
  { id: "T1", durasi: 4 },
  { id: "T2", durasi: 5 },
  { id: "T3", durasi: 4 },
  { id: "T4", durasi: 6 },
  { id: "T5", durasi: 3 },
  { id: "T6", durasi: 4 },
  { id: "T7", durasi: 3 },
  { id: "T8", durasi: 4 },
  { id: "T9", durasi: 5 },
  { id: "T10", durasi: 4 },
  { id: "T11", durasi: 7 },
  { id: "T12", durasi: 5 },
  { id: "T13", durasi: 3 },
  { id: "T14", durasi: 4 },
  { id: "T15", durasi: 6 },
  { id: "T16", durasi: 3 },
];
const dep = (taskId: string, prasyaratId: string): CpmDep => ({ taskId, prasyaratId });
const seedDeps: CpmDep[] = [
  dep("T2", "T1"),
  dep("T3", "T2"),
  dep("T4", "T2"),
  dep("T5", "T4"),
  dep("T6", "T4"),
  dep("T8", "T2"),
  dep("T8", "T7"),
  dep("T9", "T2"),
  dep("T10", "T9"),
  dep("T11", "T3"),
  dep("T12", "T5"),
  dep("T12", "T6"),
  dep("T13", "T8"),
  dep("T13", "T11"),
  dep("T15", "T10"),
  dep("T16", "T12"),
  dep("T16", "T13"),
  dep("T16", "T15"),
];

describe("hitungCpm — data seed", () => {
  const r = hitungCpm(seedTasks, seedDeps);
  if (!r.ok) throw new Error("seharusnya berhasil");

  it("durasi proyek 27 hari", () => {
    expect(r.durasiProyek).toBe(27);
  });

  it("ES/EF/LS/LF/slack sesuai hitungan manual", () => {
    const harapan: Record<string, [number, number, number, number, number]> = {
      // id: [ES, EF, LS, LF, slack]
      T1: [0, 4, 0, 4, 0],
      T2: [4, 9, 4, 9, 0],
      T3: [9, 13, 10, 14, 1],
      T4: [9, 15, 9, 15, 0],
      T5: [15, 18, 16, 19, 1],
      T6: [15, 19, 15, 19, 0],
      T7: [0, 3, 14, 17, 14],
      T8: [9, 13, 17, 21, 8],
      T9: [9, 14, 9, 14, 0],
      T10: [14, 18, 14, 18, 0],
      T11: [13, 20, 14, 21, 1],
      T12: [19, 24, 19, 24, 0],
      T13: [20, 23, 21, 24, 1],
      T14: [0, 4, 23, 27, 23],
      T15: [18, 24, 18, 24, 0],
      T16: [24, 27, 24, 27, 0],
    };
    for (const [id, [es, ef, ls, lf, slack]] of Object.entries(harapan)) {
      expect(r.byId[id], id).toMatchObject({ es, ef, ls, lf, slack });
    }
  });

  it("task kritis = slack 0", () => {
    const kritis = r.rows.filter((x) => x.kritis).map((x) => x.id).sort();
    expect(kritis).toEqual(["T1", "T10", "T12", "T15", "T16", "T2", "T4", "T6", "T9"].sort());
  });

  it("menemukan dua jalur kritis", () => {
    expect(r.jalurKritis).toHaveLength(2);
    expect(r.jalurKritis).toContainEqual(["T1", "T2", "T4", "T6", "T12", "T16"]);
    expect(r.jalurKritis).toContainEqual(["T1", "T2", "T9", "T10", "T15", "T16"]);
  });
});

describe("hitungCpm — kasus lain", () => {
  it("menolak menghitung bila ada estimasi kosong", () => {
    const r = hitungCpm(
      [
        { id: "A", durasi: 2 },
        { id: "B", durasi: null },
        { id: "C", durasi: 0 },
      ],
      [dep("B", "A")],
    );
    expect(r).toEqual({ ok: false, alasan: "durasi_kosong", taskIds: ["B", "C"] });
  });

  it("mendeteksi siklus", () => {
    const r = hitungCpm(
      [
        { id: "A", durasi: 1 },
        { id: "B", durasi: 1 },
        { id: "C", durasi: 1 },
        { id: "D", durasi: 1 },
      ],
      [dep("B", "A"), dep("C", "B"), dep("B", "C")],
    );
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.alasan).toBe("siklus");
      expect(r.taskIds.sort()).toEqual(["B", "C"]);
    }
  });

  it("jaringan kosong", () => {
    const r = hitungCpm([], []);
    expect(r.ok && r.durasiProyek).toBe(0);
  });

  it("rantai lurus: semua kritis", () => {
    const r = hitungCpm(
      [
        { id: "A", durasi: 2 },
        { id: "B", durasi: 3.5 },
      ],
      [dep("B", "A")],
    );
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.durasiProyek).toBe(5.5);
      expect(r.rows.every((x) => x.kritis)).toBe(true);
      expect(r.jalurKritis).toEqual([["A", "B"]]);
    }
  });

  it("dependensi ke task di luar daftar diabaikan, duplikat tidak dihitung dua kali", () => {
    const r = hitungCpm(
      [
        { id: "A", durasi: 1 },
        { id: "B", durasi: 1 },
      ],
      [dep("B", "A"), dep("B", "A"), dep("B", "X")],
    );
    expect(r.ok && r.byId.B.es).toBe(1);
  });
});
