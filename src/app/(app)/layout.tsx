import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { DataProvider } from "@/components/DataProvider";
import { ToastProvider } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await supabaseServer();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("profiles")
    .select("id, nama, email, divisi_id, peran")
    .eq("id", user.id)
    .maybeSingle();

  const me: Profile = data ?? {
    id: user.id,
    nama: (user.user_metadata?.nama as string) ?? user.email ?? "Pengguna",
    email: user.email ?? null,
    divisi_id: null,
    peran: "anggota",
  };

  return (
    <ToastProvider>
      <DataProvider me={me}>
        <AppShell>{children}</AppShell>
      </DataProvider>
    </ToastProvider>
  );
}
