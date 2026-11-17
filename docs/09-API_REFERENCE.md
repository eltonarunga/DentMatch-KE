# DentMatch KE - REST API Reference

The DentMatch KE backend (`server.ts`) provides an Express REST API with HMAC-SHA256 bearer authentication, durable JSON storage (`.data/db.json`), KMPDC verification, reverse-recruitment offers, and Safaricom Lipa Na M-Pesa STK Push escrow tracking.

> **Authentication Header:** Protected endpoints require `Authorization: Bearer <token>` issued by `POST /api/auth/otp/verify`.

---

## 1. System & Health

### `GET /api/health`
Returns service uptime, memory metrics, environment, demo OTP mode flag, and dataset statistics.

### `GET /api/info`
Returns platform metadata, capabilities, supported Kenyan counties, and feature list.

---

## 2. KMPDC Official Registry Verification

### `GET /api/kmpdc/verify/:licenseNumber`
Queries the seeded KMPDC registry (`A4930`, `B8304`, `C5921`, `D1042`, `E7719`) or validates license format (`^[A-Z][0-9]{4,5}$`).
- Registry match: `verified: true`, `verificationSource: "KMPDC_REGISTRY"`.
- Format-valid non-seeded ID: `verified: false`, `formatValid: true`, `verificationSource: "FORMAT_CHECK"` (profile flagged `Pending Manual Review`).
- Invalid format: `404 Not Found`.

---

## 3. Phone OTP Authentication

### `POST /api/auth/otp/send`
Validates a Kenyan phone number (`+2547XXXXXXXX` / `+2541XXXXXXXX` / `07XX` / `01XX`) and issues a 10-minute expiring 4-digit OTP.

**Request Body:**
```json
{
  "phone": "0712345678",
  "role": "dentist"
}
```

### `POST /api/auth/otp/verify`
Verifies the OTP (enforcing expiry and max 5 attempts) and returns a signed 24-hour bearer token, `isNewUser` flag, and user profile.

### `GET /api/auth/me` *(Auth Required)*
Validates the bearer token and returns the active dentist or clinic user profile.

---

## 4. Dentists Talent Marketplace

### `GET /api/dentists` *(Optional Auth)*
Lists visible practitioners (`isVisible !== false`). Supports `specialty`, `location`, and `search` query params. Practitioner `phone` is masked unless requested by the dentist themselves or a clinic with an `Accepted` offer.

### `GET /api/dentists/:id` *(Optional Auth)*
Fetches a single practitioner profile with the same phone-privacy masking.

### `PATCH /api/dentists/:id` *(Auth Required: `dentist`, Owner Only)*
Updates allowlisted profile fields (`name`, `specialty`, `location`, `experience`, `bio`, `status`, `isVisible`, `locumDailyRate`, `permanentMonthlyRate`, `equipment`, `education`, `license`).

### `POST /api/dentists/:id/documents` *(Auth Required: `dentist`, Owner Only)*
Validates and attaches credential document metadata (`name`, `type`, `sizeBytes <= 5MB`, `.pdf/.jpg/.png`) to the dentist profile.

---

## 5. Clinic Profile

### `GET /api/clinics/me` *(Auth Required: `clinic`)*
Returns the authenticated clinic's profile.

### `PATCH /api/clinics/me` *(Auth Required: `clinic`)*
Updates allowlisted clinic fields (`name`, `location`, `phone`, `email`, `kmpdc`, `chairs`, `equipment`).

---

## 6. Reverse-Recruitment Offers Engine

### `GET /api/offers` *(Auth Required)*
Returns offers scoped strictly to the authenticated dentist (`dentistId`) or clinic (`clinicId`). Optional `status` query filter.

### `GET /api/offers/:id` *(Auth Required: Participant Only)*
Returns a single offer if owned by the authenticated clinic or addressed to the authenticated dentist.

### `POST /api/offers` *(Auth Required: `clinic`)*
Creates and dispatches a binding locum or permanent offer. If `enableEscrow` is true for a locum offer and `mpesaCheckoutRequestId` is supplied, validates that the M-Pesa transaction is `Completed` before setting `escrowStatus: "Holding"`.

### `PATCH /api/offers/:id` *(Auth Required: `clinic`, Owner Only)*
Edits `salaryValue`, `dates`, or `additionalNotes` on `Pending` or `Countered` offers.

### `DELETE /api/offers/:id` *(Auth Required: `clinic`, Owner Only)*
Deletes/withdraws an offer owned by the authenticated clinic.

### `PATCH /api/offers/:id/status` *(Auth Required: `dentist`, Recipient Only)*
Accepts (`"Accepted"`) or declines (`"Declined"`) an offer. Accepting keeps `Holding` escrow secured until shift completion; declining transitions `Holding` escrow to `"Refunded"`.

### `POST /api/offers/:id/release-escrow` *(Auth Required: `clinic`, Owner Only)*
Releases `"Holding"` escrow funds to `"Released"` after an `"Accepted"` shift is completed.

### `POST /api/offers/:id/counter` *(Auth Required: `dentist`, Recipient Only)*
Submits a counter-offer (`proposedRate`, `proposedDays`, `note`) and transitions status to `"Countered"`.

---

## 7. Safaricom Lipa Na M-Pesa Online (Daraja STK Push)

### `POST /api/mpesa/stkpush` *(Auth Required: `clinic`)*
Validates Kenyan phone & positive KES amount, records a tracked transaction, and returns `CheckoutRequestID`.

### `GET /api/mpesa/query/:checkoutRequestId` *(Auth Required: `clinic`, Owner Only)*
Queries transaction status for a tracked `CheckoutRequestID` (in simulation mode without live Daraja keys, transitions `Pending` to `Completed` and generates an `mpesaReceiptNumber`).

### `POST /api/mpesa/callback`
Safaricom Daraja STK Push callback webhook endpoint updating `Completed` / `Failed` transaction state.

---

## 8. Market Rates Analytics

### `GET /api/analytics/rates`
Returns Kenyan county dental compensation benchmarks, verified practitioner count, and active offers count.
