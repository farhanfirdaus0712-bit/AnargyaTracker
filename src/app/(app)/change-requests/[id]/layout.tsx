import type { Metadata } from "next";

// Hanya title tab; halamannya client component sehingga metadata ditaruh di sini.
export const metadata: Metadata = { title: "Detail change request" };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
