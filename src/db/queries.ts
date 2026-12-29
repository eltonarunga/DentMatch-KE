import crypto from 'crypto';
import { and, asc, count, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  auditLogs,
  clinics,
  dentistDocuments,
  dentists,
  kmpdcRegistry,
  mpesaTransactions,
  offerMessages,
  offers,
  users,
} from './schema.ts';
import { recordPaymentEvent } from './marketplace.ts';
import type {
  AuthUser,
  ClinicProfile,
  Dentist,
  DentistDocument,
  KMPDCRecord,
  Offer,
  OfferMessage,
  UserRole,
} from '../lib/types.ts';
import { formatOfferRate } from '../lib/format.ts';
import type { AppUserContext } from '../middleware/auth.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DentMatch DB] ${context}:`, error);
  throw new Error('A database error occurred. Please try again later.', { cause: error });
}

function formatTimeAgo(date: Date): string {
  const diffMs = Date.now() - date.getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min${mins === 1 ? '' : 's'} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

function deriveInitials(name: string): string {
  const cleaned = name
    .replace(/^Dr\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .substring(0, 2)
    .toUpperCase();
  return cleaned || 'DR';
}

function serializeDentist(
  row: typeof dentists.$inferSelect,
  docs: Array<typeof dentistDocuments.$inferSelect> = [],
  includePhone = false
): Dentist {
  const base: Dentist = {
    id: row.id,
    name: row.name,
    specialty: row.specialty,
    location: row.location,
    experience: row.experience,
    expectedSalary: row.expectedSalary,
    license: row.license || 'PENDING',
    rating: row.rating,
    avatarInitials: row.avatarInitials,
    isVerified: row.isVerified,
    verificationStatus: row.verificationStatus,
    isVisible: row.isVisible,
    status: row.status,
    bio: row.bio,
    education: {
      degree: row.educationDegree,
      school: row.educationSchool,
      year: row.educationYear,
    },
    history: Array.isArray(row.history) ? row.history : [],
    equipment: Array.isArray(row.equipment) ? row.equipment : [],
    documents: docs.map((doc) => ({
      id: doc.id,
      name: doc.name,
      type: doc.type,
      sizeBytes: doc.sizeBytes,
      uploadedAt: doc.uploadedAt.toISOString(),
      status: doc.status,
    })),
    locumDailyRate: row.locumDailyRate,
    permanentMonthlyRate: row.permanentMonthlyRate,
  };
  if (includePhone && row.phone) {
    base.phone = row.phone;
  }
  return base;
}

function serializeClinic(row: typeof clinics.$inferSelect): ClinicProfile {
  return {
    id: row.id,
    name: row.name,
    location: row.location,
    phone: row.phone,
    email: row.email,
    kmpdc: row.kmpdc,
    chairs: row.chairs,
    equipment: Array.isArray(row.equipment) ? row.equipment : [],
    isVerified: row.isVerified,
  };
}

function serializeOfferRow(row: {
  offer: typeof offers.$inferSelect;
  dentistName: string;
  clinicName: string;
  clinicPhone: string;
  revealClinicPhone: boolean;
}): Offer {
  const o = row.offer;
  return {
    id: o.id,
    dentistId: o.dentistId,
    dentistName: row.dentistName,
    clinicId: o.clinicId,
    clinicName: row.clinicName,
    clinicLocation: o.clinicLocation,
    clinicPhone: row.revealClinicPhone ? row.clinicPhone : '',
    role: o.role,
    dates: o.dates,
    rate: o.rate,
    salaryValue: o.salaryValue,
    positionType: o.positionType,
    selectedDays: Array.isArray(o.selectedDays) ? o.selectedDays : [],
    equipment: Array.isArray(o.equipment) ? o.equipment : [],
    timeAgo: formatTimeAgo(o.createdAt),
    status: o.status,
    additionalNotes: o.additionalNotes,
    escrowStatus: o.escrowStatus,
    escrowAmount: o.escrowAmount,
    mpesaCheckoutRequestId: o.mpesaCheckoutRequestId ?? undefined,
    mpesaReceiptNumber: o.mpesaReceiptNumber ?? undefined,
    counterOffer:
      o.counterProposedRate && o.counterTimestamp
        ? {
            proposedRate: o.counterProposedRate,
            proposedDays: Array.isArray(o.counterProposedDays) ? o.counterProposedDays : [],
            note: o.counterNote || '',
            timestamp: o.counterTimestamp.toISOString(),
          }
        : undefined,
    createdAt: o.createdAt.toISOString(),
  };
}

export async function writeAuditLog(entry: {
  actorUserId: number | null;
  action: string;
  entityType: string;
  entityId: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: entry.actorUserId,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      metadata: entry.metadata ?? null,
    });
  } catch (err) {
    console.error('[DentMatch Audit] Failed to write audit log:', err);
  }
}

export async function upsertUserFromFirebase(
  uid: string,
  email: string,
  displayName?: string | null
): Promise<AuthUser> {
  try {
    const [userRow] = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName: displayName ?? null,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName: sql`COALESCE(${displayName ?? null}, ${users.displayName})`,
          updatedAt: new Date(),
        },
      })
      .returning();

    return hydrateAuthUser(userRow);
  } catch (error) {
    wrapDbError('upsertUserFromFirebase', error);
  }
}

async function hydrateAuthUser(userRow: typeof users.$inferSelect): Promise<AuthUser> {
  let dentistProfile: Dentist | undefined;
  let clinicProfile: ClinicProfile | undefined;
  let dentistId: string | null = null;
  let clinicId: string | null = null;

  if (userRow.role === 'dentist') {
    const dRows = await db
      .select()
      .from(dentists)
      .where(eq(dentists.userId, userRow.id))
      .limit(1);
    if (dRows[0]) {
      dentistId = dRows[0].id;
      const docs = await db
        .select()
        .from(dentistDocuments)
        .where(eq(dentistDocuments.dentistId, dRows[0].id))
        .orderBy(desc(dentistDocuments.uploadedAt));
      dentistProfile = serializeDentist(dRows[0], docs, true);
    }
  } else if (userRow.role === 'clinic') {
    const cRows = await db
      .select()
      .from(clinics)
      .where(eq(clinics.userId, userRow.id))
      .limit(1);
    if (cRows[0]) {
      clinicId = cRows[0].id;
      clinicProfile = serializeClinic(cRows[0]);
    }
  }

  return {
    id: userRow.id,
    uid: userRow.uid,
    email: userRow.email,
    displayName: userRow.displayName,
    phone: userRow.phone,
    role: userRow.role,
    needsRoleSelection: !userRow.role,
    dentistId,
    clinicId,
    dentistProfile,
    clinicProfile,
  };
}

export async function registerUserRole(params: {
  uid: string;
  email: string;
  displayName?: string | null;
  role: UserRole;
  phone?: string;
  name?: string;
}): Promise<{ user: AuthUser; isNewProfile: boolean }> {
  try {
    const result = await db.transaction(async (tx) => {
      const [existingUser] = await tx
        .insert(users)
        .values({
          uid: params.uid,
          email: params.email,
          displayName: params.displayName ?? null,
          phone: params.phone ?? null,
        })
        .onConflictDoUpdate({
          target: users.uid,
          set: {
            email: params.email,
            displayName: sql`COALESCE(${params.displayName ?? null}, ${users.displayName})`,
            updatedAt: new Date(),
          },
        })
        .returning();

      // Enforce immutable role selection once registered
      if (existingUser.role && existingUser.role !== params.role) {
        return { error: `This account is already registered as a ${existingUser.role}.` as const };
      }

      const [updatedUser] = await tx
        .update(users)
        .set({
          role: params.role,
          phone: params.phone ?? existingUser.phone,
          updatedAt: new Date(),
        })
        .where(eq(users.id, existingUser.id))
        .returning();

      let isNewProfile = false;

      if (params.role === 'dentist') {
        const existingDentist = await tx
          .select({ id: dentists.id })
          .from(dentists)
          .where(eq(dentists.userId, updatedUser.id))
          .limit(1);

        if (existingDentist.length === 0) {
          isNewProfile = true;
          const displayName =
            params.name?.trim() || params.displayName?.trim() || 'Dr. Dental Practitioner';
          const normalizedName = displayName.startsWith('Dr.') ? displayName : `Dr. ${displayName}`;
          await tx.insert(dentists).values({
            id: `dentist-${crypto.randomUUID()}`,
            userId: updatedUser.id,
            name: normalizedName,
            phone: params.phone || '',
            specialty: 'General Dentistry',
            location: 'Nairobi',
            experience: '1 Year',
            expectedSalary: 'KSh 12k+ / day',
            license: null,
            rating: 5.0,
            avatarInitials: deriveInitials(normalizedName),
            isVerified: false,
            verificationStatus: 'Unverified',
            isVisible: true,
            status: 'Available',
            bio: 'Registered Kenyan dental practitioner on DentMatch KE.',
            educationDegree: 'Bachelor of Dental Surgery (BDS)',
            educationSchool: 'University of Nairobi',
            educationYear: String(new Date().getFullYear() - 1),
            history: [],
            equipment: ['Digital X-Ray (RVG)', 'Class B Autoclave'],
            locumDailyRate: 12000,
            permanentMonthlyRate: 180000,
          });
        }
      } else {
        const existingClinic = await tx
          .select({ id: clinics.id })
          .from(clinics)
          .where(eq(clinics.userId, updatedUser.id))
          .limit(1);

        if (existingClinic.length === 0) {
          isNewProfile = true;
          await tx.insert(clinics).values({
            id: `clinic-${crypto.randomUUID()}`,
            userId: updatedUser.id,
            name: params.name?.trim() || params.displayName?.trim() || 'My Dental Clinic',
            location: 'Nairobi',
            phone: params.phone || '',
            email: params.email,
            kmpdc: 'FAC-PENDING',
            chairs: '2 dental chairs',
            equipment: ['Digital X-Ray (RVG)', 'Class B Autoclave'],
            isVerified: false,
          });
        }
      }

      return { updatedUser, isNewProfile };
    });

    if ('error' in result) {
      const err = new Error(result.error);
      (err as Error & { statusCode?: number }).statusCode = 409;
      throw err;
    }

    await writeAuditLog({
      actorUserId: result.updatedUser.id,
      action: 'account.role_registered',
      entityType: 'user',
      entityId: String(result.updatedUser.id),
      metadata: { role: params.role },
    });

    return {
      user: await hydrateAuthUser(result.updatedUser),
      isNewProfile: result.isNewProfile,
    };
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode === 409) throw error;
    wrapDbError('registerUserRole', error);
  }
}

export async function lookupKmpdcLicense(licenseNumber: string): Promise<KMPDCRecord | null> {
  try {
    const normalized = licenseNumber.trim().toUpperCase();
    const rows = await db
      .select()
      .from(kmpdcRegistry)
      .where(eq(kmpdcRegistry.licenseNumber, normalized))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    wrapDbError('lookupKmpdcLicense', error);
  }
}

async function getAcceptedDentistIdsForClinic(clinicId: string): Promise<Set<string>> {
  const acceptedRows = await db
    .select({ dentistId: offers.dentistId })
    .from(offers)
    .where(and(eq(offers.clinicId, clinicId), eq(offers.status, 'Accepted')));
  return new Set(acceptedRows.map((r) => r.dentistId));
}

export async function listDentists(
  filters: { specialty?: string; location?: string; search?: string },
  viewer?: AppUserContext
): Promise<Dentist[]> {
  try {
    const conditions = [eq(dentists.isVisible, true)];

    if (filters.specialty && filters.specialty !== 'all' && filters.specialty !== 'All Specialties') {
      conditions.push(ilike(dentists.specialty, `%${filters.specialty}%`));
    }
    if (filters.location && filters.location !== 'all' && filters.location !== 'All Locations') {
      conditions.push(ilike(dentists.location, `%${filters.location}%`));
    }
    if (filters.search?.trim()) {
      const pattern = `%${filters.search.trim()}%`;
      conditions.push(
        or(
          ilike(dentists.name, pattern),
          ilike(dentists.specialty, pattern),
          ilike(dentists.location, pattern),
          ilike(dentists.license, pattern),
          sql`${dentists.equipment}::text ILIKE ${pattern}`
        )!
      );
    }

    const rows = await db
      .select()
      .from(dentists)
      .where(and(...conditions))
      .orderBy(desc(dentists.isVerified), desc(dentists.rating), desc(dentists.createdAt))
      .limit(100);

    const acceptedSet =
      viewer?.role === 'clinic' && viewer.clinicId
        ? await getAcceptedDentistIdsForClinic(viewer.clinicId)
        : new Set<string>();

    return rows.map((row) => {
      const canSeePhone =
        (viewer?.role === 'dentist' && viewer.dentistId === row.id) || acceptedSet.has(row.id);
      return serializeDentist(row, [], canSeePhone);
    });
  } catch (error) {
    wrapDbError('listDentists', error);
  }
}

export async function getDentistByIdForViewer(
  dentistId: string,
  viewer?: AppUserContext
): Promise<Dentist | null> {
  try {
    const rows = await db.select().from(dentists).where(eq(dentists.id, dentistId)).limit(1);
    const row = rows[0];
    if (!row) return null;

    const isSelf = viewer?.role === 'dentist' && viewer.dentistId === row.id;
    let hasAccepted = false;
    if (viewer?.role === 'clinic' && viewer.clinicId) {
      const accepted = await db
        .select({ id: offers.id })
        .from(offers)
        .where(
          and(
            eq(offers.clinicId, viewer.clinicId),
            eq(offers.dentistId, row.id),
            eq(offers.status, 'Accepted')
          )
        )
        .limit(1);
      hasAccepted = accepted.length > 0;
    }

    const docs = isSelf
      ? await db
          .select()
          .from(dentistDocuments)
          .where(eq(dentistDocuments.dentistId, row.id))
          .orderBy(desc(dentistDocuments.uploadedAt))
      : [];

    return serializeDentist(row, docs, isSelf || hasAccepted);
  } catch (error) {
    wrapDbError('getDentistByIdForViewer', error);
  }
}

export async function updateDentistByOwner(
  dentistId: string,
  actorUserId: number,
  updates: Partial<{
    name: string;
    phone: string;
    specialty: string;
    location: string;
    experience: string;
    bio: string;
    license: string;
    isVisible: boolean;
    status: 'Available' | 'In Locum' | 'Off-Duty';
    locumDailyRate: number;
    permanentMonthlyRate: number;
    expectedSalary: string;
    equipment: string[];
    education: { degree: string; school: string; year: string };
  }>
): Promise<Dentist> {
  try {
    const existingRows = await db.select().from(dentists).where(eq(dentists.id, dentistId)).limit(1);
    if (!existingRows[0]) {
      const err = new Error('Dentist profile not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }

    const patch: Partial<typeof dentists.$inferInsert> = { updatedAt: new Date() };

    if (updates.name) {
      patch.name = updates.name;
      patch.avatarInitials = deriveInitials(updates.name);
    }
    if (updates.phone !== undefined) patch.phone = updates.phone;
    if (updates.specialty) patch.specialty = updates.specialty;
    if (updates.location) patch.location = updates.location;
    if (updates.experience) patch.experience = updates.experience;
    if (updates.bio !== undefined) patch.bio = updates.bio;
    if (updates.isVisible !== undefined) patch.isVisible = updates.isVisible;
    if (updates.status) patch.status = updates.status;
    if (updates.locumDailyRate) {
      patch.locumDailyRate = updates.locumDailyRate;
      patch.expectedSalary = `KSh ${Math.round(updates.locumDailyRate / 1000)}k+ / day`;
    } else if (updates.expectedSalary) {
      patch.expectedSalary = updates.expectedSalary;
    }
    if (updates.permanentMonthlyRate) patch.permanentMonthlyRate = updates.permanentMonthlyRate;
    if (updates.equipment) patch.equipment = updates.equipment;
    if (updates.education) {
      patch.educationDegree = updates.education.degree;
      patch.educationSchool = updates.education.school;
      patch.educationYear = updates.education.year;
    }

    if (updates.license) {
      const normalizedLicense = updates.license.trim().toUpperCase();
      patch.license = normalizedLicense === 'PENDING' ? null : normalizedLicense;
      if (patch.license) {
        const regRows = await db
          .select()
          .from(kmpdcRegistry)
          .where(eq(kmpdcRegistry.licenseNumber, patch.license))
          .limit(1);
        const reg = regRows[0];
        if (reg && reg.status === 'Active') {
          patch.isVerified = true;
          patch.verificationStatus = 'Verified';
        } else if (/^[A-Z][0-9]{4,5}$/.test(patch.license)) {
          patch.isVerified = false;
          patch.verificationStatus = 'Pending Manual Review';
        } else {
          patch.isVerified = false;
          patch.verificationStatus = 'Unverified';
        }
      } else {
        patch.isVerified = false;
        patch.verificationStatus = 'Unverified';
      }
    }

    const [updated] = await db
      .update(dentists)
      .set(patch)
      .where(eq(dentists.id, dentistId))
      .returning();

    if (updates.phone !== undefined) {
      await db
        .update(users)
        .set({ phone: updates.phone, updatedAt: new Date() })
        .where(eq(users.id, actorUserId));
    }

    await writeAuditLog({
      actorUserId,
      action: 'dentist.profile_updated',
      entityType: 'dentist',
      entityId: dentistId,
      metadata: { fields: Object.keys(updates) },
    });

    const docs = await db
      .select()
      .from(dentistDocuments)
      .where(eq(dentistDocuments.dentistId, dentistId))
      .orderBy(desc(dentistDocuments.uploadedAt));

    return serializeDentist(updated, docs, true);
  } catch (error) {
    const code = (error as { code?: string; cause?: { code?: string } })?.code ||
      (error as { cause?: { code?: string } })?.cause?.code;
    if (code === '23505') {
      const conflictErr = new Error(
        'That KMPDC license number is already registered to another practitioner.'
      );
      (conflictErr as Error & { statusCode?: number }).statusCode = 409;
      throw conflictErr;
    }
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('updateDentistByOwner', error);
  }
}

export async function addDentistDocument(
  dentistId: string,
  file: { name: string; type: string; sizeBytes: number }
): Promise<DentistDocument> {
  try {
    const safeName = file.name.replace(/^.*[\\/]/, '');
    const [inserted] = await db
      .insert(dentistDocuments)
      .values({
        id: `doc-${crypto.randomUUID()}`,
        dentistId,
        name: safeName,
        type: file.type,
        sizeBytes: file.sizeBytes,
        status: 'Pending Review',
      })
      .returning();
    return {
      id: inserted.id,
      name: inserted.name,
      type: inserted.type,
      sizeBytes: inserted.sizeBytes,
      uploadedAt: inserted.uploadedAt.toISOString(),
      status: inserted.status,
    };
  } catch (error) {
    wrapDbError('addDentistDocument', error);
  }
}

export async function getClinicById(clinicId: string): Promise<ClinicProfile | null> {
  try {
    const rows = await db.select().from(clinics).where(eq(clinics.id, clinicId)).limit(1);
    return rows[0] ? serializeClinic(rows[0]) : null;
  } catch (error) {
    wrapDbError('getClinicById', error);
  }
}

export async function updateClinicByOwner(
  clinicId: string,
  actorUserId: number,
  updates: Partial<{
    name: string;
    location: string;
    phone: string;
    email: string;
    kmpdc: string;
    chairs: string;
    equipment: string[];
  }>
): Promise<ClinicProfile> {
  try {
    const patch: Partial<typeof clinics.$inferInsert> = { updatedAt: new Date() };
    if (updates.name) patch.name = updates.name;
    if (updates.location) patch.location = updates.location;
    if (updates.phone !== undefined) patch.phone = updates.phone;
    if (updates.email !== undefined) patch.email = updates.email;
    if (updates.kmpdc) patch.kmpdc = updates.kmpdc.toUpperCase();
    if (updates.chairs) patch.chairs = updates.chairs;
    if (updates.equipment) patch.equipment = updates.equipment;

    const [updated] = await db
      .update(clinics)
      .set(patch)
      .where(eq(clinics.id, clinicId))
      .returning();

    if (updates.phone !== undefined) {
      await db
        .update(users)
        .set({ phone: updates.phone, updatedAt: new Date() })
        .where(eq(users.id, actorUserId));
    }

    await writeAuditLog({
      actorUserId,
      action: 'clinic.profile_updated',
      entityType: 'clinic',
      entityId: clinicId,
      metadata: { fields: Object.keys(updates) },
    });

    return serializeClinic(updated);
  } catch (error) {
    wrapDbError('updateClinicByOwner', error);
  }
}

export async function listOffersForUser(
  viewer: AppUserContext,
  statusFilter?: string
): Promise<Offer[]> {
  try {
    const conditions =
      viewer.role === 'dentist'
        ? [eq(offers.dentistId, viewer.dentistId!)]
        : [eq(offers.clinicId, viewer.clinicId!)];

    if (statusFilter) {
      const normalized =
        statusFilter.charAt(0).toUpperCase() + statusFilter.slice(1).toLowerCase();
      if (['Pending', 'Accepted', 'Declined', 'Countered'].includes(normalized)) {
        conditions.push(eq(offers.status, normalized as Offer['status']));
      }
    }

    const rows = await db
      .select({
        offer: offers,
        dentistName: dentists.name,
        clinicName: clinics.name,
        clinicPhone: clinics.phone,
      })
      .from(offers)
      .innerJoin(dentists, eq(offers.dentistId, dentists.id))
      .innerJoin(clinics, eq(offers.clinicId, clinics.id))
      .where(and(...conditions))
      .orderBy(desc(offers.createdAt))
      .limit(100);

    return rows.map((r) =>
      serializeOfferRow({
        ...r,
        revealClinicPhone: viewer.role === 'clinic' || r.offer.status === 'Accepted',
      })
    );
  } catch (error) {
    wrapDbError('listOffersForUser', error);
  }
}

export async function getOfferByIdForViewer(
  offerId: string,
  viewer: AppUserContext
): Promise<{ offer: Offer | null; forbidden: boolean }> {
  try {
    const rows = await db
      .select({
        offer: offers,
        dentistName: dentists.name,
        clinicName: clinics.name,
        clinicPhone: clinics.phone,
      })
      .from(offers)
      .innerJoin(dentists, eq(offers.dentistId, dentists.id))
      .innerJoin(clinics, eq(offers.clinicId, clinics.id))
      .where(eq(offers.id, offerId))
      .limit(1);

    const row = rows[0];
    if (!row) return { offer: null, forbidden: false };

    const isParticipant =
      (viewer.role === 'dentist' && row.offer.dentistId === viewer.dentistId) ||
      (viewer.role === 'clinic' && row.offer.clinicId === viewer.clinicId);
    if (!isParticipant) return { offer: null, forbidden: true };

    return {
      offer: serializeOfferRow({
        ...row,
        revealClinicPhone: viewer.role === 'clinic' || row.offer.status === 'Accepted',
      }),
      forbidden: false,
    };
  } catch (error) {
    wrapDbError('getOfferByIdForViewer', error);
  }
}

export async function createOfferRecord(params: {
  actorUserId: number;
  clinicId: string;
  dentistId: string;
  dates: string;
  salaryValue: number;
  positionType: 'locum' | 'permanent';
  selectedDays: string[];
  equipment: string[];
  clinicLocation?: string;
  additionalNotes: string;
  enableEscrow: boolean;
  mpesaCheckoutRequestId?: string;
}): Promise<Offer> {
  try {
    const created = await db.transaction(async (tx) => {
      const [clinic] = await tx
        .select()
        .from(clinics)
        .where(eq(clinics.id, params.clinicId))
        .limit(1);
      if (!clinic) throw new Error('Clinic profile not found.');

      const [dentist] = await tx
        .select()
        .from(dentists)
        .where(eq(dentists.id, params.dentistId))
        .limit(1);
      if (!dentist) {
        const err = new Error('Target dentist not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }

      let escrowStatus: Offer['escrowStatus'] = 'None';
      let escrowAmount = 0;
      let mpesaReceiptNumber: string | null = null;
      let validatedCheckoutId: string | null = null;

      if (params.enableEscrow && params.positionType === 'locum') {
        if (!params.mpesaCheckoutRequestId) {
          const err = new Error('Completed M-Pesa escrow payment is required.');
          (err as Error & { statusCode?: number }).statusCode = 400;
          throw err;
        }
        const [mpesaTx] = await tx
          .select()
          .from(mpesaTransactions)
          .where(eq(mpesaTransactions.checkoutRequestId, params.mpesaCheckoutRequestId))
          .limit(1);

        if (
          !mpesaTx ||
          mpesaTx.clinicId !== clinic.id ||
          mpesaTx.transactionStatus !== 'Completed'
        ) {
          const err = new Error('M-Pesa STK transaction not verified as completed.');
          (err as Error & { statusCode?: number }).statusCode = 400;
          throw err;
        }
        if (mpesaTx.amount !== params.salaryValue) {
          const err = new Error('M-Pesa escrow amount must match the offered daily rate.');
          (err as Error & { statusCode?: number }).statusCode = 400;
          throw err;
        }
        if (mpesaTx.offerId) {
          const err = new Error('This M-Pesa transaction is already attached to another offer.');
          (err as Error & { statusCode?: number }).statusCode = 409;
          throw err;
        }

        escrowStatus = 'Holding';
        escrowAmount = params.salaryValue;
        mpesaReceiptNumber = mpesaTx.mpesaReceiptNumber;
        validatedCheckoutId = mpesaTx.checkoutRequestId;
      }

      const offerId = `offer-${crypto.randomUUID()}`;
      const [inserted] = await tx
        .insert(offers)
        .values({
          id: offerId,
          dentistId: dentist.id,
          clinicId: clinic.id,
          clinicLocation: (params.clinicLocation || clinic.location).trim(),
          role: params.positionType === 'locum' ? 'Locum' : 'Permanent',
          dates: params.dates,
          rate: formatOfferRate(params.salaryValue, params.positionType),
          salaryValue: params.salaryValue,
          positionType: params.positionType,
          selectedDays: params.selectedDays,
          equipment: params.equipment,
          status: 'Pending',
          additionalNotes: params.additionalNotes,
          escrowStatus,
          escrowAmount,
          mpesaCheckoutRequestId: validatedCheckoutId,
          mpesaReceiptNumber,
        })
        .returning();

      if (validatedCheckoutId) {
        await tx
          .update(mpesaTransactions)
          .set({ offerId, updatedAt: new Date() })
          .where(eq(mpesaTransactions.checkoutRequestId, validatedCheckoutId));
      }

      return { inserted, dentistName: dentist.name, clinicName: clinic.name, clinicPhone: clinic.phone };
    });

    await writeAuditLog({
      actorUserId: params.actorUserId,
      action: 'offer.created',
      entityType: 'offer',
      entityId: created.inserted.id,
      metadata: {
        dentistId: params.dentistId,
        escrowStatus: created.inserted.escrowStatus,
        salaryValue: params.salaryValue,
      },
    });

    return serializeOfferRow({
      offer: created.inserted,
      dentistName: created.dentistName,
      clinicName: created.clinicName,
      clinicPhone: created.clinicPhone,
      revealClinicPhone: true,
    });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('createOfferRecord', error);
  }
}

export async function updateOfferByClinic(
  offerId: string,
  clinicId: string,
  actorUserId: number,
  updates: { salaryValue?: number; dates?: string; additionalNotes?: string }
): Promise<Offer> {
  try {
    const row = await db.transaction(async (tx) => {
      const [existing] = await tx
        .select()
        .from(offers)
        .where(eq(offers.id, offerId))
        .limit(1);
      if (!existing) {
        const err = new Error('Offer not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }
      if (existing.clinicId !== clinicId) {
        const err = new Error('You can only edit offers created by your clinic.');
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (existing.status === 'Accepted' || existing.status === 'Declined') {
        const err = new Error(`Cannot edit an offer that is already ${existing.status}.`);
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const patch: Partial<typeof offers.$inferInsert> = { updatedAt: new Date() };
      if (updates.salaryValue !== undefined) {
        patch.salaryValue = updates.salaryValue;
        patch.rate = formatOfferRate(updates.salaryValue, existing.positionType);
        if (existing.escrowStatus === 'Holding') {
          patch.escrowAmount = updates.salaryValue;
        }
      }
      if (updates.dates !== undefined) patch.dates = updates.dates;
      if (updates.additionalNotes !== undefined) patch.additionalNotes = updates.additionalNotes;
      if (existing.status === 'Countered') patch.status = 'Pending';

      const [updated] = await tx
        .update(offers)
        .set(patch)
        .where(eq(offers.id, offerId))
        .returning();

      const [d] = await tx.select({ name: dentists.name }).from(dentists).where(eq(dentists.id, updated.dentistId));
      const [c] = await tx.select({ name: clinics.name, phone: clinics.phone }).from(clinics).where(eq(clinics.id, updated.clinicId));
      return { offer: updated, dentistName: d?.name || '', clinicName: c?.name || '', clinicPhone: c?.phone || '' };
    });

    await writeAuditLog({
      actorUserId,
      action: 'offer.updated',
      entityType: 'offer',
      entityId: offerId,
    });

    return serializeOfferRow({ ...row, revealClinicPhone: true });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('updateOfferByClinic', error);
  }
}

export async function deleteOfferByClinic(
  offerId: string,
  clinicId: string,
  actorUserId: number
): Promise<void> {
  try {
    const [existing] = await db.select().from(offers).where(eq(offers.id, offerId)).limit(1);
    if (!existing) {
      const err = new Error('Offer not found.');
      (err as Error & { statusCode?: number }).statusCode = 404;
      throw err;
    }
    if (existing.clinicId !== clinicId) {
      const err = new Error('You can only delete offers created by your clinic.');
      (err as Error & { statusCode?: number }).statusCode = 403;
      throw err;
    }
    if (existing.escrowStatus === 'Holding') {
      const err = new Error('Cannot delete an offer while escrow funds are held. Release or decline first.');
      (err as Error & { statusCode?: number }).statusCode = 400;
      throw err;
    }

    await db.delete(offers).where(eq(offers.id, offerId));
    await writeAuditLog({
      actorUserId,
      action: 'offer.deleted',
      entityType: 'offer',
      entityId: offerId,
    });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('deleteOfferByClinic', error);
  }
}

export async function respondToOfferByDentist(
  offerId: string,
  dentistId: string,
  actorUserId: number,
  status: 'Accepted' | 'Declined'
): Promise<Offer> {
  try {
    const row = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(offers).where(eq(offers.id, offerId)).limit(1);
      if (!existing) {
        const err = new Error('Offer not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }
      if (existing.dentistId !== dentistId) {
        const err = new Error('Only the recipient practitioner can respond to this offer.');
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (existing.status === 'Accepted' || existing.status === 'Declined') {
        const err = new Error(`Offer has already been ${existing.status.toLowerCase()}.`);
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const nextEscrow =
        status === 'Declined' && existing.escrowStatus === 'Holding'
          ? 'Refunded'
          : existing.escrowStatus;

      const [updated] = await tx
        .update(offers)
        .set({ status, escrowStatus: nextEscrow, updatedAt: new Date() })
        .where(eq(offers.id, offerId))
        .returning();

      const [d] = await tx.select({ name: dentists.name }).from(dentists).where(eq(dentists.id, updated.dentistId));
      const [c] = await tx.select({ name: clinics.name, phone: clinics.phone }).from(clinics).where(eq(clinics.id, updated.clinicId));
      return { offer: updated, dentistName: d?.name || '', clinicName: c?.name || '', clinicPhone: c?.phone || '' };
    });

    await writeAuditLog({
      actorUserId,
      action: status === 'Accepted' ? 'offer.accepted' : 'offer.declined',
      entityType: 'offer',
      entityId: offerId,
    });

    return serializeOfferRow({ ...row, revealClinicPhone: status === 'Accepted' });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('respondToOfferByDentist', error);
  }
}

export async function counterOfferByDentist(
  offerId: string,
  dentistId: string,
  actorUserId: number,
  counter: { proposedRate: string; proposedDays?: string[]; note: string }
): Promise<Offer> {
  try {
    const row = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(offers).where(eq(offers.id, offerId)).limit(1);
      if (!existing) {
        const err = new Error('Offer not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }
      if (existing.dentistId !== dentistId) {
        const err = new Error('Only the recipient practitioner can counter this offer.');
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (existing.status === 'Accepted' || existing.status === 'Declined') {
        const err = new Error(`Cannot counter an offer that is already ${existing.status}.`);
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const [updated] = await tx
        .update(offers)
        .set({
          status: 'Countered',
          counterProposedRate: counter.proposedRate,
          counterProposedDays: counter.proposedDays?.length ? counter.proposedDays : existing.selectedDays,
          counterNote: counter.note,
          counterTimestamp: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(offers.id, offerId))
        .returning();

      const [d] = await tx.select({ name: dentists.name }).from(dentists).where(eq(dentists.id, updated.dentistId));
      const [c] = await tx.select({ name: clinics.name, phone: clinics.phone }).from(clinics).where(eq(clinics.id, updated.clinicId));
      return { offer: updated, dentistName: d?.name || '', clinicName: c?.name || '', clinicPhone: c?.phone || '' };
    });

    await writeAuditLog({
      actorUserId,
      action: 'offer.countered',
      entityType: 'offer',
      entityId: offerId,
      metadata: { proposedRate: counter.proposedRate },
    });

    return serializeOfferRow({ ...row, revealClinicPhone: false });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('counterOfferByDentist', error);
  }
}

export async function releaseEscrowByClinic(
  offerId: string,
  clinicId: string,
  actorUserId: number
): Promise<Offer> {
  try {
    const row = await db.transaction(async (tx) => {
      const [existing] = await tx.select().from(offers).where(eq(offers.id, offerId)).limit(1);
      if (!existing) {
        const err = new Error('Offer not found.');
        (err as Error & { statusCode?: number }).statusCode = 404;
        throw err;
      }
      if (existing.clinicId !== clinicId) {
        const err = new Error('Only the issuing clinic can release escrow funds.');
        (err as Error & { statusCode?: number }).statusCode = 403;
        throw err;
      }
      if (existing.status !== 'Accepted' || existing.escrowStatus !== 'Holding') {
        const err = new Error('Escrow can only be released for accepted offers currently holding funds.');
        (err as Error & { statusCode?: number }).statusCode = 400;
        throw err;
      }

      const [updated] = await tx
        .update(offers)
        .set({ escrowStatus: 'Released', updatedAt: new Date() })
        .where(eq(offers.id, offerId))
        .returning();

      const [d] = await tx.select({ name: dentists.name }).from(dentists).where(eq(dentists.id, updated.dentistId));
      const [c] = await tx.select({ name: clinics.name, phone: clinics.phone }).from(clinics).where(eq(clinics.id, updated.clinicId));
      return { offer: updated, dentistName: d?.name || '', clinicName: c?.name || '', clinicPhone: c?.phone || '' };
    });

    await writeAuditLog({
      actorUserId,
      action: 'escrow.released',
      entityType: 'offer',
      entityId: offerId,
      metadata: { amount: row.offer.escrowAmount },
    });

    return serializeOfferRow({ ...row, revealClinicPhone: true });
  } catch (error) {
    if ((error as Error & { statusCode?: number }).statusCode) throw error;
    wrapDbError('releaseEscrowByClinic', error);
  }
}

export async function listOfferMessages(
  offerId: string,
  viewer: AppUserContext
): Promise<{ messages: OfferMessage[]; notFound: boolean; forbidden: boolean }> {
  try {
    const access = await getOfferByIdForViewer(offerId, viewer);
    if (!access.offer) {
      return { messages: [], notFound: !access.forbidden, forbidden: access.forbidden };
    }

    const rows = await db
      .select()
      .from(offerMessages)
      .where(eq(offerMessages.offerId, offerId))
      .orderBy(asc(offerMessages.createdAt))
      .limit(200);

    return {
      notFound: false,
      forbidden: false,
      messages: rows.map((r) => ({
        id: r.id,
        offerId: r.offerId,
        senderName: r.senderName,
        senderRole: r.senderRole,
        body: r.body,
        isSelf: r.senderUserId === viewer.id,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  } catch (error) {
    wrapDbError('listOfferMessages', error);
  }
}

export async function postOfferMessage(
  offerId: string,
  viewer: AppUserContext,
  body: string
): Promise<{ message: OfferMessage | null; notFound: boolean; forbidden: boolean }> {
  try {
    const access = await getOfferByIdForViewer(offerId, viewer);
    if (!access.offer) {
      return { message: null, notFound: !access.forbidden, forbidden: access.forbidden };
    }

    let senderName = viewer.displayName || viewer.email;
    if (viewer.role === 'dentist' && viewer.dentistId) {
      const [d] = await db
        .select({ name: dentists.name })
        .from(dentists)
        .where(eq(dentists.id, viewer.dentistId))
        .limit(1);
      if (d) senderName = d.name;
    } else if (viewer.role === 'clinic' && viewer.clinicId) {
      const [c] = await db
        .select({ name: clinics.name })
        .from(clinics)
        .where(eq(clinics.id, viewer.clinicId))
        .limit(1);
      if (c) senderName = c.name;
    }

    const [inserted] = await db
      .insert(offerMessages)
      .values({
        id: `msg-${crypto.randomUUID()}`,
        offerId,
        senderUserId: viewer.id,
        senderName,
        senderRole: viewer.role!,
        body,
      })
      .returning();

    return {
      notFound: false,
      forbidden: false,
      message: {
        id: inserted.id,
        offerId: inserted.offerId,
        senderName: inserted.senderName,
        senderRole: inserted.senderRole,
        body: inserted.body,
        isSelf: true,
        createdAt: inserted.createdAt.toISOString(),
      },
    };
  } catch (error) {
    wrapDbError('postOfferMessage', error);
  }
}

export async function createMpesaTransaction(params: {
  clinicId: string;
  phone: string;
  amount: number;
  offerId?: string;
  checkoutRequestId?: string;
  merchantRequestId?: string;
}) {
  try {
    const checkoutRequestId =
      params.checkoutRequestId || `ws_CO_${Date.now()}_${crypto.randomInt(10000, 99999)}`;
    const merchantRequestId =
      params.merchantRequestId || `MR_${Date.now()}_${crypto.randomInt(1000, 9999)}`;

    const [inserted] = await db
      .insert(mpesaTransactions)
      .values({
        checkoutRequestId,
        merchantRequestId,
        clinicId: params.clinicId,
        phone: params.phone,
        amount: params.amount,
        offerId: params.offerId ?? null,
        transactionStatus: 'Pending',
      })
      .returning();

    return inserted;
  } catch (error) {
    wrapDbError('createMpesaTransaction', error);
  }
}

export async function getAndSettleMpesaTransaction(
  checkoutRequestId: string,
  clinicId: string,
  simulateWhenNoKeys: boolean
) {
  try {
    const [tx] = await db
      .select()
      .from(mpesaTransactions)
      .where(eq(mpesaTransactions.checkoutRequestId, checkoutRequestId))
      .limit(1);

    if (!tx) return { tx: null, forbidden: false };
    if (tx.clinicId !== clinicId) return { tx: null, forbidden: true };

    if (tx.transactionStatus === 'Pending' && simulateWhenNoKeys) {
      const receipt = `SLK${crypto.randomInt(10000000, 99999999)}`;
      const [updated] = await db
        .update(mpesaTransactions)
        .set({
          transactionStatus: 'Completed',
          mpesaReceiptNumber: receipt,
          updatedAt: new Date(),
        })
        .where(eq(mpesaTransactions.checkoutRequestId, checkoutRequestId))
        .returning();
      return { tx: updated, forbidden: false };
    }

    return { tx, forbidden: false };
  } catch (error) {
    wrapDbError('getAndSettleMpesaTransaction', error);
  }
}

export async function applyMpesaCallback(params: {
  checkoutRequestId: string;
  resultCode: number;
  receiptNumber?: string;
  payloadHash?: string;
}): Promise<{ duplicate: boolean; updated: boolean }> {
  try {
    const [tx] = await db
      .select()
      .from(mpesaTransactions)
      .where(eq(mpesaTransactions.checkoutRequestId, params.checkoutRequestId))
      .limit(1);
    if (!tx) return { duplicate: false, updated: false };

    if (params.payloadHash) {
      const recorded = await recordPaymentEvent({
        checkoutRequestId: params.checkoutRequestId,
        eventType: 'stk_callback',
        payloadHash: params.payloadHash,
        resultCode: params.resultCode,
      });
      if (recorded.duplicate) {
        return { duplicate: true, updated: false };
      }
    }

    if (tx.transactionStatus !== 'Pending') {
      return { duplicate: true, updated: false };
    }

    if (params.resultCode === 0) {
      if (!params.receiptNumber) {
        return { duplicate: false, updated: false };
      }
      await db
        .update(mpesaTransactions)
        .set({
          transactionStatus: 'Completed',
          mpesaReceiptNumber: params.receiptNumber,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(mpesaTransactions.checkoutRequestId, params.checkoutRequestId),
            eq(mpesaTransactions.transactionStatus, 'Pending')
          )
        );
      return { duplicate: false, updated: true };
    }

    await db
      .update(mpesaTransactions)
      .set({
        transactionStatus: 'Failed',
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(mpesaTransactions.checkoutRequestId, params.checkoutRequestId),
          eq(mpesaTransactions.transactionStatus, 'Pending')
        )
      );
    return { duplicate: false, updated: true };
  } catch (error) {
    wrapDbError('applyMpesaCallback', error);
  }
}

export async function getMarketAnalyticsCounts(): Promise<{
  verifiedPractitionersCount: number;
  activeOffersCount: number;
}> {
  try {
    const [verifiedRes] = await db
      .select({ value: count() })
      .from(dentists)
      .where(and(eq(dentists.isVerified, true), eq(dentists.isVisible, true)));
    const [activeOffersRes] = await db
      .select({ value: count() })
      .from(offers)
      .where(inArray(offers.status, ['Pending', 'Countered']));

    return {
      verifiedPractitionersCount: Number(verifiedRes?.value ?? 0),
      activeOffersCount: Number(activeOffersRes?.value ?? 0),
    };
  } catch (error) {
    wrapDbError('getMarketAnalyticsCounts', error);
  }
}
