import Image from "next/image";

export const LOGO_ALT = "Logo Anargya ITS EV Team";

// Ukuran asli file di /public/assets/brand, dipakai untuk menjaga rasio aspek.
const MARK = { w: 430, h: 123 };
const FULL = { w: 430, h: 226 };

/** Gelombang Anargya saja; untuk navbar/sidebar dan state kosong. */
export function BrandMark({ width = 44, tone = "light", decorative = false }: { width?: number; tone?: "light" | "dark"; decorative?: boolean }) {
  return (
    <Image
      className="brand-mark"
      src={tone === "light" ? "/assets/brand/anargya-mark-light.png" : "/assets/brand/anargya-mark.png"}
      width={width}
      height={Math.round((width * MARK.h) / MARK.w)}
      alt={decorative ? "" : LOGO_ALT}
    />
  );
}

/** Logo lengkap (gelombang + wordmark); untuk halaman login. */
export function BrandLogo({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  return (
    <Image
      className={className}
      src={tone === "light" ? "/assets/brand/anargya-logo-light.png" : "/assets/brand/anargya-logo.png"}
      width={FULL.w}
      height={FULL.h}
      alt={LOGO_ALT}
      sizes="240px"
      loading="eager"
      fetchPriority="high"
    />
  );
}
