import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['dentist', 'clinic']);
export const verificationStatusEnum = pgEnum('verification_status', [
  'Verified',
  'Pending Manual Review',
  'Unverified',
]);
export const availabilityStatusEnum = pgEnum('availability_status', [
  'Available',
  'In Locum',
  'Off-Duty',
]);
export const documentStatusEnum = pgEnum('document_status', ['Verified', 'Pending Review']);
export const positionTypeEnum = pgEnum('position_type', ['locum', 'permanent']);
export const offerStatusEnum = pgEnum('offer_status', [
  'Pending',
  'Accepted',
  'Declined',
  'Countered',
]);
export const escrowStatusEnum = pgEnum('escrow_status', [
  'None',
  'Holding',
  'Released',
  'Refunded',
]);
export const mpesaStatusEnum = pgEnum('mpesa_status', ['Pending', 'Completed', 'Failed']);
export const kmpdcStatusEnum = pgEnum('kmpdc_status', ['Active', 'Suspended', 'Pending Renewal']);
export const jobStatusEnum = pgEnum('job_status', ['Open', 'Paused', 'Filled', 'Closed']);
export const applicationStatusEnum = pgEnum('application_status', [
  'Submitted',
  'Shortlisted',
  'Rejected',
  'Withdrawn',
  'Hired',
]);
export const matchSourceEnum = pgEnum('match_source', ['deterministic', 'gemini']);
export const credentialStatusEnum = pgEnum('credential_status', [
  'Verified',
  'Pending Manual Review',
  'Unverified',
  'Rejected',
]);

export interface DentistHistoryJsonItem {
  role: string;
  clinic: string;
  duration: string;
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  phone: text('phone'),
  role: userRoleEnum('role'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const kmpdcRegistry = pgTable('kmpdc_registry', {
  licenseNumber: text('license_number').primaryKey(),
  practitionerName: text('practitioner_name').notNull(),
  specialty: text('specialty').notNull(),
  qualifications: text('qualifications').notNull(),
  registrationYear: text('registration_year').notNull(),
  status: kmpdcStatusEnum('status').notNull().default('Active'),
  county: text('county').notNull(),
});

export const dentists = pgTable(
  'dentists',
  {
    id: text('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .unique(),
    name: text('name').notNull(),
    phone: text('phone').notNull().default(''),
    specialty: text('specialty').notNull(),
    location: text('location').notNull(),
    experience: text('experience').notNull(),
    expectedSalary: text('expected_salary').notNull(),
    license: text('license').unique(),
    rating: real('rating').notNull().default(5.0),
    avatarInitials: text('avatar_initials').notNull().default('DR'),
    isVerified: boolean('is_verified').notNull().default(false),
    verificationStatus: verificationStatusEnum('verification_status')
      .notNull()
      .default('Unverified'),
    isVisible: boolean('is_visible').notNull().default(true),
    status: availabilityStatusEnum('status').notNull().default('Available'),
    bio: text('bio').notNull().default(''),
    educationDegree: text('education_degree').notNull().default('Bachelor of Dental Surgery (BDS)'),
    educationSchool: text('education_school').notNull().default('University of Nairobi'),
    educationYear: text('education_year').notNull().default('2024'),
    history: jsonb('history').$type<DentistHistoryJsonItem[]>().notNull().default([]),
    equipment: jsonb('equipment').$type<string[]>().notNull().default([]),
    locumDailyRate: integer('locum_daily_rate').notNull().default(12000),
    permanentMonthlyRate: integer('permanent_monthly_rate').notNull().default(180000),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_dentists_visible_specialty').on(table.isVisible, table.specialty),
    index('idx_dentists_location').on(table.location),
  ]
);

export const dentistDocuments = pgTable(
  'dentist_documents',
  {
    id: text('id').primaryKey(),
    dentistId: text('dentist_id')
      .notNull()
      .references(() => dentists.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    type: text('type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    status: documentStatusEnum('status').notNull().default('Pending Review'),
    uploadedAt: timestamp('uploaded_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_dentist_documents_dentist_id').on(table.dentistId)]
);

export const clinics = pgTable('clinics', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .unique(),
  name: text('name').notNull(),
  location: text('location').notNull(),
  phone: text('phone').notNull().default(''),
  email: text('email').notNull().default(''),
  kmpdc: text('kmpdc').notNull().default('FAC-PENDING'),
  chairs: text('chairs').notNull().default('2 dental chairs'),
  equipment: jsonb('equipment').$type<string[]>().notNull().default([]),
  isVerified: boolean('is_verified').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const offers = pgTable(
  'offers',
  {
    id: text('id').primaryKey(),
    dentistId: text('dentist_id')
      .notNull()
      .references(() => dentists.id, { onDelete: 'cascade' }),
    clinicId: text('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    clinicLocation: text('clinic_location').notNull(),
    role: text('role').notNull(),
    dates: text('dates').notNull(),
    rate: text('rate').notNull(),
    salaryValue: integer('salary_value').notNull(),
    positionType: positionTypeEnum('position_type').notNull(),
    selectedDays: jsonb('selected_days').$type<string[]>().notNull().default([]),
    equipment: jsonb('equipment').$type<string[]>().notNull().default([]),
    status: offerStatusEnum('status').notNull().default('Pending'),
    additionalNotes: text('additional_notes').notNull().default(''),
    escrowStatus: escrowStatusEnum('escrow_status').notNull().default('None'),
    escrowAmount: integer('escrow_amount').notNull().default(0),
    mpesaCheckoutRequestId: text('mpesa_checkout_request_id').unique(),
    mpesaReceiptNumber: text('mpesa_receipt_number'),
    counterProposedRate: text('counter_proposed_rate'),
    counterProposedDays: jsonb('counter_proposed_days').$type<string[]>(),
    counterNote: text('counter_note'),
    counterTimestamp: timestamp('counter_timestamp', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_offers_dentist_id').on(table.dentistId),
    index('idx_offers_clinic_id').on(table.clinicId),
    index('idx_offers_status').on(table.status),
  ]
);

export const offerMessages = pgTable(
  'offer_messages',
  {
    id: text('id').primaryKey(),
    offerId: text('offer_id')
      .notNull()
      .references(() => offers.id, { onDelete: 'cascade' }),
    senderUserId: integer('sender_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    senderName: text('sender_name').notNull(),
    senderRole: userRoleEnum('sender_role').notNull(),
    body: text('body').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_offer_messages_offer_id').on(table.offerId)]
);

export const mpesaTransactions = pgTable(
  'mpesa_transactions',
  {
    checkoutRequestId: text('checkout_request_id').primaryKey(),
    merchantRequestId: text('merchant_request_id').notNull(),
    clinicId: text('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    phone: text('phone').notNull(),
    amount: integer('amount').notNull(),
    offerId: text('offer_id').references(() => offers.id, { onDelete: 'set null' }),
    transactionStatus: mpesaStatusEnum('transaction_status').notNull().default('Pending'),
    mpesaReceiptNumber: text('mpesa_receipt_number').unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_mpesa_transactions_clinic_id').on(table.clinicId)]
);

export const credentials = pgTable(
  'credentials',
  {
    id: text('id').primaryKey(),
    dentistId: text('dentist_id')
      .notNull()
      .references(() => dentists.id, { onDelete: 'cascade' }),
    licenseNumber: text('license_number').notNull(),
    issuingBody: text('issuing_body').notNull().default('KMPDC'),
    status: credentialStatusEnum('status').notNull().default('Unverified'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    notes: text('notes').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_credentials_dentist_id').on(table.dentistId),
    index('idx_credentials_license_number').on(table.licenseNumber),
  ]
);

export const jobs = pgTable(
  'jobs',
  {
    id: text('id').primaryKey(),
    clinicId: text('clinic_id')
      .notNull()
      .references(() => clinics.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    specialty: text('specialty').notNull(),
    location: text('location').notNull(),
    positionType: positionTypeEnum('position_type').notNull(),
    salaryMin: integer('salary_min').notNull(),
    salaryMax: integer('salary_max').notNull(),
    equipment: jsonb('equipment').$type<string[]>().notNull().default([]),
    description: text('description').notNull().default(''),
    status: jobStatusEnum('status').notNull().default('Open'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_jobs_clinic_id').on(table.clinicId),
    index('idx_jobs_status_specialty').on(table.status, table.specialty),
  ]
);

export const jobApplications = pgTable(
  'job_applications',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    dentistId: text('dentist_id')
      .notNull()
      .references(() => dentists.id, { onDelete: 'cascade' }),
    status: applicationStatusEnum('status').notNull().default('Submitted'),
    coverNote: text('cover_note').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_job_applications_job_id').on(table.jobId),
    index('idx_job_applications_dentist_id').on(table.dentistId),
  ]
);

export const matches = pgTable(
  'matches',
  {
    id: text('id').primaryKey(),
    jobId: text('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    dentistId: text('dentist_id')
      .notNull()
      .references(() => dentists.id, { onDelete: 'cascade' }),
    score: real('score').notNull(),
    rank: integer('rank').notNull(),
    source: matchSourceEnum('source').notNull().default('deterministic'),
    rationale: text('rationale').notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_matches_job_id').on(table.jobId),
    index('idx_matches_dentist_id').on(table.dentistId),
  ]
);

export const paymentEvents = pgTable(
  'payment_events',
  {
    id: text('id').primaryKey(),
    checkoutRequestId: text('checkout_request_id')
      .notNull()
      .references(() => mpesaTransactions.checkoutRequestId, { onDelete: 'cascade' }),
    eventType: text('event_type').notNull(),
    payloadHash: text('payload_hash').notNull(),
    resultCode: integer('result_code'),
    processedAt: timestamp('processed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('idx_payment_events_checkout').on(table.checkoutRequestId),
    index('idx_payment_events_payload_hash').on(table.payloadHash),
  ]
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id').notNull(),
    metadata: jsonb('metadata').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('idx_audit_logs_entity').on(table.entityType, table.entityId)]
);

export const usersRelations = relations(users, ({ one, many }) => ({
  dentist: one(dentists, { fields: [users.id], references: [dentists.userId] }),
  clinic: one(clinics, { fields: [users.id], references: [clinics.userId] }),
  sentMessages: many(offerMessages),
}));

export const dentistsRelations = relations(dentists, ({ one, many }) => ({
  user: one(users, { fields: [dentists.userId], references: [users.id] }),
  documents: many(dentistDocuments),
  credentials: many(credentials),
  offers: many(offers),
  applications: many(jobApplications),
  matches: many(matches),
}));

export const clinicsRelations = relations(clinics, ({ one, many }) => ({
  user: one(users, { fields: [clinics.userId], references: [users.id] }),
  offers: many(offers),
  jobs: many(jobs),
  mpesaTransactions: many(mpesaTransactions),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  clinic: one(clinics, { fields: [jobs.clinicId], references: [clinics.id] }),
  applications: many(jobApplications),
  matches: many(matches),
}));

export const offersRelations = relations(offers, ({ one, many }) => ({
  dentist: one(dentists, { fields: [offers.dentistId], references: [dentists.id] }),
  clinic: one(clinics, { fields: [offers.clinicId], references: [clinics.id] }),
  messages: many(offerMessages),
}));
