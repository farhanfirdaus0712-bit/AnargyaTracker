"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nama, setNama] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const supabase = supabaseBrowser();

    if (mode === "masuk") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setBusy(false);
        setError(
          error.message === "Invalid login credentials"
            ? "Email atau kata sandi salah."
            : error.message === "Email not confirmed"
              ? "Email belum dikonfirmasi. Cek kotak masuk Anda."
              : error.message,
        );
        return;
      }
      const next = params.get("next");
      router.replace(next && next.startsWith("/") && !next.startsWith("//") ? next : "/board");
      router.refresh();
      return;
    }

    if (nama.trim().length < 2) {
      setBusy(false);
      setError("Isi nama lengkap Anda.");
      return;
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { nama: nama.trim() } },
    });
    setBusy(false);
    if (error) {
      setError(error.message.includes("Password") ? "Kata sandi minimal 6 karakter." : error.message);
      return;
    }
    if (data.session) {
      router.replace("/board");
      router.refresh();
    } else {
      setInfo("Akun dibuat. Cek email untuk konfirmasi, lalu masuk. Manajer akan mengatur divisi dan peran Anda.");
      setMode("masuk");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <div>
        <h2>{mode === "masuk" ? "Masuk" : "Buat akun"}</h2>
        <p className="muted mt-1">
          {mode === "masuk"
            ? "Gunakan email dan kata sandi akun tim Anda."
            : "Akun baru berperan anggota. Manajer mengatur divisi dan peran setelahnya."}
        </p>
      </div>

      {mode === "daftar" && (
        <div className="f">
          <label htmlFor="nama">Nama</label>
          <input id="nama" className="in" value={nama} onChange={(e) => setNama(e.target.value)} autoComplete="name" required />
        </div>
      )}
      <div className="f">
        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          className="in"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />
      </div>
      <div className="f">
        <label htmlFor="password">Kata sandi</label>
        <input
          id="password"
          type="password"
          className="in"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete={mode === "masuk" ? "current-password" : "new-password"}
          minLength={6}
          required
        />
      </div>

      {error && (
        <p className="err-box" role="alert">
          {error}
        </p>
      )}
      {info && <p className="ok-box">{info}</p>}

      <button className="btn btn-primary" disabled={busy || !email || !password} aria-busy={busy}>
        {busy && <span className="spin" aria-hidden="true" />}
        {busy ? "Memproses…" : mode === "masuk" ? "Masuk" : "Daftar"}
      </button>
      <button
        type="button"
        className="btn-link"
        onClick={() => {
          setMode(mode === "masuk" ? "daftar" : "masuk");
          setError(null);
        }}
      >
        {mode === "masuk" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
      </button>

      <div className="demo-acc">
        Akun contoh (kata sandi <code>Anargya-Demo-2026</code>): <code>raka.pratama@anargya.example</code> (manajer),{" "}
        <code>fajar.nugroho@anargya.example</code> (kepala divisi Baterai), <code>dewi.lestari@anargya.example</code>{" "}
        (anggota Baterai). Daftar lengkap ada di README.
      </div>
    </form>
  );
}
