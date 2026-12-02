"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CrFormModal } from "@/components/CrForm";
import { useData } from "@/components/DataProvider";
import { CrPill, DivChip, EmptyState, Icon, Loading, PageHead } from "@/components/ui";
import { tanggal } from "@/lib/format";
import type { StatusCr } from "@/lib/types";

export default function CrListPage() {
  const { change_requests, cr_divisions, cr_reads, divisi, profil, unreadCr, ready } = useData();
  const [filter, setFilter] = useState<"semua" | "belum" | StatusCr>("semua");
  const [baru, setBaru] = useState(false);

  const unread = useMemo(() => new Set(unreadCr.map((c) => c.id)), [unreadCr]);

  // Revisi yang berlaku per nomor = revisi tertinggi yang disetujui.
  const berlaku = useMemo(() => {
    const m = new Map<number, string>();
    for (const c of [...change_requests].sort((a, b) => a.revisi - b.revisi))
      if (c.status === "disetujui") m.set(c.nomor, c.id);
    return new Set(m.values());
  }, [change_requests]);

  const list = change_requests.filter((c) =>
    filter === "semua" ? true : filter === "belum" ? unread.has(c.id) : c.status === filter,
  );

  return (
    <>
      <PageHead crumb="Change request" title="Perubahan desain">
        <button className="btn btn-primary" onClick={() => setBaru(true)}>
          <Icon name="plus" />
          Ajukan CR
        </button>
      </PageHead>
      <div className="content">
        <div className="toolbar" role="group" aria-label="Filter CR">
          {(
            [
              ["semua", "Semua"],
              ["belum", `Belum dibaca (${unread.size})`],
              ["diajukan", "Menunggu keputusan"],
              ["disetujui", "Disetujui"],
              ["ditolak", "Ditolak"],
            ] as const
          ).map(([k, l]) => (
            <button key={k} className={`btn btn-sm${filter === k ? " btn-primary" : ""}`} aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {l}
            </button>
          ))}
        </div>

        {!ready ? (
          <Loading kind="list" />
        ) : list.length === 0 ? (
          <EmptyState title="Tidak ada CR untuk filter ini">Coba filter lain, atau ajukan CR bila ada perubahan desain yang perlu diketahui divisi lain.</EmptyState>
        ) : (
          <div className="cr-list">
            {list.map((c) => {
              const divs = cr_divisions.filter((d) => d.cr_id === c.id);
              const reads = cr_reads.filter((r) => r.cr_id === c.id).length;
              return (
                <Link key={c.id} href={`/change-requests/${c.id}`} className={`cr-row${unread.has(c.id) ? " unread" : ""}`}>
                  <div className="flex flex-col gap-1">
                    <span className="cr-code">{c.nomor_revisi}</span>
                    {berlaku.has(c.id) && <span className="cr-flag tone-done"><Icon name="check" size={13} />Revisi berlaku</span>}
                  </div>
                  <div className="min-w-0">
                    <div className="cr-title">
                      {unread.has(c.id) && <span className="sr">Belum dibaca: </span>}
                      {c.judul}
                    </div>
                    <div className="cr-sub">
                      {profil(c.pengusul_id)?.nama ?? "—"} · {tanggal(c.created_at)}
                    </div>
                  </div>
                  <div>
                    <span className="col-lbl">Divisi terdampak</span>
                    <div className="flex flex-wrap gap-1">
                      {divs.map((d) => (
                        <DivChip key={d.divisi_id} d={divisi(d.divisi_id)} />
                      ))}
                    </div>
                  </div>
                  <div className="flex flex-col gap-1 items-start">
                    <CrPill s={c.status} />
                    <span className="cr-sub">{reads} sudah membaca</span>
                    {unread.has(c.id) && <span className="cr-flag tone-blocked"><Icon name="dot" size={13} />Belum Anda baca</span>}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      {baru && <CrFormModal onClose={() => setBaru(false)} />}
    </>
  );
}
