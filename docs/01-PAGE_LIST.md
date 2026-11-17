# DentMatch KE: Implemented Screen & Route Reference

## 1. Landing & Authentication
- **`/` (Landing Page)**: Dual-sided reverse recruitment platform introduction, value proposition for dentists and clinics, sample practitioner preview card, and entry points to dentist/clinic login.
- **`/login` (Phone OTP Authentication)**: Kenyan mobile-first authentication (`+254` / `07XX` / `01XX`). Triggers SMS/WhatsApp OTP (`7788` in demo mode when `AFRICASTALKING_API_KEY` is unset). Issues signed bearer session tokens and routes new dentists to `/onboarding`, returning dentists to `/dashboard`, and clinics to `/browse`.

## 2. Supply Side: Dentist Experience (`ProtectedRoute` role: `dentist`)
- **`/onboarding` (Dentist Onboarding Wizard)**:
  - Step 1: Legal name, practice location, KMPDC license lookup (`A4930`, `B8304`, `C5921`, `D1042`, `E7719`), primary specialty selector, and years of clinical practice.
  - Step 2: Rate expectations (daily locum rate & permanent monthly salary in KES) and retention certificate upload (`POST /api/dentists/:id/documents`).
  - Step 3: Profile summary and controlled marketplace visibility toggle (`isVisible`).
- **`/dashboard` (Dentist Dashboard)**: Authenticated view of received binding offers, status badges (`Pending`, `Countered`, `Accepted`, `Declined`), escrow status, and quick links to review offers.
- **`/dentist/dashboard`**: Redirects cleanly to `/dashboard`.
- **`/review-offer?offerId=:id` (Offer Review & Counter Negotiation)**: Displays clinic details, equipment list, proposed dates, compensation, and escrow status. Supports Accepting (reveals WhatsApp coordination link), Declining (refunds held escrow), or submitting a Counter-Offer.
- **`/profile/dentist`**: Authenticated practitioner profile editor, compensation preferences editor, uploaded credential documents list, and session logout.

## 3. Demand Side: Dental Clinic Experience (`ProtectedRoute` role: `clinic`)
- **`/browse` (Verified Talent Browser)**: Filterable dentist directory by Specialty, Location/County, and keyword search (name, KMPDC license, equipment), plus Kenyan market rate benchmarks and accessible CV modal.
- **`/send-offer?dentistId=:id` (Reverse-Recruitment Offer Builder)**:
  - Position type (`Locum` per day vs. `Permanent` per month), custom shift/start dates, compensation in KES, working days, clinical equipment checklist, and clinic notes.
  - Safaricom Lipa Na M-Pesa STK Push checkout (`POST /api/mpesa/stkpush` + `GET /api/mpesa/query/:checkoutRequestId`) holding locum funds in escrow.
- **`/profile/clinic` (Clinic Operations Profile)**: Facility details editor, KMPDC facility registration, sent offers log with edit/delete actions, post-shift **Release Escrow** action (`POST /api/offers/:id/release-escrow`), CV snapshot viewer, and session logout.

## 4. Legal & Regulatory Compliance
- **`/privacy-policy`**: Kenyan Data Protection Act (2019) compliance and credential safeguarding.
- **`/terms`**: KMPDC ethical guidelines compliance and reverse-recruitment terms.
