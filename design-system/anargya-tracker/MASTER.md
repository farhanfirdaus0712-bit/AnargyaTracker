# Anargya Tracker: Design System (MASTER)

Status: **implemented** in `src/app/globals.css` (tokens in `:root`) · 2 Dec 2026
Visual source: the Anargya ITS EV Team logo (two crossing waves, green and red) and the team's green jerseys with red trim.

## 1. Style direction

**Data-Dense Dashboard + clean-tech motorsport accents.**

- Base: *Data-Dense Dashboard* (ui-ux-pro-max `data-dense-dashboard`). The app is a work tracker: board, tables, KPIs. Information density beats decoration.
- Brand accent: the **"twin stripe"** motif, two thin green and red lines from the logo's two waves, set at a 12° diagonal for a sense of speed. Used only at edges: the top edge of the sidebar and header, the active-nav indicator, and the KPI bars.
- The **hazard stripe** (orange and black) stays, reserved for *Blocked* status only. It is a functional signal, not decoration.
- Sidebar = a dark-green "cockpit" (replacing the navy). The work surface stays light and flat.
- No database match for "motorsport" (search returned empty); the motorsport accents are general design guidance, not a dataset recommendation.

## 2. Color palette

### Brand (from the logo)
| Token | Hex | Use |
|---|---|---|
| `--brand-green` | `#1D3014` | Logo green. Primary-button hover, headers, brand text |
| `--brand-red` | `#A40605` | Logo red. Stripe accents and brand highlights only, **not** for status |
| `--brand-green-600` | `#245A30` | Primary button (jersey green). White on top: 8.1:1 |
| `--brand-red-bright` | `#E5372F` | Stripe/indicator on the dark sidebar (non-text, 4.4:1) |
| `--brand-live` | `#5FD37A` | "Live/sync" indicator on the sidebar |

### Light neutrals (subtle green tint, harmonizes with the brand)
| Token | Hex |
|---|---|
| `--bg` | `#F2F4F0` |
| `--surface` / `-2` / `-3` | `#FFFFFF` / `#F7F8F6` / `#E7EBE5` |
| `--ink` / `--ink-2` / `--muted` | `#111A0F` / `#2D3A2A` / `#566152` |
| `--line` / `--line-strong` | `#DDE2DA` / `#C3CBBF` |

### Sidebar (cockpit)
`--side #0B1409` · `--side-2 #122010` · `--side-hover #1A2E16` · `--side-active #22401C` · `--side-line #1F331B` · `--side-ink #B4C2AE`

### Status (keeps the existing semantics)
| Status | Text | Soft bg | Note |
|---|---|---|---|
| Success / Done | `#1F7A3D` | `#E3F2E6` | 4.6:1 |
| Warning / Submitted | `#8A5B00` | `#FFF4D6` | 5.4:1 |
| Error / Rejected | `#B3261E` | `#FDE8E6` | 5.6:1; always paired with text/icon |
| Info / In progress | `#1D5FC2` | `#E3EDFC` | 5.1:1 |
| To do | `#55634F` | `#E9EDE7` | 5.4:1 |
| Blocked | `#F76707` + hazard | `#FFEEDF` | unchanged |
| Focus ring | `#2F7DE0` | n/a | 4.1:1 against surface (≥3:1) |

### Dark mode (auto via `prefers-color-scheme`)
`--bg #0A0F09` · `--surface #121A10` · `--surface-2 #172215` · `--surface-3 #1F2C1C` · `--ink #E8EEE5` · `--muted #9AA894` · `--line #24331F`
Primary `#4FB868` (text on top `#06200D`, 6.9:1) · Red accent `#FF6B5E` · success `#5BC77A` · danger `#FF8A80` · warn `#F2C25C` · info `#78AEF5` · focus `#7CB5FF`.
All text pairs ≥4.5:1 (checked with a contrast script).

## 3. Typography
| Role | Font | Reason |
|---|---|---|
| Heading / display | **Saira Semi Condensed** 600–800 | Squarish and technical, close to the wide techno wordmark in the logo. Feels "motorsport" without losing legibility. |
| Body / UI | **IBM Plex Sans** 400–700 | Engineering heritage, very legible at 13–14px for dense tables and forms (pairing from ui-ux-pro-max "Developer Mono"). |
| Data / codes | **JetBrains Mono** 400–700 | Already in use; task IDs, CR codes, numbers (tabular). |

All loaded through `next/font/google` (self-hosted, no external requests at runtime).

Scale (px): `12 · 13 · 14 (body) · 16 · 20 · 26 · 34 · 48 (login display)`
Labels/crumbs: mono 10.5–11px, uppercase, tracking 0.14em.

## 4. Tokens (other)
- **Spacing** (4-pt, dense): `4 8 12 16 20 24 32 48`
- **Radius**: `--r-xs 4` (chip/badge) · `--r-sm 6` (button/input) · `--r 10` (card) · `--r-lg 14` (panel/modal). Slightly sharper than the current values, for a more precise look.
- **Shadow** (green-black tint): `sm`, `md`, `lg` (modal/toast)
- **Motion**: `--t-fast 150ms` · `--t-med 200ms` · `--t-slow 250ms`, ease-out `cubic-bezier(.2,.7,.2,1)`. `prefers-reduced-motion` turns all of it off.
- **Touch target**: minimum 40px desktop, 44px on mobile (<900px).

## 5. Brand assets (`/public/assets/brand/`)
| File | Use |
|---|---|
| `anargya-logo.png` / `.webp` | Full logo, transparent background (for light surfaces) |
| `anargya-logo-light.png` | Full logo, green turned white (sidebar/dark login) |
| `anargya-mark.png` / `-light.png` | Wave mark only (compact navbar, empty state) |
| `anargya-bg-1280.webp` / `-768.webp` | Grayscale team photo for the silhouette |
| `src/app/icon.png`, `apple-icon.png`, `favicon.ico` | Favicon from the mark on a white tile |

Alt text: **"Logo Anargya ITS EV Team"**.

## 6. Background silhouette rules
- Grayscale photo + a brand-green duotone through `mix-blend-mode: multiply/luminosity` over `--side`, opacity ~0.18–0.28, plus a gradient mask fading to the background.
- Only on: the brand side of the login (above the fold, `fetchpriority=high`) and a very faint (~0.08) strip in the dashboard page header.
- Never behind tables, forms, or the board.
- Text on top is always on a dark solid layer (≥ 80% `--side`); target ≥ 7:1.

## 7. Anti-patterns
- Red brand used as the error color (confusing): error is `#B3261E` and always carries text/icon.
- Purple/neon gradients, glassmorphism, animations > 300ms, parallax.
- Logo recolored beyond the official 2 colors (the light version only swaps green to white for dark backgrounds).
