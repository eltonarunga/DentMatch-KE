import { z } from 'zod';

export function normalizeKenyanPhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-()]/g, '');
  if (cleaned.startsWith('07') || cleaned.startsWith('01')) {
    cleaned = '+254' + cleaned.substring(1);
  } else if (cleaned.startsWith('254')) {
    cleaned = '+' + cleaned;
  } else if (!cleaned.startsWith('+254') && cleaned.length === 9) {
    cleaned = '+254' + cleaned;
  }
  return cleaned;
}

export function isValidKenyanPhone(normalizedPhone: string): boolean {
  return /^\+254(7|1)\d{8}$/.test(normalizedPhone);
}

export const kenyanPhoneSchema = z
  .string()
  .trim()
  .min(9, 'Enter a valid Kenyan mobile number.')
  .max(20, 'Phone number is too long.')
  .transform(normalizeKenyanPhone)
  .refine(isValidKenyanPhone, {
    message: 'Enter a valid Kenyan mobile number (+254 7XX XXX XXX or 01XX XXX XXX).',
  });

export const registerAccountSchema = z.object({
  role: z.enum(['dentist', 'clinic']),
  phone: kenyanPhoneSchema.optional(),
  name: z.string().trim().min(2).max(120).optional(),
});

export const updateDentistSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  phone: kenyanPhoneSchema.optional(),
  specialty: z.string().trim().min(2).max(100).optional(),
  location: z.string().trim().min(2).max(120).optional(),
  experience: z.string().trim().min(1).max(40).optional(),
  bio: z.string().trim().max(1500).optional(),
  license: z.string().trim().min(2).max(24).optional(),
  isVisible: z.boolean().optional(),
  status: z.enum(['Available', 'In Locum', 'Off-Duty']).optional(),
  locumDailyRate: z.number().int().min(1000).max(500000).optional(),
  permanentMonthlyRate: z.number().int().min(1000).max(5000000).optional(),
  expectedSalary: z.string().trim().max(60).optional(),
  equipment: z.array(z.string().trim().min(1).max(80)).max(30).optional(),
  education: z
    .object({
      degree: z.string().trim().min(2).max(150),
      school: z.string().trim().min(2).max(150),
      year: z.string().trim().min(4).max(10),
    })
    .optional(),
});

export const uploadDocumentSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1)
    .max(200)
    .refine((n) => /\.(pdf|jpg|jpeg|png)$/i.test(n), {
      message: 'Only PDF, JPG, and PNG certificates are supported.',
    }),
  type: z.string().trim().min(1).max(100).default('application/octet-stream'),
  sizeBytes: z.number().int().min(1).max(5 * 1024 * 1024),
});

export const updateClinicSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  location: z.string().trim().min(2).max(150).optional(),
  phone: kenyanPhoneSchema.optional(),
  email: z.string().trim().email().max(150).or(z.literal('')).optional(),
  kmpdc: z.string().trim().min(2).max(40).optional(),
  chairs: z.string().trim().min(1).max(100).optional(),
  equipment: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
});

export const createOfferSchema = z.object({
  dentistId: z.string().trim().min(1).max(100),
  dates: z.string().trim().min(2).max(150),
  salaryValue: z.number().int().min(1000).max(5000000),
  positionType: z.enum(['locum', 'permanent']),
  selectedDays: z
    .array(z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']))
    .min(1)
    .max(7)
    .default(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']),
  equipment: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  clinicLocation: z.string().trim().min(2).max(150).optional(),
  additionalNotes: z.string().trim().max(1500).default(''),
  enableEscrow: z.boolean().default(false),
  mpesaCheckoutRequestId: z.string().trim().max(120).optional(),
});

export const updateOfferSchema = z.object({
  salaryValue: z.number().int().min(1000).max(5000000).optional(),
  dates: z.string().trim().min(2).max(150).optional(),
  additionalNotes: z.string().trim().max(1500).optional(),
});

export const updateOfferStatusSchema = z.object({
  status: z.enum(['Accepted', 'Declined']),
});

export const counterOfferSchema = z.object({
  proposedRate: z.string().trim().min(2).max(80),
  proposedDays: z
    .array(z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']))
    .min(1)
    .max(7)
    .optional(),
  note: z.string().trim().max(1000).default('Counter proposal submitted'),
});

export const offerMessageSchema = z.object({
  body: z.string().trim().min(1, 'Message cannot be empty.').max(1500),
});

export const stkPushSchema = z.object({
  phone: kenyanPhoneSchema,
  amount: z.number().int().min(1).max(5000000),
  offerId: z.string().trim().max(100).optional(),
});

export const createJobSchema = z.object({
  title: z.string().trim().min(3).max(150),
  specialty: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(120),
  positionType: z.enum(['locum', 'permanent']),
  salaryMin: z.number().int().min(1000).max(5000000),
  salaryMax: z.number().int().min(1000).max(5000000),
  equipment: z.array(z.string().trim().min(1).max(80)).max(30).default([]),
  description: z.string().trim().max(2000).default(''),
});

export const applyToJobSchema = z.object({
  coverNote: z.string().trim().max(1500).default(''),
});

export function formatZodError(issues: z.ZodIssue[]): string {
  return issues[0]?.message || 'Invalid request data.';
}
