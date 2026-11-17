# DentMatch KE: Dentist Onboarding Flow

**Context**: Mobile-first, Android-focused, 3G connections. Fast, intuitive, localized context. Captures KMPDC license and compensation expectations for reverse recruitment.

## Architecture
A 3-step progressive wizard at `/onboarding` (protected for authenticated `dentist` sessions) backed by `GET /api/auth/me`, `GET /api/kmpdc/verify/:licenseNumber`, `POST /api/dentists/:id/documents`, and `PATCH /api/dentists/:id`.

### Step 1: KMPDC License & Specialty
**Purpose**: Verify clinical credentials and specialty.
- **Fields**:
  - `name` (Full Legal Name as per KMPDC)
  - `location` (Primary practice county / area)
  - `license` (KMPDC License Number, e.g. `A4930`, verified live via `GET /api/kmpdc/verify/:licenseNumber`)
  - `specialty` (Primary Clinical Specialty dropdown)
  - `yearsOfPractice` (Slider: 1–30 Years)
- **Verification Behavior**:
  - Seeded KMPDC registry matches (`A4930`, `B8304`, `C5921`, `D1042`, `E7719`) mark the profile `Verified`.
  - Unrecognized but format-valid licenses (`^[A-Z][0-9]{4,5}$`) display a soft notice and mark the profile `Pending Manual Review`.

### Step 2: Rate Expectations & Documents
**Purpose**: Set compensation baselines and optionally upload credential documents.
- **Fields**:
  - `locumDailyRate` (Locum Shift per day in KES)
  - `permanentMonthlyRate` (Permanent Position per month in KES)
  - Retention Certificate / ID upload (PDF, JPG, PNG up to 5MB via `POST /api/dentists/:id/documents`)

### Step 3: Profile Confirmation & Activation
**Purpose**: Review profile summary and opt in to clinic visibility.
- **UI**: Summary card showing name, KMPDC license, specialty, experience, location, and daily locum rate.
- **Action**: Controlled visibility toggle (`isVisible` — "Active Locum Availability").
- **CTA**: "Complete & Go to Dashboard" -> persists via `PATCH /api/dentists/:id` and navigates to `/dashboard`.
