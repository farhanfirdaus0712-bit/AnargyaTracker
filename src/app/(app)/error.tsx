"use client";

import Link from "next/link";
import { useEffect } from "react";
import { EmptyState, Icon, PageHead } from "@/components/ui";

// Error boundary di dalam shell: sidebar tetap tampil, hanya konten halaman yang diganti.
export default function AppError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <>
      <PageHead crumb="Terjadi kesalahan" title="Halaman gagal dimuat" />
      <div className="content">
        <EmptyState
          title="Ada yang tidak berjalan"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <button className="btn btn-primary" onClick={() => retry()}>
                <Icon name="refresh" />
                Coba lagi
              </button>
              <Link className="btn" href="/board">
                Kembali ke board
              </Link>
            </div>
          }
        >
          Data Anda aman. Coba muat ulang halaman ini; bila masih gagal, laporkan lewat tombol “Laporkan masalah”.
        </EmptyState>
      </div>
    </>
  );
}
