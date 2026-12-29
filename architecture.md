# Technical Architecture

## 1. System Components

* **Frontend:** React 19 + Vite + Tailwind CSS v4. Firebase Google sign-in uses `VITE_FIREBASE_*` environment variables.
* **API:** Express in `server.ts`. Firebase Admin verifies ID tokens with `FIREBASE_PROJECT_ID`.
* **Database:** PostgreSQL through Drizzle ORM. Schema, RLS, seed, and backup live under `src/db/`.
* **Matching:** Deterministic ranking plus optional Gemini rerank through `@google/genai`.
* **Payments:** Safaricom Daraja STK Push, query, and callback webhook.
* **Identity documents:** KMPDC registry lookup and dentist credential records.

## 2. Runtime Diagram

```text
[ Browser ]
    |
    v
[ React SPA ]
    |
    v  Authorization: Bearer <Firebase ID token>
[ Express API ]
    |- Firebase Auth verification
    |- Role and ownership checks
    |- Zod validation and rate limits
    |- PostgreSQL + RLS session settings
    |- Deterministic / Gemini matching
    |- Daraja STK Push and idempotent callbacks
```

## 3. Core Data Entities

* `users`, `dentists`, `clinics`
* `kmpdc_registry`, `credentials`, `dentist_documents`
* `jobs`, `job_applications`, `matches`
* `offers`, `offer_messages`
* `mpesa_transactions`, `payment_events`
* `audit_logs`

See `docs/10-DATABASE.md` for the PostgreSQL decision and `docs/11-DATABASE-RUNBOOK.md` for backup and rollback.

## 4. Security

* Secrets stay in environment variables. Firebase and Daraja values are not committed.
* Dentists and clinics can mutate only their own records.
* Phone numbers stay masked until an offer is accepted.
* Daraja callbacks require `SAFARICOM_CALLBACK_TOKEN` in production and ignore duplicate payloads.
* Gemini receives marketplace attributes only. Phone numbers and license files are excluded.

## 5. Matching Flow

1. A clinic creates a job with `POST /api/jobs`.
2. A dentist may apply with `POST /api/jobs/:id/apply`.
3. The clinic ranks candidates with `POST /api/jobs/:id/matches`.
4. The API scores visible available dentists, then asks Gemini to rerank when `GEMINI_API_KEY` is set.
5. If Gemini times out or fails, the deterministic ranking is stored.

## 6. Payments Flow

1. Clinic starts `POST /api/mpesa/stkpush`.
2. With Daraja credentials, the API calls Safaricom and stores the returned `CheckoutRequestID`.
3. Safaricom posts to `POST /api/mpesa/callback`.
4. The callback is token-checked, hashed, and applied once.
5. A completed transaction can fund locum escrow on `POST /api/offers`.

## 7. Deployment Notes

The current Vercel project serves the Vite frontend. The Express API needs a Node host, PostgreSQL, and the environment variables in `.env.example`. Production schema changes must follow the backup-first runbook.
