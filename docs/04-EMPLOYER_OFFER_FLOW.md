# DentMatch KE: Employer Offer-Sending Flow

**Purpose**: Shift the hiring dynamic—clinics court verified practitioners with transparent compensation, schedules, clinic equipment, and optional M-Pesa escrow guarantees.

## Step 1: Dentist Discovery (`/browse`)
- **UI**: Authenticated clinics browse visible practitioners (`GET /api/dentists`) and filter by specialty, county/location, or equipment.
- **Privacy**: Practitioner phone numbers are masked per the Kenya Data Protection Act (2019) until an offer is accepted.
- **Action**: Clinic inspects CV modal or clicks **Send Offer** -> `/send-offer?dentistId=:id`.

## Step 2: Offer Creation (`/send-offer`)
- **Fields**:
  - `positionType`: `locum` (per day) or `permanent` (per month)
  - `salaryValue`: Numeric compensation in KES (min KES 1,000)
  - `dates`: Shift dates or target start date
  - `selectedDays`: Working day chips (`Mon`–`Sun`)
  - `equipment`: Available clinical equipment checklist
  - `clinicLocation` & `additionalNotes`
  - **M-Pesa Escrow Guarantee** (Locum offers): Triggers `POST /api/mpesa/stkpush` -> polls `GET /api/mpesa/query/:checkoutRequestId` -> attaches verified `mpesaCheckoutRequestId` to `POST /api/offers`.

## Step 3: Dentist Review & Handshake (`/dashboard` -> `/review-offer`)
- **UI**: Practitioner opens the offer from `/dashboard` to inspect contract terms, equipment, clinic notes, and escrow status.
- **Actions**:
  - **Accept Binding Offer** (`PATCH /api/offers/:id/status` with `status: "Accepted"`): Confirms contract, preserves `Holding` escrow until shift completion, and unlocks a direct pre-filled WhatsApp link to the clinic.
  - **Counter-Offer Rate** (`POST /api/offers/:id/counter`): Proposes an adjusted KES rate and note, transitioning the offer to `Countered`.
  - **Decline Offer** (`PATCH /api/offers/:id/status` with `status: "Declined"`): Declines the offer and transitions any `Holding` escrow to `Refunded`.

## Step 4: Post-Shift Escrow Release (`/profile/clinic`)
- Once an `Accepted` locum shift is completed, the clinic clicks **Release Escrow** (`POST /api/offers/:id/release-escrow`), transitioning `escrowStatus` from `Holding` to `Released`.
