# DentMatch KE - MVP Build & Deployment Tasks

## Completed Milestones
- [x] **Brand & Assets:** SVG favicon (`/public/favicon.svg`), web manifest (`/public/site.webmanifest`), search crawler rules (`/public/robots.txt`), and `/public/sitemap.xml`.
- [x] **SEO & Social Cards:** Clean meta tags, OpenGraph, Twitter Cards, and Schema.org `WebApplication` structured data in `index.html`.
- [x] **Strict TypeScript & Shared Domain Models:** Enabled `"strict": true`, installed `@types/react` and `@types/react-dom`, unified types in `src/lib/types.ts`, and removed client-side secret definitions from `vite.config.ts`.
- [x] **Full-Stack Express API & Persistence:** Express server (`server.ts`) backed by atomic JSON persistence (`.data/db.json`), signed HMAC-SHA256 bearer auth, role/ownership guards, allowlisted `PATCH` updates, and phone masking per Kenya Data Protection Act (2019).
- [x] **Container & Deployment Pipeline:** Multi-stage production `Dockerfile`, `.dockerignore`, dynamic PORT binding, graceful shutdown hooks, and static asset caching.
- [x] **KMPDC Verification Engine:** Official registry lookup (`A4930`, `B8304`, `C5921`, `D1042`, `E7719`) with honest `Pending Manual Review` status for unrecognized format-valid licenses.
- [x] **Safaricom Lipa Na M-Pesa Escrow:** Tracked STK Push transactions, query verification, Daraja callback handler (`/api/mpesa/callback`), and post-shift escrow release (`POST /api/offers/:id/release-escrow`).
- [x] **Contract Handshake & WhatsApp Engine:** Binding offer builder with configurable shift dates, counter-rate negotiation modal, and dynamic WhatsApp confirmation links.
- [x] **Dentist Onboarding & Profile:** 3-step wizard wired to authenticated user sessions, certificate metadata upload (`POST /api/dentists/:id/documents`), and visibility toggle.
- [x] **Talent Browser:** Multi-parameter filtering for clinics by specialty, county, and equipment with accessible CV modal (`Escape` / `role="dialog"`).

## Next Stage (Post-MVP Production Integrations)
- [ ] Connect Supabase PostgreSQL + RLS (`docs/02-SUPABASE_SCHEMA.sql`) for multi-instance cloud persistence.
- [ ] Connect production Africa's Talking API keys (`AFRICASTALKING_API_KEY`) and set `ALLOW_DEMO_OTP=false`.
- [ ] Connect production Safaricom Daraja consumer key/secret for live STK Push and B2C escrow disbursements.
