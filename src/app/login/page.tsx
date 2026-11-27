import type { Metadata } from "next";
import { Suspense } from "react";
import { BrandLogo } from "@/components/Brand";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="login">
      <section className="login-brand">
        <BrandLogo className="login-logo" />
        <div className="brand-sub">Anargya Tracker · ITS EV Team</div>
        <h1>
          Satu board, <em>semua divisi</em> sinkron.
        </h1>
        <span className="twin" aria-hidden="true" />
        <p className="lead">
          Perbarui progres kapan saja tanpa menunggu rakor. Hambatan, perubahan desain, dan bukti Done tercatat
          jelas: siapa, kapan, dan task mana yang terdampak.
        </p>
        <p className="login-foot">Institut Teknologi Sepuluh Nopember</p>
      </section>
      <section className="login-form">
        <Suspense>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}
