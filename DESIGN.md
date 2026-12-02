# DESIGN.md — SSR Bullion Atelier Design System

## Design Direction & Mode
- **Surface Mode**: `Operate` (Primary Lab Console) + `Experience` (Sign-In Visual Chamber & 3D Ingot Showcase)
- **Visual World**: **Obsidian & Warm Alabaster Hybrid (Modern Precious-Metals Atelier)**
  - Deep vault-obsidian navigation rail, banner chambers, and primary CTAs (`#070B12` -> `#0B101B` -> `#141C2B`)
  - Bright, glare-free warm alabaster canvas (`#FAF8F4`) with crisp white elevated cards (`#FFFFFF`) and warm stone hairline borders (`#E8E1D3`)
  - High-contrast bullion gold (`#B68324` on light, `#F3D382` / `#FCEAB8` on obsidian)

## Typography
- **Display / Headings**: `Sora` (`600`, `700`, `800`), tight negative tracking (`-0.025em`)
- **Body / Controls**: `Inter` (`400`, `500`, `600`, `700`), `14px` base
- **Tabular Telemetry / Weights / HUID / Dockets**: `JetBrains Mono` with `font-variant-numeric: tabular-nums`
- **Invoice Seal Display**: `Cinzel` preserved for print tax invoice header fidelity

## Color Tokens (`assets/design-tokens.css` & `index.html`)
- `--bg-canvas`: `#FAF8F4` (`surface`)
- `--bg-subtle`: `#F4F0E8` (`surface-container-low`)
- `--bg-card`: `#FFFFFF` (`surface-container-lowest`)
- `--border-hairline`: `#E8E1D3` (`surface-container`)
- `--bg-rail`: `#0B101B` (`primary-container`)
- `--bg-rail-elevated`: `#141C2B` (`inverse-surface`)
- `--text-primary`: `#0B101B` (`on-surface`)
- `--text-gold`: `#B68324` (`secondary`)
- `--text-gold-bright`: `#F3D382` (`secondary-fixed`)

## Motion, 3D & Telemetry
- Exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`), disabled gracefully under `prefers-reduced-motion: reduce`.
- Interactive Three.js gold ingot centerpiece (`js/bullion-3d.js`) with clamped DPR (`[1, 2]`), ACESFilmicToneMapping, and purity preset toggle (`24K`, `22K`, `18K`).
- Passive DOM-synced Chart.js analytics (`js/dashboard-charts.js`) for 7-stage pipeline throughput and fineness mix.

## Print & Feature Invariants
- Zero functional changes to `js/app.js`, `js/supabase-client.js`, camera/QR scanning, or QZ Tray TSPL printing.
- Print stylesheets in `css/styles.css` (`210mm x 17.9cm` invoice with `3.8cm` letterhead reserve and `76mm` thermal intake slip) remain untouched.
