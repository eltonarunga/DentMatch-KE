# DentMatch KE 🇰🇪

**Kenya's First Reverse-Recruitment & Contract Escrow Platform for Dental Professionals**

[![License: MIT](https://img.shields.io/badge/License-MIT-teal.svg)](https://opensource.org/licenses/MIT)
[![KMPDC Verified](https://img.shields.io/badge/KMPDC-Registry_Verified-006A60.svg)](https://kmpdc.go.ke)
[![M-Pesa Daraja](https://img.shields.io/badge/Safaricom-Lipa_Na_M--Pesa-008080.svg)](https://developer.safaricom.co.ke)
[![Node.js](https://img.shields.io/badge/Node.js-20_LTS-003178.svg)](https://nodejs.org)
[![Vite + React](https://img.shields.io/badge/Frontend-React_19_+_Vite-0D47A1.svg)](https://vitejs.dev)

---

## 🌟 The Vision

Kenya faces a critical shortage of dental surgeons, with approximately 800 to 1,300 registered dentists serving a population of over 54 million. The legacy hiring model is fragmented, slow, and dependent on informal word-of-mouth.

**DentMatch KE** flips the script through **Reverse Recruitment**:
1. **Accredited Dental Specialists** publish verified profiles detailing their clinical skills, preferred equipment, and salary expectations (KES/day for locums, KES/month for permanent contracts).
2. **Licensed Dental Clinics** browse this pool of verified talent and dispatch binding offers directly to candidates.
3. **Safaricom Lipa Na M-Pesa Escrow** secures locum shifts in advance (`Holding` until shift completion, then `Released` by the clinic or `Refunded` if declined).
4. **Instant WhatsApp Handshake**: Accepting an offer unlocks direct clinic-practitioner coordination via a pre-filled WhatsApp consultation link.

---

## 🚀 Key Features

* **KMPDC Verification Engine**: Registry lookup against seeded Kenya Medical Practitioners and Dentists Council records (`A4930`, `B8304`, `C5921`, `D1042`, `E7719`), flagging unrecognized format-valid licenses as `Pending Manual Review`.
* **Signed Session Auth & Role Isolation**: HMAC-SHA256 bearer sessions issued via Kenyan Phone OTP (`+254` / `07XX` / `01XX`), enforcing role-based route and API ownership checks.
* **Kenyan Data Protection Act (2019) Privacy**: Practitioner phone numbers stay masked in directory listings until an offer is accepted by the practitioner.
* **Safaricom Lipa Na M-Pesa Escrow**: STK Push simulation with tracked `CheckoutRequestID` queries, callback webhook handler, and post-shift escrow release.
* **Low-Data & Mobile-First**: Tailored for Kenyan 3G networks and mid-range Android smartphones with minimum 44px touch targets.
* **Localized Market Rate Benchmarks**: Transparent salary and daily locum rate intelligence for Nairobi (Kilimani, Westlands), Mombasa, Kisumu, Nakuru, and Eldoret.

---

## 🏗️ Architecture & Tech Stack

```
dentmatch-ke/
├── public/                 # Static assets (favicon.svg, site.webmanifest, robots.txt, sitemap.xml)
├── src/                    # React 19 + TypeScript (strict) Frontend
│   ├── components/         # Reusable UI components (AppHeader, ThemeToggle, Footer, ScrollToTop)
│   ├── lib/                # types.ts (Domain models), api.ts (REST client), dataStore.ts (SessionStore), theme.ts
│   ├── pages/              # Route pages (Landing, Login, TalentBrowser, DentistOnboarding,
│   │                       # SendOffer, ReviewOffer, DentistDashboard, DentistProfile, ClinicProfile, Legal)
│   ├── App.tsx             # Role-guarded React Router configuration
│   ├── index.css           # Tailwind CSS v4 dual-mode design system (#111111/#6B7280/#E5E7EB/#FFFFFF + #2563EB)
│   └── main.tsx            # React application entry point
├── design.md               # DentMatch KE dual-mode (Light/Dark) design system specification
├── server.ts               # Express API + durable JSON store (.data/db.json) + Vite dev middleware
├── docs/                   # Technical documentation & production Supabase schema
├── Dockerfile              # Production multi-stage Alpine container
└── metadata.json           # Application descriptor
```

---

## ⚡ Getting Started

### Prerequisites
- Node.js 18+ (Node 20 LTS recommended)
- npm

### Local Development
```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (required for Firebase Auth)
cp .env.example .env
# Fill VITE_FIREBASE_* and FIREBASE_PROJECT_ID. Never commit .env or API keys.

# 3. Start full-stack development server (Express API + Vite)
npm run dev
```

The application starts on `http://localhost:3000`. The API uses PostgreSQL through Drizzle ORM. Firebase client settings must come from `VITE_FIREBASE_*` environment variables.

### Verification & Production Build
```bash
# Strict TypeScript check
npm run lint

# Compile client assets and bundle server.ts with esbuild
npm run build

# Start production server
npm start
```

---

## 🐳 Docker Deployment

```bash
docker build -t dentmatch-ke:latest .
docker run -p 3000:3000 -e NODE_ENV=production -e SESSION_SECRET=replace-with-strong-secret dentmatch-ke:latest
```

---

## 🧪 Demo & Testing Credentials

When `AFRICASTALKING_API_KEY` is unset and `ALLOW_DEMO_OTP` is not `"false"`, the platform runs in demo simulation mode:

| Scenario | Credentials / Input | Expected Result |
| :--- | :--- | :--- |
| **Dentist OTP Login** | Phone: `0712345678`<br>Code: `7788` | Signed session for Dr. David Omondi (`dentist-842`) |
| **Clinic OTP Login** | Phone: `0700000000`<br>Code: `7788` | Signed session for Smilecare Dental Clinic (`clinic-1`) |
| **KMPDC Verification** | License: `A4930`, `B8304`, `C5921`, `D1042`, `E7719` | Verified KMPDC registry record |
| **M-Pesa STK Push** | Any valid Kenyan phone (`07XX` / `01XX`) | Creates tracked checkout request and moves locum funds to `Holding` escrow |
| **Health Check** | `GET /api/health` | Returns uptime, memory metrics, environment, and dataset statistics |

---

## ⚖️ Regulatory & Legal Compliance

* **Kenya Medical Practitioners and Dentists Council (KMPDC)**: Offers and verification workflows align with CAP 253, Laws of Kenya.
* **Kenyan Data Protection Act (2019)**: Practitioner phone numbers remain redacted from clinic directory queries until explicit offer acceptance.
* **Kenya Dental Association (KDA)**: Benchmark locum and permanent rates reflect Kenyan market guidance.

---

## 📄 License
Released under the MIT License. Built for the Kenyan dental community.
