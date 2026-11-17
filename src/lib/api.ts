import { SessionStore } from './dataStore';
import type {
  AuthSession,
  AuthUser,
  ClinicProfile,
  Dentist,
  DentistDocument,
  KMPDCVerificationResult,
  MarketAnalytics,
  MpesaQueryResponse,
  Offer,
  OfferStatus,
  STKPushResponse,
  UserRole,
} from './types';

export type {
  AuthSession,
  AuthUser,
  ClinicProfile,
  Dentist,
  DentistDocument,
  KMPDCVerificationResult,
  MarketAnalytics,
  MpesaQueryResponse,
  Offer,
  STKPushResponse,
  UserRole,
} from './types';

function getAuthHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  const token = SessionStore.getToken();
  return token
    ? { ...extraHeaders, Authorization: `Bearer ${token}` }
    : extraHeaders;
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const text = await res.text();
  const payload = text ? JSON.parse(text) : {};
  if (!res.ok) {
    const message =
      (payload && typeof payload === 'object' && ('error' in payload ? payload.error : payload.message)) ||
      `Request failed with status ${res.status}`;
    throw new Error(String(message));
  }
  return payload as T;
}

export const ApiService = {
  // 1. KMPDC License Lookup
  async verifyKmpdcLicense(license: string): Promise<KMPDCVerificationResult> {
    const cleaned = license.trim();
    if (!cleaned) {
      return { verified: false, message: 'Please enter a KMPDC license number.' };
    }
    const res = await fetch(`/api/kmpdc/verify/${encodeURIComponent(cleaned)}`);
    const text = await res.text();
    const payload = text ? (JSON.parse(text) as KMPDCVerificationResult) : { verified: false, message: 'Empty response' };
    if (!res.ok && res.status !== 404) {
      throw new Error(payload.message || 'KMPDC verification service unavailable');
    }
    return payload;
  },

  // 2. Auth OTP Send, Verify & Current Session
  async sendPhoneOtp(
    phone: string,
    role: UserRole = 'dentist'
  ): Promise<{ success: boolean; phone: string; message: string; debugCode?: string; error?: string }> {
    const res = await fetch('/api/auth/otp/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, role }),
    });
    return parseJsonResponse(res);
  },

  async verifyPhoneOtp(phone: string, code: string, role: UserRole = 'dentist'): Promise<AuthSession> {
    const res = await fetch('/api/auth/otp/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone, code, role }),
    });
    const session = await parseJsonResponse<AuthSession>(res);
    if (session.success && session.token && session.user) {
      SessionStore.setSession(session.token, session.user);
    }
    return session;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const res = await fetch('/api/auth/me', {
      headers: getAuthHeaders(),
    });
    const data = await parseJsonResponse<{ user: AuthUser }>(res);
    SessionStore.updateUser(data.user);
    return data.user;
  },

  logout(): void {
    SessionStore.clear();
  },

  // 3. Dentists Marketplace
  async getDentists(params?: { specialty?: string; location?: string; search?: string }): Promise<Dentist[]> {
    const searchParams = new URLSearchParams();
    if (params?.specialty) searchParams.append('specialty', params.specialty);
    if (params?.location) searchParams.append('location', params.location);
    if (params?.search) searchParams.append('search', params.search);

    const query = searchParams.toString();
    const res = await fetch(query ? `/api/dentists?${query}` : '/api/dentists', {
      headers: getAuthHeaders(),
    });
    const data = await parseJsonResponse<{ total: number; dentists: Dentist[] }>(res);
    return data.dentists;
  },

  async getDentistById(id: string): Promise<Dentist> {
    const res = await fetch(`/api/dentists/${encodeURIComponent(id)}`, {
      headers: getAuthHeaders(),
    });
    return parseJsonResponse<Dentist>(res);
  },

  async updateDentistProfile(id: string, updates: Partial<Dentist>): Promise<Dentist> {
    const res = await fetch(`/api/dentists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(updates),
    });
    const updated = await parseJsonResponse<Dentist>(res);
    const current = SessionStore.getUser();
    if (current && current.dentistId === id) {
      SessionStore.updateUser({ ...current, dentistProfile: updated });
    }
    return updated;
  },

  async uploadDentistDocument(
    id: string,
    file: { name: string; type: string; sizeBytes: number }
  ): Promise<DentistDocument> {
    const res = await fetch(`/api/dentists/${encodeURIComponent(id)}/documents`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(file),
    });
    const data = await parseJsonResponse<{ document: DentistDocument }>(res);
    return data.document;
  },

  // 4. Clinic Profile
  async getClinicProfile(): Promise<ClinicProfile> {
    const res = await fetch('/api/clinics/me', {
      headers: getAuthHeaders(),
    });
    return parseJsonResponse<ClinicProfile>(res);
  },

  async updateClinicProfile(updates: Partial<ClinicProfile>): Promise<ClinicProfile> {
    const res = await fetch('/api/clinics/me', {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(updates),
    });
    const updated = await parseJsonResponse<ClinicProfile>(res);
    const current = SessionStore.getUser();
    if (current && current.role === 'clinic') {
      SessionStore.updateUser({ ...current, clinicProfile: updated });
    }
    return updated;
  },

  // 5. Reverse-Recruitment Offers
  async getOffers(filter?: { dentistId?: string; status?: string }): Promise<Offer[]> {
    const searchParams = new URLSearchParams();
    if (filter?.dentistId) searchParams.append('dentistId', filter.dentistId);
    if (filter?.status) searchParams.append('status', filter.status);

    const query = searchParams.toString();
    const res = await fetch(query ? `/api/offers?${query}` : '/api/offers', {
      headers: getAuthHeaders(),
    });
    const data = await parseJsonResponse<{ total: number; offers: Offer[] }>(res);
    return data.offers;
  },

  async getOfferById(id: string): Promise<Offer> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
      headers: getAuthHeaders(),
    });
    return parseJsonResponse<Offer>(res);
  },

  async createOffer(offerData: {
    dentistId: string;
    dates: string;
    salaryValue: number;
    positionType: 'locum' | 'permanent';
    selectedDays: string[];
    equipment: string[];
    clinicLocation?: string;
    additionalNotes?: string;
    enableEscrow?: boolean;
    mpesaCheckoutRequestId?: string;
  }): Promise<{ success: boolean; offer: Offer; whatsappNotificationSent: boolean; message: string }> {
    const res = await fetch('/api/offers', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(offerData),
    });
    return parseJsonResponse(res);
  },

  async updateOffer(
    id: string,
    updates: { salaryValue?: number; dates?: string; additionalNotes?: string }
  ): Promise<Offer> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(updates),
    });
    const data = await parseJsonResponse<{ success: boolean; offer: Offer }>(res);
    return data.offer;
  },

  async deleteOffer(id: string): Promise<void> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: getAuthHeaders(),
    });
    await parseJsonResponse<{ success: boolean }>(res);
  },

  async updateOfferStatus(
    id: string,
    status: Extract<OfferStatus, 'Accepted' | 'Declined'>
  ): Promise<{ success: boolean; offer: Offer }> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status }),
    });
    return parseJsonResponse(res);
  },

  async releaseOfferEscrow(id: string): Promise<{ success: boolean; offer: Offer }> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}/release-escrow`, {
      method: 'POST',
      headers: getAuthHeaders(),
    });
    return parseJsonResponse(res);
  },

  async counterOffer(
    id: string,
    counterData: { proposedRate: string; proposedDays: string[]; note: string }
  ): Promise<{ success: boolean; offer: Offer; message: string }> {
    const res = await fetch(`/api/offers/${encodeURIComponent(id)}/counter`, {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(counterData),
    });
    return parseJsonResponse(res);
  },

  // 6. Lipa Na M-Pesa STK Push
  async initiateMpesaStkPush(phone: string, amount: number, offerId?: string): Promise<STKPushResponse> {
    const res = await fetch('/api/mpesa/stkpush', {
      method: 'POST',
      headers: getAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ phone, amount, offerId }),
    });
    return parseJsonResponse<STKPushResponse>(res);
  },

  async queryMpesaStatus(checkoutRequestId: string): Promise<MpesaQueryResponse> {
    const res = await fetch(`/api/mpesa/query/${encodeURIComponent(checkoutRequestId)}`, {
      headers: getAuthHeaders(),
    });
    return parseJsonResponse<MpesaQueryResponse>(res);
  },

  // 7. Analytics
  async getMarketAnalytics(): Promise<MarketAnalytics> {
    const res = await fetch('/api/analytics/rates');
    return parseJsonResponse<MarketAnalytics>(res);
  },
};
