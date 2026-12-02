import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans, JetBrains_Mono, Saira_Semi_Condensed } from "next/font/google";
import "./globals.css";

const head = Saira_Semi_Condensed({ variable: "--font-head", subsets: ["latin"], weight: ["600", "700", "800"] });
const ui = IBM_Plex_Sans({ variable: "--font-ui", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = JetBrains_Mono({ variable: "--font-mono", subsets: ["latin"], weight: ["400", "500", "600", "700"] });

export const metadata: Metadata = {
  title: { default: "Anargya Tracker", template: "%s · Anargya Tracker" },
  description: "Koordinasi pekerjaan lintas divisi Anargya ITS EV Team.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${head.variable} ${ui.variable} ${mono.variable}`}>
      <body>
        <div className="demo-banner" role="note">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M12 8v5M12 16v.5" />
          </svg>
          <span>Data contoh — bukan data teknis asli Anargya.</span>
        </div>
        {children}
      </body>
    </html>
  );
}
