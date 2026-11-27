import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

export const metadata: Metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <main className="login">
      <section className="login-brand">
        <div className="brand">
          <Logo />
          <div>
            <div className="brand-name">Anargya Tracker</div>
            <div className="brand-sub">Anargya ITS EV Team</div>
          </div>
        </div>
        <h1>
          Satu board, <em>semua divisi</em> sinkron.
        </h1>
        <p className="lead">
          Perbarui progres kapan saja tanpa menunggu rakor. Hambatan, perubahan desain, dan bukti Done tercatat
          jelas: siapa, kapan, dan task mana yang terdampak.
        </p>
      </section>
      <section className="login-form">
        <Suspense>
          <LoginForm />
        </Suspense>
      </section>
    </main>
  );
}

function Logo() {
  return (
    <svg width="34" height="34" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="8" stroke="#1FD39A" strokeWidth="2" />
      <path d="M18 5 9 18h6l-2 9 10-14h-6l1-8Z" fill="#1FD39A" />
    </svg>
  );
}
