# DentMatch KE — Design System (`design.md`)

**Version:** 2.0  
**Theme Architecture:** Dual-Mode (Light & Dark) · Grayscale Base + Electric Blue Accent  
**Target Environment:** Mobile-first Kenyan clinical marketplace (375px Android viewports on 3G networks up to 1440px+ desktop)

---

## 1. Design Philosophy

DentMatch KE serves licensed dental surgeons and hiring clinics in Kenya. The interface replaces generic SaaS clutter with **"WhatsApp meets LinkedIn" clinical precision**:

1. **High-Contrast Legibility Outdoors & On Shift:** Designed around pure white (`#FFFFFF`), obsidian (`#111111`), neutral slate (`#6B7280`), and crisp hairline dividers (`#E5E7EB`) so rates, KMPDC license numbers, and offer terms remain effortless to scan under bright clinic lighting or late-night review in dark mode.
2. **Low-Data & Mobile-First Ergonomics:** Zero heavy raster hero bloat, minimal DOM nesting, zero-dependency SVG/font icon system, and **44px minimum touch targets** across every button, link, checkbox, and navigation control.
3. **Kenyan Clinical Localization:** All compensation renders in `KES` with aligned tabular numerals (`tabular-nums`), phone fields anchor `+254`, trust badges anchor KMPDC verification, and post-acceptance handshakes prioritize Safaricom Lipa Na M-Pesa escrow and WhatsApp.
4. **Single-Elevation Discipline:** Structural hierarchy comes from surface contrast and crisp `1px` hairline borders rather than heavy drop shadows or nested card stacks.

---

## 2. Color System (60-30-10 Rule)

### Base Grayscale & Electric Blue Tokens

| Role | Semantic Token | Light Mode | Dark Mode | Usage |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Canvas (60%)** | `--dm-surface` / `bg-surface` | `#FFFFFF` | `#111111` | Root viewport canvas, page background |
| **Card / Elevated Surface** | `--dm-surface-card` / `bg-surface-card` | `#FFFFFF` | `#161618` | Primary cards, modals, sheets (always paired with `border-outline-variant`) |
| **Subtle Surface (30%)** | `--dm-surface-subtle` / `bg-surface-subtle` | `#F9FAFB` | `#18181B` | Section bands, form inputs, summary wells |
| **Interactive Surface** | `--dm-surface-muted` / `bg-surface-muted` | `#F3F4F6` | `#1F1F23` | Secondary controls, subtle chips, hover containers |
| **Hover / Active Surface** | `--dm-surface-hover` / `bg-surface-hover` | `#E5E7EB` | `#27272A` | Hover states, pressed buttons, progress tracks |
| **Primary Ink** | `--dm-ink` / `text-ink` | `#111111` | `#FFFFFF` | Headings, primary labels, rates, active titles |
| **Secondary / Muted Ink** | `--dm-ink-muted` / `text-ink-muted` | `#6B7280` | `#9CA3AF` | Descriptions, metadata captions, secondary nav |
| **Tertiary / Placeholder Ink** | `--dm-ink-subtle` / `text-ink-subtle` | `#6B7280` | `#6B7280` | Placeholders, disabled controls, subtle timestamps |
| **Hairline Border** | `--dm-border` / `border-outline-variant` | `#E5E7EB` | `#27272A` | Card edges, table/list dividers, top/bottom bars |
| **Strong Input Border** | `--dm-border-strong` / `border-outline` | `#D1D5DB` | `#3F3F46` | Form inputs, focused borders, interactive outlines |
| **Primary Accent (10%)** | `--dm-accent` / `bg-primary` | `#2563EB` | `#2563EB` | Primary CTAs, active toggles, brand emblem, progress bars |
| **Primary Accent Hover** | `--dm-accent-hover` / `hover:bg-primary-hover` | `#1D4ED8` | `#1D4ED8` | Hover/active state on `#2563EB` filled buttons |
| **Primary Accent Ink** | `--dm-accent-ink` / `text-primary-ink` | `#2563EB` | `#60A5FA` | Text links, icons on canvas (`>= 4.5:1` WCAG AA contrast in both modes) |
| **Primary Tint Surface** | `--dm-accent-tint` / `bg-primary-tint` | `#EFF6FF` | `#172554` | Active role selection, highlighted notice panels |
| **Primary Tint Ink** | `--dm-accent-tint-ink` / `text-primary-tint-ink` | `#1D4ED8` | `#93C5FD` | Text/icons inside `--dm-accent-tint` containers |

### Clinical & Escrow Semantic Status Tokens

Status colors appear strictly for data states (KMPDC verification, M-Pesa escrow state, offer disposition, validation alerts) and are always paired with clear text or icons:

| State | Usage | Light Surface / Text / Border | Dark Surface / Text / Border |
| :--- | :--- | :--- | :--- |
| **Verified / Accepted / Escrow** | KMPDC verified, Accepted offer, Holding/Released escrow | `#F0FDF4` / `#15803D` / `#BBF7D0` | `#052E16` / `#86EFAC` / `#166534` |
| **Pending / Countered** | Counter-offer, Pending manual KMPDC review | `#FFFBEB` / `#B45309` / `#FDE68A` | `#451A03` / `#FCD34D` / `#92400E` |
| **Error / Declined** | Validation error, Invalid license, Declined offer | `#FEF2F2` / `#B91C1C` / `#FECACA` | `#450A0A` / `#FCA5A5` / `#991B1B` |
| **WhatsApp Handshake** | Post-acceptance direct clinic/dentist outreach | `#16A34A` fill (`#FFFFFF` text) | `#16A34A` fill (`#FFFFFF` text) |

---

## 3. Typography & Optical Rules

### Font Stack
- **Display & Headings:** `'Manrope', system-ui, sans-serif` — Tight tracking (`-0.025em`) for authoritative clinical headlines.
- **Body & UI Controls:** `'Plus Jakarta Sans', system-ui, sans-serif` — Clean geometric legibility down to `12px` captions on mid-range mobile screens.
- **Clinical Identifiers & Currency:** `'JetBrains Mono', ui-monospace, monospace` + `font-variant-numeric: tabular-nums` — Applied to `KES` daily/monthly rates, KMPDC license numbers (`A4930`, `FAC-89302`), phone numbers (`+254`), and countdown timers so values never jitter.

### Type Scale

| Utility Class | Size / Line Height | Weight | Tracking | Usage |
| :--- | :--- | :--- | :--- | :--- |
| `.text-display-lg` | `clamp(2.125rem, 4vw, 3.25rem)` / `1.12` | `800` | `-0.03em` | Hero propositions (uses `text-wrap: balance`) |
| `.text-headline-lg` | `28px` / `34px` | `700` | `-0.025em` | Page titles |
| `.text-headline-md` | `22px` / `28px` | `700` | `-0.02em` | Section headers |
| `.text-headline-sm` | `18px` / `24px` | `700` | `-0.015em` | Card headings & top-bar wordmark |
| `.text-body-lg` | `16px` / `24px` | `400` | `0em` | Hero lead paragraphs |
| `.text-body-md` | `14px` / `20px` | `400` | `0em` | Standard body copy & inputs |
| `.text-label-md` | `12px` / `16px` | `600` | `0.01em` | Form labels, nav items, metadata |

### Dark Mode Optical Compensation
- Light text on `#111111` spreads perceptually more than dark text on `#FFFFFF`. In `.dark`, body tracking relaxes slightly (`+0.005em`) and font smoothing uses `antialiased` to keep white `#FFFFFF` copy razor-sharp.

---

## 4. Layout, Spacing & Elevation

### Grid & Containers
- **Mobile Viewport (375px–639px):** `16px` horizontal padding (`px-4`), single-column stacked cards, `pb-24` bottom clearance when bottom nav is active.
- **Desktop Viewport (1024px+):** `max-w-7xl` for directory/dashboard views, `max-w-5xl` for offer authoring, `max-w-4xl` for profiles/legal, `max-w-lg` centered flow for phone OTP authentication.
- **Sticky Chrome Budget:** Sticky header height stays `56px–64px` (`h-14` / `h-16`) and mobile bottom tab bar stays `64px` (`h-16 + env(safe-area-inset-bottom)`), leaving >85% of viewport height open for content.

### Radius & Surface Hierarchy
- **Cards & Dialogs:** `rounded-2xl` (`16px`), `border border-outline-variant`, `bg-surface-card`. No nested card-inside-card boxes with shadows; inner sections use `bg-surface-subtle` with `rounded-xl` (`12px`) and `1px` borders.
- **Inputs & Buttons:** `rounded-xl` (`12px`), `min-h-[44px]` (`48px` for primary submit CTAs).
- **Tags & Filter Chips:** Use crisp `rounded-md` (`6px`) tags for equipment/filters and **unboxed inline metadata (`·` separated)** for practitioner/offer attributes instead of decorative pill clutter.

---

## 5. Core Components

### 1. Top Navigation Header (3-Zone Contract)
- **Left:** `28px` Electric Blue (`#2563EB`) rounded-lg medical emblem + `DentMatch KE` wordmark (`text-ink`). No location/subtitle chips attached to the logo.
- **Center/Right:** Maximum 2–3 route links (`whitespace-nowrap shrink-0`), primary portal CTA (`#2563EB` fill or subtle outline), and compact `44x44px` Light/Dark Theme Toggle button.
- **Surface:** `bg-surface/90 backdrop-blur-md border-b border-outline-variant sticky top-0 z-50`.

### 2. Primary & Secondary Buttons
- **Primary Action:** `bg-primary hover:bg-primary-hover text-white font-semibold rounded-xl min-h-[44px] transition-colors active:scale-[0.98]`.
- **Secondary Action:** `bg-surface-card hover:bg-surface-muted text-ink border border-outline-variant font-semibold rounded-xl min-h-[44px] transition-colors`.
- **Ghost / Quiet Action:** `text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl min-h-[44px]`.
- **Destructive Action:** `text-status-error hover:bg-status-error-bg border border-outline-variant rounded-xl min-h-[44px]`.

### 3. Form Inputs & Focus Rings
- **Surface:** `bg-surface-subtle border border-outline rounded-xl text-ink placeholder:text-ink-subtle`.
- **Focus:** `focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none`.
- **Prefix Adornments:** `+254` or `KES` in `font-mono font-semibold text-primary-ink`.

### 4. Mobile Bottom Navigation (Authenticated Views)
- Shown `< md` (`md:hidden`) on `/dashboard`, `/profile/dentist`, `/browse`, and `/profile/clinic`.
- Two crisp destinations with `min-h-[44px]`: active destination uses `text-primary-ink font-semibold` with filled Material Symbol; inactive uses `text-ink-muted`.

### 5. Theme Switcher Architecture
- Persists preference under `localStorage['dentmatch-theme']` (`'light' | 'dark' | 'system'`), defaults to `'light'` or system preference cleanly, and applies `.dark` to `document.documentElement` via an anti-FOUC inline `<head>` script prior to React hydration.
- Updates `<meta name="theme-color">` dynamically (`#FFFFFF` in light mode, `#111111` in dark mode) for native Android Chrome status-bar integration.

---

## 6. Anti-Patterns Strictly Prohibited

1. **No Decorative Pill Sandwiches:** Never wrap every static label, count, or subtitle in `rounded-full` colored pills; prefer clean unboxed text separated by `·`.
2. **No Hardcoded Light-Only Utilities:** Never use raw `bg-white`, `bg-black/60` mismatches, or `text-slate-*` without semantic tokens or `dark:` pairs.
3. **No Vertical `border-l-4` or Thick Accent Bars** next to headings.
4. **No Fake Telemetry, Pulse Dots, or AI Chat Chrome:** Keep status indicators grounded in real KMPDC/M-Pesa/API state.
5. **Respect `prefers-reduced-motion`:** Transitions collapse cleanly when reduced motion is enabled.
