# DentMatch KE Database Architecture

## Decision: PostgreSQL, not Firestore

DentMatch KE stays on PostgreSQL.

The marketplace is relational: dentists, clinics, credentials, jobs, applications, matches, offers, messages, M-Pesa payments, and audit logs all need foreign keys, uniqueness, and multi-row transactions. Escrow and Daraja callbacks need idempotent writes keyed by `CheckoutRequestID` and receipt number. Those constraints are a poor fit for Firestore documents and security rules.

The current runtime already uses Drizzle ORM against PostgreSQL. Moving to Firestore would discard that schema, weaken payment integrity, and add a second authorization model beside Firebase Auth.

Firebase remains the identity provider. Authorization for marketplace data is enforced in the Express API and by PostgreSQL Row Level Security.

## Core entities

| Entity | Table | Purpose |
| :--- | :--- | :--- |
| Accounts | `users` | Firebase UID, role, contact details |
| Dentist profiles | `dentists` | Public talent profile and rates |
| Clinic profiles | `clinics` | Facility profile and equipment |
| Licensing | `kmpdc_registry`, `credentials`, `dentist_documents` | KMPDC lookup and credential review |
| Jobs | `jobs` | Clinic openings for reverse matching |
| Applications | `job_applications` | Dentist applications to a job |
| Matches | `matches` | Ranked dentist-job scores |
| Offers | `offers` | Binding clinic offers and escrow state |
| Messages | `offer_messages` | Offer-scoped conversation |
| Payments | `mpesa_transactions`, `payment_events` | STK ledger and callback idempotency |
| Audit | `audit_logs` | Actor, action, and entity history |

## Access control

`src/db/sql/002_rls.sql` enables FORCE ROW LEVEL SECURITY. The API must set:

- `app.current_user_id`
- `app.current_role`

Dentists can edit only their own profile, documents, credentials, and applications. Clinics can edit only their own jobs, offers, and payments. Open jobs and visible dentist profiles remain readable for matching.

Phone numbers stay masked in API responses until an offer is accepted.

## Local setup

```bash
cp .env.example .env
# Set DATABASE_URL=postgres://dentmatch:dentmatch@127.0.0.1:5432/dentmatch
npm run db:migrate
npm run db:seed
```

Seed data is synthetic. It uses `@example.test` emails and fictional practitioner names.

## Production changes

See `docs/11-DATABASE-RUNBOOK.md` for backup, migrate, verify, and rollback steps.
