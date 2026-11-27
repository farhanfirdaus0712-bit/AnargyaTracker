"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import type {
  ChangeRequest,
  CrDivision,
  CrRead,
  CrTask,
  Division,
  Profile,
  Task,
  TaskDependency,
} from "@/lib/types";

// Tabel inti dimuat sekali lalu diperbarui lewat Supabase Realtime.
// Data tim ini kecil (puluhan–ratusan baris), jadi memuat ulang satu tabel saat ada
// perubahan lebih sederhana dan lebih tahan salah daripada menambal baris satu per satu.
const TABLES = {
  divisions: "id, nama, warna",
  profiles: "id, nama, email, divisi_id, peran",
  tasks: "*",
  task_dependencies: "task_id, prasyarat_id",
  change_requests: "*",
  cr_divisions: "cr_id, divisi_id",
  cr_tasks: "cr_id, task_id",
  cr_reads: "cr_id, user_id, read_at",
} as const;
type TableName = keyof typeof TABLES;

type Store = {
  divisions: Division[];
  profiles: Profile[];
  tasks: Task[];
  task_dependencies: TaskDependency[];
  change_requests: ChangeRequest[];
  cr_divisions: CrDivision[];
  cr_tasks: CrTask[];
  cr_reads: CrRead[];
};

const EMPTY: Store = {
  divisions: [],
  profiles: [],
  tasks: [],
  task_dependencies: [],
  change_requests: [],
  cr_divisions: [],
  cr_tasks: [],
  cr_reads: [],
};

const ORDER: Partial<Record<TableName, string>> = {
  divisions: "nama",
  profiles: "nama",
  tasks: "nomor",
  change_requests: "created_at",
};

type Ctx = Store & {
  me: Profile;
  ready: boolean;
  live: boolean;
  /** Versi perubahan terakhir per tabel — dipakai halaman detail untuk memuat ulang data turunan. */
  version: Record<string, number>;
  reload: (t?: TableName | TableName[]) => Promise<void>;
  divisi: (id: string | null | undefined) => Division | undefined;
  profil: (id: string | null | undefined) => Profile | undefined;
  task: (id: string | null | undefined) => Task | undefined;
  cr: (id: string | null | undefined) => ChangeRequest | undefined;
  unreadCr: ChangeRequest[];
};

const DataCtx = createContext<Ctx | null>(null);

export function useData() {
  const ctx = useContext(DataCtx);
  if (!ctx) throw new Error("useData harus di dalam DataProvider");
  return ctx;
}

export function DataProvider({ me: initialMe, children }: { me: Profile; children: React.ReactNode }) {
  const [store, setStore] = useState<Store>(EMPTY);
  const [ready, setReady] = useState(false);
  const [live, setLive] = useState(false);
  const [version, setVersion] = useState<Record<string, number>>({});
  const timers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const load = useCallback(async (tables: TableName[]) => {
    const supabase = supabaseBrowser();
    const results = await Promise.all(
      tables.map(async (t) => {
        let q = supabase.from(t).select(TABLES[t]);
        const ord = ORDER[t];
        if (ord) q = q.order(ord, { ascending: t !== "change_requests" });
        const { data, error } = await q;
        if (error) console.error(`[data] ${t}:`, error.message);
        return [t, data ?? null] as const;
      }),
    );
    setStore((s) => {
      const next = { ...s };
      for (const [t, rows] of results) if (rows) (next as Record<string, unknown>)[t] = rows;
      return next;
    });
  }, []);

  const reload = useCallback(
    async (t?: TableName | TableName[]) => {
      const list = t ? (Array.isArray(t) ? t : [t]) : (Object.keys(TABLES) as TableName[]);
      await load(list);
    },
    [load],
  );

  useEffect(() => {
    let alive = true;
    // Sinkronisasi dengan sistem eksternal (Supabase): muat awal lalu berlangganan perubahan.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load(Object.keys(TABLES) as TableName[]).then(() => alive && setReady(true));

    const supabase = supabaseBrowser();
    const bump = (table: string) => {
      setVersion((v) => ({ ...v, [table]: (v[table] ?? 0) + 1 }));
      if (table in TABLES) {
        clearTimeout(timers.current[table]);
        timers.current[table] = setTimeout(() => load([table as TableName]), 120);
      }
    };
    const channel = supabase.channel("anargya-db");
    for (const table of [...Object.keys(TABLES), "task_updates", "task_dod"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => bump(table));
    }
    channel.subscribe((status) => setLive(status === "SUBSCRIBED"));

    const t = timers.current;
    return () => {
      alive = false;
      Object.values(t).forEach(clearTimeout);
      supabase.removeChannel(channel);
    };
  }, [load]);

  const value = useMemo<Ctx>(() => {
    const byId = <T extends { id: string }>(rows: T[]) => {
      const m = new Map(rows.map((r) => [r.id, r]));
      return (id: string | null | undefined) => (id ? m.get(id) : undefined);
    };
    const me = store.profiles.find((p) => p.id === initialMe.id) ?? initialMe;

    // CR belum dibaca: yang menyentuh divisi saya (manajer/tanpa divisi: semua CR).
    const read = new Set(store.cr_reads.filter((r) => r.user_id === me.id).map((r) => r.cr_id));
    const mine = new Set(store.cr_divisions.filter((d) => d.divisi_id === me.divisi_id).map((d) => d.cr_id));
    const unreadCr = store.change_requests.filter(
      (c) => !read.has(c.id) && (me.peran === "manajer" || !me.divisi_id || mine.has(c.id)),
    );

    return {
      ...store,
      me,
      ready,
      live,
      version,
      reload,
      divisi: byId(store.divisions),
      profil: byId(store.profiles),
      task: byId(store.tasks),
      cr: byId(store.change_requests),
      unreadCr,
    };
  }, [store, initialMe, ready, live, version, reload]);

  return <DataCtx.Provider value={value}>{children}</DataCtx.Provider>;
}
