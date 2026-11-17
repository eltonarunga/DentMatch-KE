# Technical Architecture

## 1. System Components

* **Frontend Client:** React 19 + Vite + Tailwind CSS v4 (`src/`). Handles role-guarded routing (`ProtectedRoute`), strict TypeScript domain models (`src/lib/types.ts`), and authenticated REST requests (`src/lib/api.ts`) with `SessionStore` (`src/lib/dataStore.ts`).
* **Backend API & Persistence (Current Runtime):** Express (`server.ts`) serving both `/api/*` REST endpoints and Vite dev middleware (or static `/dist` bundle in production). Data persists atomically to `.data/db.json` with HMAC-SHA256 signed bearer tokens (`SESSION_SECRET`).
* **Production Database Target:** Supabase PostgreSQL + Row Level Security (RLS) (`docs/02-SUPABASE_SCHEMA.sql`).
* **SMS/USSD Gateway:** Africa's Talking API (with configurable `ALLOW_DEMO_OTP` simulation fallback when credentials are absent).
* **Payments Gateway:** Safaricom Daraja API (Lipa Na M-Pesa STK Push + callback webhook `/api/mpesa/callback`).
* **Notifications Gateway:** WhatsApp deep-link handshake + SMS/WhatsApp notification triggers.

## 2. Runtime Architecture Diagram

```text
[ Mobile/Web Browser ]
        |
        v (HTTPS + Bearer JWT)
[ Frontend (React 19 / Vite) ] <--- ProtectedRoute + ApiService + SessionStore
        |
        v
[ Express Backend (server.ts) ]
   |- HMAC-SHA256 Auth & Role Guards (dentist vs clinic)
   |- Durable JSON Store (.data/db.json) -> Upgradeable to Supabase Postgres
   |- KMPDC Registry Verification Engine
   |- M-Pesa Daraja STK Push & Escrow State Machine
   |- Phone Privacy Masking (Kenya Data Protection Act 2019)
```

## 3. Core Data Entities

* **Dentists (`DentistRecord`):** Verified/pending KMPDC license, specialty, county/location, experience, KES daily locum & monthly permanent rates, equipment, uploaded documents, and visibility toggle.
* **Clinics (`ClinicRecord`):** Clinic name, location, phone, email, KMPDC facility ID, chair count, and equipment list.
* **Offers (`OfferRecord`):** Links a Clinic to a Dentist (`Pending`, `Countered`, `Accepted`, `Declined`) with optional counter-proposal details and escrow state (`None`, `Holding`, `Released`, `Refunded`).
* **M-Pesa Transactions (`MpesaTransactionRecord`):** Tracks `CheckoutRequestID`, status (`Pending`, `Completed`, `Failed`), amount, and `mpesaReceiptNumber`.

## 4. Security & Compliance

* **Authentication & Ownership:** Every mutation and private read requires a verified HMAC-SHA256 bearer token. Dentists can only edit their own profile/documents and respond to their own offers; clinics can only manage their own clinic profile, edit/withdraw their own offers, and release escrow on accepted shifts.
* **Input Allowlisting:** `PATCH` handlers explicitly allowlist editable fields and validate numeric ranges, file types/sizes (<= 5MB), and Kenyan phone formats (`+2547XXXXXXXX` / `+2541XXXXXXXX`).
* **Data Protection:** Practitioner phone numbers are stripped from `GET /api/dentists` and `GET /api/dentists/:id` responses unless the requester is the practitioner themselves or a clinic whose offer the practitioner has `Accepted`.

## 5. Third-Party Integration Paths

### 5.1 Safaricom Daraja (M-Pesa Escrow)
* **Flow:** Clinic initiates STK Push via `POST /api/mpesa/stkpush` -> polls `GET /api/mpesa/query/:checkoutRequestId` (or receives Daraja webhook on `POST /api/mpesa/callback`) -> creates offer with `escrowStatus: "Holding"` -> clinic releases funds via `POST /api/offers/:id/release-escrow` after shift completion.

### 5.2 Africa's Talking (Phone OTP)
* **Flow:** `POST /api/auth/otp/send` validates Kenyan phone format and records a 10-minute expiring OTP with attempt throttling -> `POST /api/auth/otp/verify` issues a signed 24-hour bearer token.
