import crypto from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  dentists,
  jobApplications,
  jobs,
  matches,
  paymentEvents,
} from './schema.ts';
import { rankDentistsForJob } from '../lib/matching.ts';
import { rankWithGemini } from '../lib/gemini-matching.ts';
import { writeAuditLog } from './queries.ts';
import type { AppUserContext } from '../middleware/auth.ts';

function httpError(message: string, statusCode: number): Error {
  const err = new Error(message);
  (err as Error & { statusCode?: number }).statusCode = statusCode;
  return err;
}

export async function createJobRecord(params: {
  clinicId: string;
  title: string;
  specialty: string;
  location: string;
  positionType: 'locum' | 'permanent';
  salaryMin: number;
  salaryMax: number;
  equipment: string[];
  description: string;
}) {
  if (params.salaryMax < params.salaryMin) {
    throw httpError('salaryMax must be greater than or equal to salaryMin.', 400);
  }
  const [inserted] = await db
    .insert(jobs)
    .values({
      id: `job-${crypto.randomUUID()}`,
      clinicId: params.clinicId,
      title: params.title,
      specialty: params.specialty,
      location: params.location,
      positionType: params.positionType,
      salaryMin: params.salaryMin,
      salaryMax: params.salaryMax,
      equipment: params.equipment,
      description: params.description,
      status: 'Open',
    })
    .returning();
  return inserted;
}

export async function listOpenJobs() {
  return db.select().from(jobs).where(eq(jobs.status, 'Open')).orderBy(desc(jobs.createdAt)).limit(100);
}

export async function getJobById(jobId: string) {
  const [job] = await db.select().from(jobs).where(eq(jobs.id, jobId)).limit(1);
  return job ?? null;
}

export async function applyToJob(params: {
  jobId: string;
  dentistId: string;
  coverNote: string;
}) {
  const job = await getJobById(params.jobId);
  if (!job || job.status !== 'Open') {
    throw httpError('This job is not open for applications.', 400);
  }
  try {
    const [inserted] = await db
      .insert(jobApplications)
      .values({
        id: `app-${crypto.randomUUID()}`,
        jobId: params.jobId,
        dentistId: params.dentistId,
        coverNote: params.coverNote,
        status: 'Submitted',
      })
      .returning();
    return inserted;
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') {
      throw httpError('You have already applied to this job.', 409);
    }
    throw error;
  }
}

export async function listApplicationsForViewer(viewer: AppUserContext) {
  if (viewer.role === 'dentist' && viewer.dentistId) {
    return db
      .select()
      .from(jobApplications)
      .where(eq(jobApplications.dentistId, viewer.dentistId))
      .orderBy(desc(jobApplications.createdAt));
  }
  if (viewer.role === 'clinic' && viewer.clinicId) {
    return db
      .select({ application: jobApplications, job: jobs })
      .from(jobApplications)
      .innerJoin(jobs, eq(jobApplications.jobId, jobs.id))
      .where(eq(jobs.clinicId, viewer.clinicId))
      .orderBy(desc(jobApplications.createdAt));
  }
  return [];
}

export async function rankAndStoreMatches(jobId: string, clinicId: string) {
  const job = await getJobById(jobId);
  if (!job) throw httpError('Job not found.', 404);
  if (job.clinicId !== clinicId) throw httpError('You can only rank matches for your own jobs.', 403);

  const dentistRows = await db
    .select()
    .from(dentists)
    .where(and(eq(dentists.isVisible, true), eq(dentists.status, 'Available')))
    .limit(100);

  const ranked = rankDentistsForJob(
    dentistRows.map((row) => ({
      id: row.id,
      specialty: row.specialty,
      location: row.location,
      isVerified: row.isVerified,
      isVisible: row.isVisible,
      status: row.status,
      locumDailyRate: row.locumDailyRate,
      permanentMonthlyRate: row.permanentMonthlyRate,
      equipment: Array.isArray(row.equipment) ? row.equipment : [],
      rating: row.rating,
    })),
    {
      specialty: job.specialty,
      location: job.location,
      positionType: job.positionType,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      equipment: Array.isArray(job.equipment) ? job.equipment : [],
    }
  );

  const gemini = await rankWithGemini({
    job: {
      title: job.title,
      specialty: job.specialty,
      location: job.location,
      positionType: job.positionType,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      equipment: Array.isArray(job.equipment) ? job.equipment : [],
    },
    candidates: dentistRows.map((row) => ({
      dentistId: row.id,
      specialty: row.specialty,
      location: row.location,
      isVerified: row.isVerified,
      locumDailyRate: row.locumDailyRate,
      permanentMonthlyRate: row.permanentMonthlyRate,
      equipment: Array.isArray(row.equipment) ? row.equipment : [],
      deterministicScore: ranked.find((item) => item.dentistId === row.id)?.score ?? 0,
    })),
    fallback: ranked,
  });

  await writeAuditLog({
    actorUserId: null,
    action: 'matching.gemini_rank',
    entityType: 'job',
    entityId: jobId,
    metadata: { ...gemini.usage },
  });

  const finalRanked = gemini.matches;
  await db.delete(matches).where(eq(matches.jobId, jobId));
  if (finalRanked.length > 0) {
    await db.insert(matches).values(
      finalRanked.map((match) => ({
        id: `match-${crypto.randomUUID()}`,
        jobId,
        dentistId: match.dentistId,
        score: match.score,
        rank: match.rank,
        source: gemini.usage.fallbackUsed ? ('deterministic' as const) : ('gemini' as const),
        rationale: match.rationale,
      }))
    );
  }
  return finalRanked;
}

export async function listMatchesForJob(jobId: string, clinicId: string) {
  const job = await getJobById(jobId);
  if (!job) throw httpError('Job not found.', 404);
  if (job.clinicId !== clinicId) throw httpError('You can only view matches for your own jobs.', 403);
  return db.select().from(matches).where(eq(matches.jobId, jobId)).orderBy(matches.rank);
}

export async function recordPaymentEvent(params: {
  checkoutRequestId: string;
  eventType: string;
  payloadHash: string;
  resultCode?: number;
}): Promise<{ duplicate: boolean }> {
  try {
    await db.insert(paymentEvents).values({
      id: `payevt-${crypto.randomUUID()}`,
      checkoutRequestId: params.checkoutRequestId,
      eventType: params.eventType,
      payloadHash: params.payloadHash,
      resultCode: params.resultCode ?? null,
    });
    return { duplicate: false };
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') return { duplicate: true };
    throw error;
  }
}
