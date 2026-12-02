# SSR Bullion — Brand Guidelines (`Modern Precious-Metals Atelier`)

## 1. Visual Identity & Aesthetic World
**Obsidian & Warm Alabaster Hybrid**:
- **Navigation, Vault Rail & Hero Telemetry (`Obsidian`)**: Deep vault obsidian (`#0B101B` -> `#111827`) with subtle brushed-brass hairline borders (`rgba(212, 168, 83, 0.24)`) and luminous 24K bullion gold (`#E6B85C` / `#C59B38`) active indicators.
- **Operational Work Surfaces (`Warm Alabaster`)**: Glare-free warm alabaster (`#FAF8F4`) canvas with elevated crisp ivory cards (`#FFFFFF`), refined warm stone hairline borders (`#E6E1D6`), and deep obsidian ink (`#0F172A`) for effortless multi-hour data entry and photography comparison.

## 2. Typography
- **Display / Section Headings**: `Sora` (600–700, tight `-0.025em` tracking)
- **UI Body & Tables**: `Inter` (`14px` base, `1.5` line-height, high readability)
- **Telemetry / Weights / HUID / Job Refs**: `JetBrains Mono` with `font-variant-numeric: tabular-nums`

## 3. Color Palette
| Token Role | Hex | Usage |
|---|---|---|
| Vault Obsidian | `#0B101B` | Sidebar rail, hero showcase, 3D backdrop, primary CTA |
| Obsidian Elevated | `#141C2B` | Nav hover states, terminal status strips |
| Warm Alabaster Canvas | `#FAF8F4` | Main scrollable background |
| Elevated Card Surface | `#FFFFFF` | Data cards, forms, modals, tables |
| Warm Hairline Border | `#E6E1D6` | Card outlines, dividers, table rules |
| Bullion Gold (Primary Accent) | `#B68324` | High-contrast accessible gold text/icons on light surfaces |
| Champagne Gold (On Dark) | `#F3D382` | Active icons, highlights, and 3D sheen on obsidian |
| Emerald Verified | `#059669` | Cloud synced, XRF pass, AI visual match pass |
| Crimson Alert | `#DC2626` | Custody mismatch, validation errors, sync failures |

## 4. Brand Mark & Motion Grammar
- Geometric faceted **SSR Bullion Ingot & Assay Seal** (`assets/logo.svg` + interactive 3D WebGL gold ingot in `js/bullion-3d.js`).
- Single cohesive exponential ease-out (`cubic-bezier(0.16, 1, 0.3, 1)`), staggered reveal only when entering views, zero jarring bounce, full `prefers-reduced-motion` compliance.
