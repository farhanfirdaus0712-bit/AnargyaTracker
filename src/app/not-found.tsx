import type { Metadata } from "next";
import Link from "next/link";
import { BrandLogo } from "@/components/Brand";

export const metadata: Metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return (
    <main className="nf">
      <section className="nf-card">
        <BrandLogo className="nf-logo" />
        <span className="twin" aria-hidden="true" />
        <p className="crumb nf-code">Error 404</p>
        <h1>Halaman tidak ditemukan</h1>
        <p className="nf-lead">
          Tautan ini mungkin keliru atau halamannya sudah dipindah. Kembali ke board untuk melanjutkan pekerjaan tim.
        </p>
        <Link className="btn btn-primary" href="/board">
          Kembali ke board
        </Link>
      </section>
    </main>
  );
}
