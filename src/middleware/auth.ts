import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { clinics, dentists, users } from '../db/schema.ts';
import type { UserRole } from '../lib/types.ts';

export interface AppUserContext {
  id: number;
  uid: string;
  email: string;
  displayName: string | null;
  phone: string | null;
  role: UserRole | null;
  dentistId: string | null;
  clinicId: string | null;
}

export interface AuthRequest extends Request {
  firebaseUser?: DecodedIdToken;
  appUser?: AppUserContext;
}

async function resolveAppUserByUid(uid: string): Promise<AppUserContext | null> {
  const userRows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (userRows.length === 0) return null;

  const u = userRows[0];
  let dentistId: string | null = null;
  let clinicId: string | null = null;

  if (u.role === 'dentist') {
    const d = await db
      .select({ id: dentists.id })
      .from(dentists)
      .where(eq(dentists.userId, u.id))
      .limit(1);
    dentistId = d[0]?.id ?? null;
  } else if (u.role === 'clinic') {
    const c = await db
      .select({ id: clinics.id })
      .from(clinics)
      .where(eq(clinics.userId, u.id))
      .limit(1);
    clinicId = c[0]?.id ?? null;
  }

  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    phone: u.phone,
    role: u.role,
    dentistId,
    clinicId,
  };
}

function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  return token || null;
}

export async function optionalAuth(
  req: AuthRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    next();
    return;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    req.firebaseUser = decoded;
    req.appUser = (await resolveAppUserByUid(decoded.uid)) ?? undefined;
  } catch {
    // Treat invalid optional bearer token as anonymous viewer
  }
  next();
}

export async function requireFirebaseAuth(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }

  try {
    req.firebaseUser = await adminAuth.verifyIdToken(token);
  } catch (error) {
    console.error('[DentMatch Auth] Token verification failed:', error);
    res.status(401).json({ error: 'Your session is invalid or expired. Please sign in again.' });
    return;
  }

  try {
    req.appUser = (await resolveAppUserByUid(req.firebaseUser.uid)) ?? undefined;
    next();
  } catch (error) {
    console.error('[DentMatch Auth] Failed to resolve user account:', error);
    res.status(500).json({ error: 'Unable to load account details right now.' });
  }
}

export async function requireAccount(
  req: AuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  await requireFirebaseAuth(req, res, () => {
    if (!req.appUser || !req.appUser.role) {
      res.status(403).json({
        error: 'Please finish selecting your account type (Dentist or Clinic) first.',
      });
      return;
    }
    next();
  });
}

export function requireRole(role: UserRole) {
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    if (!req.appUser || !req.appUser.role) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (req.appUser.role !== role) {
      res.status(403).json({ error: `This action is restricted to ${role} accounts.` });
      return;
    }
    if (role === 'dentist' && !req.appUser.dentistId) {
      res.status(404).json({ error: 'Dentist profile not initialized.' });
      return;
    }
    if (role === 'clinic' && !req.appUser.clinicId) {
      res.status(404).json({ error: 'Clinic profile not initialized.' });
      return;
    }
    next();
  };
}
