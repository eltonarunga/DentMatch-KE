import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import {
  optionalAuth,
  requireAccount,
  requireFirebaseAuth,
  requireRole,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { createRateLimiter, securityHeaders } from './src/middleware/security.ts';
import {
  counterOfferSchema,
  createOfferSchema,
  formatZodError,
  offerMessageSchema,
  registerAccountSchema,
  stkPushSchema,
  updateClinicSchema,
  updateDentistSchema,
  updateOfferSchema,
  updateOfferStatusSchema,
  uploadDocumentSchema,
  createJobSchema,
  applyToJobSchema,
} from './src/lib/validation.ts';
import {
  applyToJob,
  createJobRecord,
  getJobById,
  listApplicationsForViewer,
  listMatchesForJob,
  listOpenJobs,
  rankAndStoreMatches,
} from './src/db/marketplace.ts';
import {
  hashCallbackPayload,
  initiateDarajaStkPush,
  queryDarajaStkStatus,
  readDarajaConfig,
} from './src/lib/daraja.ts';
import {
  addDentistDocument,
  applyMpesaCallback,
  counterOfferByDentist,
  createMpesaTransaction,
  createOfferRecord,
  deleteOfferByClinic,
  getAndSettleMpesaTransaction,
  getClinicById,
  getDentistByIdForViewer,
  getMarketAnalyticsCounts,
  getOfferByIdForViewer,
  listDentists,
  listOfferMessages,
  listOffersForUser,
  lookupKmpdcLicense,
  postOfferMessage,
  registerUserRole,
  releaseEscrowByClinic,
  respondToOfferByDentist,
  updateClinicByOwner,
  updateDentistByOwner,
  updateOfferByClinic,
  upsertUserFromFirebase,
} from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env['PORT'] || '3000', 10);

app.set('trust proxy', 1);
app.disable('x-powered-by');
app.use(securityHeaders);
app.use(express.json({ limit: '512kb' }));

const apiLimiter = createRateLimiter({ windowMs: 60_000, max: 120, keyPrefix: 'api' });
const kmpdcLimiter = createRateLimiter({ windowMs: 60_000, max: 30, keyPrefix: 'kmpdc' });
const mutationLimiter = createRateLimiter({ windowMs: 60_000, max: 40, keyPrefix: 'mut' });
const matchLimiter = createRateLimiter({ windowMs: 60_000, max: 20, keyPrefix: 'match' });
const mpesaLimiter = createRateLimiter({ windowMs: 60_000, max: 15, keyPrefix: 'mpesa' });
const callbackLimiter = createRateLimiter({ windowMs: 60_000, max: 60, keyPrefix: 'cb' });

app.use('/api', apiLimiter);

function handleRouteError(res: Response, err: unknown, fallbackMessage: string): void {
  const statusCode = (err as { statusCode?: number })?.statusCode;
  if (statusCode && statusCode >= 400 && statusCode < 500) {
    res.status(statusCode).json({ error: (err as Error).message });
    return;
  }
  console.error(`[DentMatch API] ${fallbackMessage}:`, err);
  res.status(500).json({ error: fallbackMessage });
}

function getParam(req: Request, key: string): string {
  const value = req.params[key];
  return Array.isArray(value) ? value[0] || '' : value || '';
}

function verifyCallbackToken(req: Request): boolean {
  const expected = process.env['SAFARICOM_CALLBACK_TOKEN'];
  if (!expected) {
    return process.env['NODE_ENV'] !== 'production';
  }
  const provided = String(req.headers['x-callback-token'] || req.query['token'] || '');
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ----------------------------------------------------
// 1. Health & Public Metadata
// ----------------------------------------------------
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'DentMatch KE API',
    version: '3.0.0',
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/info', (_req: Request, res: Response) => {
  res.json({
    platform: 'DentMatch KE',
    description: "Kenya's Reverse-Recruitment Dental Marketplace",
    version: '3.0.0',
    supportedCounties: ['Nairobi', 'Mombasa', 'Kisumu', 'Nakuru', 'Eldoret', 'Kiambu'],
    currency: 'KES',
    dialCode: '+254',
  });
});

// ----------------------------------------------------
// 2. KMPDC Registry Verification (PostgreSQL-backed)
// ----------------------------------------------------
app.get('/api/kmpdc/verify/:licenseNumber', kmpdcLimiter, async (req: Request, res: Response) => {
  const license = getParam(req, 'licenseNumber').trim().toUpperCase();
  if (!license || license.length > 24) {
    res.status(400).json({ verified: false, formatValid: false, message: 'Invalid license format.' });
    return;
  }

  try {
    const record = await lookupKmpdcLicense(license);
    if (record) {
      res.json({
        verified: record.status === 'Active',
        formatValid: true,
        verificationSource: 'KMPDC_REGISTRY',
        data: record,
        message: `Verified KMPDC Registry Record for ${record.practitionerName}`,
      });
      return;
    }

    if (/^[A-Z][0-9]{4,5}$/.test(license)) {
      res.json({
        verified: false,
        formatValid: true,
        verificationSource: 'FORMAT_CHECK',
        message: `Format valid (${license}), not yet matched in the seeded KMPDC registry. Profile will be marked Pending Manual Review.`,
      });
      return;
    }

    res.status(404).json({
      verified: false,
      formatValid: false,
      message: `License number '${license}' is invalid or not found in the KMPDC registry (expected format e.g. A4930).`,
    });
  } catch (err) {
    handleRouteError(res, err, 'KMPDC verification service is temporarily unavailable.');
  }
});

// ----------------------------------------------------
// 3. Authentication & Account Registration (Firebase Auth + PostgreSQL)
// ----------------------------------------------------
app.get('/api/auth/me', requireFirebaseAuth, async (req: AuthRequest, res: Response) => {
  try {
    const fb = req.firebaseUser!;
    const user = await upsertUserFromFirebase(fb.uid, fb.email ?? '', fb.name ?? null);
    res.json({ user });
  } catch (err) {
    handleRouteError(res, err, 'Unable to fetch authenticated account.');
  }
});

app.post('/api/auth/register', requireFirebaseAuth, mutationLimiter, async (req: AuthRequest, res: Response) => {
  const parsed = registerAccountSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error.issues) });
    return;
  }

  try {
    const fb = req.firebaseUser!;
    const { user, isNewProfile } = await registerUserRole({
      uid: fb.uid,
      email: fb.email ?? '',
      displayName: fb.name ?? null,
      role: parsed.data.role,
      phone: parsed.data.phone,
      name: parsed.data.name,
    });
    res.status(isNewProfile ? 201 : 200).json({ success: true, user, isNewUser: isNewProfile });
  } catch (err) {
    handleRouteError(res, err, 'Could not complete account registration.');
  }
});

// ----------------------------------------------------
// 4. Dentists Marketplace API (DPA 2019 Phone Masking)
// ----------------------------------------------------
app.get('/api/dentists', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dentists = await listDentists(
      {
        specialty: typeof req.query['specialty'] === 'string' ? req.query['specialty'] : undefined,
        location: typeof req.query['location'] === 'string' ? req.query['location'] : undefined,
        search: typeof req.query['search'] === 'string' ? req.query['search'] : undefined,
      },
      req.appUser
    );
    res.json({ total: dentists.length, dentists });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load dental talent directory.');
  }
});

app.get('/api/dentists/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const dentist = await getDentistByIdForViewer(getParam(req, 'id'), req.appUser);
    if (!dentist) {
      res.status(404).json({ error: 'Dentist not found.' });
      return;
    }
    res.json(dentist);
  } catch (err) {
    handleRouteError(res, err, 'Unable to load practitioner profile.');
  }
});

app.patch(
  '/api/dentists/:id',
  requireAccount,
  requireRole('dentist'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const dentistId = getParam(req, 'id');
    if (req.appUser!.dentistId !== dentistId) {
      res.status(403).json({ error: 'You can only update your own practitioner profile.' });
      return;
    }

    const parsed = updateDentistSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const updated = await updateDentistByOwner(dentistId, req.appUser!.id, parsed.data);
      res.json(updated);
    } catch (err) {
      handleRouteError(res, err, 'Unable to update practitioner profile.');
    }
  }
);

app.post(
  '/api/dentists/:id/documents',
  requireAccount,
  requireRole('dentist'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const dentistId = getParam(req, 'id');
    if (req.appUser!.dentistId !== dentistId) {
      res.status(403).json({ error: 'You can only upload documents to your own profile.' });
      return;
    }

    const parsed = uploadDocumentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const document = await addDentistDocument(dentistId, parsed.data);
      res.status(201).json({ success: true, document });
    } catch (err) {
      handleRouteError(res, err, 'Failed to save document metadata.');
    }
  }
);

// ----------------------------------------------------
// 5. Clinic Profile API
// ----------------------------------------------------
app.get('/api/clinics/me', requireAccount, requireRole('clinic'), async (req: AuthRequest, res: Response) => {
  try {
    const clinic = await getClinicById(req.appUser!.clinicId!);
    if (!clinic) {
      res.status(404).json({ error: 'Clinic profile not found.' });
      return;
    }
    res.json(clinic);
  } catch (err) {
    handleRouteError(res, err, 'Unable to load clinic profile.');
  }
});

app.patch(
  '/api/clinics/me',
  requireAccount,
  requireRole('clinic'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateClinicSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const updated = await updateClinicByOwner(req.appUser!.clinicId!, req.appUser!.id, parsed.data);
      res.json(updated);
    } catch (err) {
      handleRouteError(res, err, 'Unable to update clinic profile.');
    }
  }
);

// ----------------------------------------------------
// 6. Offers & Messaging API
// ----------------------------------------------------
app.get('/api/offers', requireAccount, async (req: AuthRequest, res: Response) => {
  try {
    const statusFilter = typeof req.query['status'] === 'string' ? req.query['status'] : undefined;
    const rows = await listOffersForUser(req.appUser!, statusFilter);
    res.json({ total: rows.length, offers: rows });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load offers.');
  }
});

app.get('/api/offers/:id', requireAccount, async (req: AuthRequest, res: Response) => {
  try {
    const result = await getOfferByIdForViewer(getParam(req, 'id'), req.appUser!);
    if (result.forbidden) {
      res.status(403).json({ error: 'You do not have permission to view this offer.' });
      return;
    }
    if (!result.offer) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    res.json(result.offer);
  } catch (err) {
    handleRouteError(res, err, 'Unable to load offer details.');
  }
});

app.post('/api/offers', requireAccount, requireRole('clinic'), mutationLimiter, async (req: AuthRequest, res: Response) => {
  const parsed = createOfferSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error.issues) });
    return;
  }

  try {
    const offer = await createOfferRecord({
      actorUserId: req.appUser!.id,
      clinicId: req.appUser!.clinicId!,
      ...parsed.data,
    });
    res.status(201).json({
      success: true,
      offer,
      whatsappNotificationSent: true,
      message: `Offer dispatched directly to ${offer.dentistName}.`,
    });
  } catch (err) {
    handleRouteError(res, err, 'Failed to create offer.');
  }
});

app.patch(
  '/api/offers/:id',
  requireAccount,
  requireRole('clinic'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const offer = await updateOfferByClinic(
        getParam(req, 'id'),
        req.appUser!.clinicId!,
        req.appUser!.id,
        parsed.data
      );
      res.json({ success: true, offer });
    } catch (err) {
      handleRouteError(res, err, 'Unable to update offer.');
    }
  }
);

app.delete(
  '/api/offers/:id',
  requireAccount,
  requireRole('clinic'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    try {
      await deleteOfferByClinic(getParam(req, 'id'), req.appUser!.clinicId!, req.appUser!.id);
      res.json({ success: true });
    } catch (err) {
      handleRouteError(res, err, 'Unable to delete offer.');
    }
  }
);

app.patch(
  '/api/offers/:id/status',
  requireAccount,
  requireRole('dentist'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = updateOfferStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const offer = await respondToOfferByDentist(
        getParam(req, 'id'),
        req.appUser!.dentistId!,
        req.appUser!.id,
        parsed.data.status
      );
      res.json({ success: true, offer });
    } catch (err) {
      handleRouteError(res, err, 'Unable to update offer status.');
    }
  }
);

app.post(
  '/api/offers/:id/counter',
  requireAccount,
  requireRole('dentist'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = counterOfferSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const offer = await counterOfferByDentist(
        getParam(req, 'id'),
        req.appUser!.dentistId!,
        req.appUser!.id,
        parsed.data
      );
      res.json({
        success: true,
        offer,
        message: 'Counter offer submitted. Clinic has been notified.',
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to submit counter-offer.');
    }
  }
);

app.post(
  '/api/offers/:id/release-escrow',
  requireAccount,
  requireRole('clinic'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    try {
      const offer = await releaseEscrowByClinic(
        getParam(req, 'id'),
        req.appUser!.clinicId!,
        req.appUser!.id
      );
      res.json({ success: true, offer });
    } catch (err) {
      handleRouteError(res, err, 'Unable to release escrow funds.');
    }
  }
);

app.get('/api/offers/:id/messages', requireAccount, async (req: AuthRequest, res: Response) => {
  try {
    const result = await listOfferMessages(getParam(req, 'id'), req.appUser!);
    if (result.forbidden) {
      res.status(403).json({ error: 'You do not have permission to view these messages.' });
      return;
    }
    if (result.notFound) {
      res.status(404).json({ error: 'Offer not found.' });
      return;
    }
    res.json({ messages: result.messages });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load offer messages.');
  }
});

app.post(
  '/api/offers/:id/messages',
  requireAccount,
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = offerMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const result = await postOfferMessage(getParam(req, 'id'), req.appUser!, parsed.data.body);
      if (result.forbidden) {
        res.status(403).json({ error: 'You do not have permission to message on this offer.' });
        return;
      }
      if (result.notFound || !result.message) {
        res.status(404).json({ error: 'Offer not found.' });
        return;
      }
      res.status(201).json({ success: true, message: result.message });
    } catch (err) {
      handleRouteError(res, err, 'Unable to send message.');
    }
  }
);

// ----------------------------------------------------
// 7. Jobs, applications, and reverse matching
// ----------------------------------------------------
app.get('/api/jobs', optionalAuth, async (_req: AuthRequest, res: Response) => {
  try {
    const rows = await listOpenJobs();
    res.json({ total: rows.length, jobs: rows });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load open jobs.');
  }
});

app.post('/api/jobs', requireAccount, requireRole('clinic'), mutationLimiter, async (req: AuthRequest, res: Response) => {
  const parsed = createJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: formatZodError(parsed.error.issues) });
    return;
  }
  try {
    const job = await createJobRecord({ clinicId: req.appUser!.clinicId!, ...parsed.data });
    res.status(201).json({ success: true, job });
  } catch (err) {
    handleRouteError(res, err, 'Unable to create job.');
  }
});

app.get('/api/jobs/:id', optionalAuth, async (req: AuthRequest, res: Response) => {
  try {
    const job = await getJobById(getParam(req, 'id'));
    if (!job) {
      res.status(404).json({ error: 'Job not found.' });
      return;
    }
    res.json(job);
  } catch (err) {
    handleRouteError(res, err, 'Unable to load job.');
  }
});

app.post(
  '/api/jobs/:id/apply',
  requireAccount,
  requireRole('dentist'),
  mutationLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = applyToJobSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }
    try {
      const application = await applyToJob({
        jobId: getParam(req, 'id'),
        dentistId: req.appUser!.dentistId!,
        coverNote: parsed.data.coverNote,
      });
      res.status(201).json({ success: true, application });
    } catch (err) {
      handleRouteError(res, err, 'Unable to submit application.');
    }
  }
);

app.get('/api/applications', requireAccount, async (req: AuthRequest, res: Response) => {
  try {
    const applications = await listApplicationsForViewer(req.appUser!);
    res.json({ applications });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load applications.');
  }
});

app.post(
  '/api/jobs/:id/matches',
  requireAccount,
  requireRole('clinic'),
  matchLimiter,
  async (req: AuthRequest, res: Response) => {
    try {
      const ranked = await rankAndStoreMatches(getParam(req, 'id'), req.appUser!.clinicId!);
      res.json({ total: ranked.length, matches: ranked });
    } catch (err) {
      handleRouteError(res, err, 'Unable to rank matches for this job.');
    }
  }
);

app.get(
  '/api/jobs/:id/matches',
  requireAccount,
  requireRole('clinic'),
  async (req: AuthRequest, res: Response) => {
    try {
      const ranked = await listMatchesForJob(getParam(req, 'id'), req.appUser!.clinicId!);
      res.json({ total: ranked.length, matches: ranked });
    } catch (err) {
      handleRouteError(res, err, 'Unable to load matches for this job.');
    }
  }
);

// ----------------------------------------------------
// 8. Safaricom Lipa Na M-Pesa Online (Daraja STK Push & Escrow Ledger)
// ----------------------------------------------------
app.post(
  '/api/mpesa/stkpush',
  requireAccount,
  requireRole('clinic'),
  mpesaLimiter,
  async (req: AuthRequest, res: Response) => {
    const parsed = stkPushSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error.issues) });
      return;
    }

    try {
      const daraja = readDarajaConfig();
      let checkoutRequestId: string | undefined;
      let merchantRequestId: string | undefined;
      let customerMessage = `An STK push of KES ${parsed.data.amount.toLocaleString()} has been sent to ${parsed.data.phone}. Enter M-Pesa PIN on your phone to complete.`;

      if (daraja) {
        const initiated = await initiateDarajaStkPush({
          config: daraja,
          phone: parsed.data.phone,
          amount: parsed.data.amount,
          accountReference: req.appUser!.clinicId!,
        });
        checkoutRequestId = initiated.checkoutRequestId;
        merchantRequestId = initiated.merchantRequestId;
        customerMessage = initiated.customerMessage;
      } else if (process.env['NODE_ENV'] === 'production') {
        res.status(503).json({ error: 'M-Pesa is not configured for production.' });
        return;
      }

      const tx = await createMpesaTransaction({
        clinicId: req.appUser!.clinicId!,
        phone: parsed.data.phone,
        amount: parsed.data.amount,
        offerId: parsed.data.offerId,
        checkoutRequestId,
        merchantRequestId,
      });

      res.json({
        MerchantRequestID: tx.merchantRequestId,
        CheckoutRequestID: tx.checkoutRequestId,
        ResponseCode: '0',
        ResponseDescription: 'Success. Request accepted for processing',
        CustomerMessage: customerMessage,
        amount: tx.amount,
        phone: tx.phone,
        offerId: tx.offerId ?? undefined,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to initiate M-Pesa STK Push.');
    }
  }
);

app.get(
  '/api/mpesa/query/:checkoutRequestId',
  requireAccount,
  requireRole('clinic'),
  async (req: AuthRequest, res: Response) => {
    try {
      const daraja = readDarajaConfig();
      const simulateMode = !daraja && process.env['NODE_ENV'] !== 'production';
      if (daraja) {
        await queryDarajaStkStatus({
          config: daraja,
          checkoutRequestId: getParam(req, 'checkoutRequestId'),
        });
      }
      const result = await getAndSettleMpesaTransaction(
        getParam(req, 'checkoutRequestId'),
        req.appUser!.clinicId!,
        simulateMode
      );

      if (result.forbidden) {
        res.status(403).json({ error: 'Forbidden transaction query.' });
        return;
      }
      if (!result.tx) {
        res.status(404).json({ error: 'M-Pesa checkout request not found.' });
        return;
      }

      const tx = result.tx;
      res.json({
        ResponseCode: '0',
        ResponseDescription: 'The service request has been accepted successfully',
        MerchantRequestID: tx.merchantRequestId,
        CheckoutRequestID: tx.checkoutRequestId,
        ResultCode: tx.transactionStatus === 'Completed' ? '0' : '1032',
        ResultDesc:
          tx.transactionStatus === 'Completed'
            ? 'The service request is processed successfully.'
            : 'Pending customer confirmation.',
        transactionStatus: tx.transactionStatus,
        mpesaReceiptNumber: tx.mpesaReceiptNumber ?? undefined,
        amount: tx.amount,
      });
    } catch (err) {
      handleRouteError(res, err, 'Unable to query M-Pesa status.');
    }
  }
);

app.post('/api/mpesa/callback', callbackLimiter, async (req: Request, res: Response) => {
  if (!verifyCallbackToken(req)) {
    res.status(401).json({ error: 'Unauthorized callback.' });
    return;
  }

  const stkCallback = req.body?.Body?.stkCallback as
    | {
        CheckoutRequestID?: string;
        ResultCode?: number;
        CallbackMetadata?: { Item?: Array<{ Name: string; Value?: unknown }> };
      }
    | undefined;

  if (!stkCallback?.CheckoutRequestID || typeof stkCallback.ResultCode !== 'number') {
    res.status(400).json({ error: 'Invalid Daraja callback payload.' });
    return;
  }

  try {
    const receiptItem = stkCallback.CallbackMetadata?.Item?.find(
      (i) => i.Name === 'MpesaReceiptNumber'
    );
    await applyMpesaCallback({
      checkoutRequestId: stkCallback.CheckoutRequestID,
      resultCode: stkCallback.ResultCode,
      receiptNumber: receiptItem?.Value ? String(receiptItem.Value) : undefined,
      payloadHash: hashCallbackPayload(req.body),
    });
    res.json({ ResultCode: 0, ResultDesc: 'Callback received' });
  } catch (err) {
    handleRouteError(res, err, 'Failed to process M-Pesa callback.');
  }
});

// ----------------------------------------------------
// 9. Market Rates Analytics
// ----------------------------------------------------
app.get('/api/analytics/rates', async (_req: Request, res: Response) => {
  try {
    const counts = await getMarketAnalyticsCounts();
    res.json({
      benchmarks: [
        { county: 'Nairobi (Kilimani / Westlands)', locumDailyMedian: 16000, permanentMonthlyMedian: 270000, demandIndex: 'High' },
        { county: 'Mombasa (Nyali / CBD)', locumDailyMedian: 13500, permanentMonthlyMedian: 210000, demandIndex: 'Medium' },
        { county: 'Kisumu (Milimani / CBD)', locumDailyMedian: 12500, permanentMonthlyMedian: 195000, demandIndex: 'Medium' },
        { county: 'Nakuru', locumDailyMedian: 12000, permanentMonthlyMedian: 180000, demandIndex: 'Medium' },
        { county: 'Eldoret (Uasin Gishu)', locumDailyMedian: 13000, permanentMonthlyMedian: 200000, demandIndex: 'High' },
      ],
      verifiedPractitionersCount: counts.verifiedPractitionersCount,
      activeOffersCount: counts.activeOffersCount,
      averageTimeToMatchHours: 3.5,
    });
  } catch (err) {
    handleRouteError(res, err, 'Unable to load market analytics.');
  }
});

// ----------------------------------------------------
// API 404 & Error Handler
// ----------------------------------------------------
app.all('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    error: 'API endpoint not found',
    method: req.method,
    path: req.path,
  });
});

app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  console.error('[DentMatch Server Error]:', err);
  const status = err.status && err.status >= 400 && err.status < 600 ? err.status : 500;
  res.status(status).json({
    error: status === 500 ? 'Internal server error.' : err.message,
  });
});

// ----------------------------------------------------
// Vite Dev Middleware / Production Static Serving
// ----------------------------------------------------
async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const possiblePaths = [
      path.join(process.cwd(), 'dist'),
      path.join(__dirname, 'dist'),
      path.join(__dirname, '..', 'dist'),
    ];
    const distPath = possiblePaths.find((p) => fs.existsSync(p)) || path.join(process.cwd(), 'dist');

    app.use(
      express.static(distPath, {
        maxAge: '1d',
        index: false,
      })
    );

    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("DentMatch KE bundle not built. Please run 'npm run build' first.");
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(
      `[DentMatch KE] Server listening on http://0.0.0.0:${PORT} in ${process.env['NODE_ENV'] || 'development'} mode`
    );
  });

  const handleShutdown = (signal: string) => {
    console.log(`[DentMatch KE] Received ${signal}. Shutting down gracefully...`);
    server.close(() => process.exit(0));
  };

  process.on('SIGTERM', () => handleShutdown('SIGTERM'));
  process.on('SIGINT', () => handleShutdown('SIGINT'));
}

startServer();
