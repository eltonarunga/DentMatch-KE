import { getOptionalIdToken, getRequiredIdToken } from './firebase';
import type {
  AuthUser,
  ClinicProfile,
  Dentist,
  DentistDocument,
  KMPDCVerificationResult,
  MarketAnalytics,
  MpesaQueryResponse,
  Offer,
  OfferMessage,
  OfferStatus,
  STKPushResponse,
  UserRole,
} from './types';

export type {
  ClinicProfile,
  Dentist,
  DentistDocument,
  KMPDCVerificationResult,
  MarketAnalytics,
  Offer,
  OfferMessage,
  UserRole,
} from './types';

async function request<T>(
  url: string,
  options: RequestInit & { auth?: 'required' | 'optional' | 'none' } = {}
): Promise<T> {
  const { auth = 'required', headers: customHeaders, ...rest } = options;
  const headers: Record<string, string> = {
    ...(rest.body ? { 'Content-Type': 'application/json' } : {}),
    ...(customHeaders as Record<string, string> | undefined),
  };

  if (auth === 'required') {
    const token = await getRequiredIdToken();
    headers.Authorization = `Bearer ${token}`;
  } else if (auth === 'optional') {
    const token = await getOptionalIdToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const res = await fetch(url, { ...rest, headers });
  const text = await res.text();
  let payload: Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  if (!res.ok) {
    const message = payload.error || payload.message || `Request failed with status ${res.status}`;
    throw new Error(String(message));
  }

  return payload as T;
}

export const ApiService = {
  async verifyKmpdcLicense(license: string): Promise<KMPDCVerificationResult> {
    const cleaned = license.trim();
    if (!cleaned) {
      return { verified: false, message: 'Please enter a KMPDC license number.' };
    }
    const res = await fetch(`/api/kmpdc/verify/${encodeURIComponent(cleaned)}`);
    const text = await res.text();
    const payload = text
      ? (JSON.parse(text) as KMPDCVerificationResult)
      : { verified: false, message: 'Empty response' };
    if (!res.ok && res.status !== 404) {
      throw new Error(payload.message || 'KMPDC verification service unavailable');
    }
    return payload;
  },

  async getCurrentUser(): Promise<AuthUser> {
    const data = await request<{ user: AuthUser }>('/api/auth/me');
    return data.user;
  },

  registerAccount(params: {
    role: UserRole;
    phone?: string;
    name?: string;
  }): Promise<{ success: boolean; user: AuthUser; isNewUser: boolean }> {
    return request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  },

  async getDentists(): Promise<Dentist[]> {
    const data = await request<{ dentists: Dentist[] }>('/api/dentists', { auth: 'optional' });
    return data.dentists;
  },

  getDentistById(id: string): Promise<Dentist> {
    return request<Dentist>(`/api/dentists/${encodeURIComponent(id)}`, { auth: 'optional' });
  },

  updateDentistProfile(id: string, updates: Partial<Dentist>): Promise<Dentist> {
    return request<Dentist>(`/api/dentists/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async uploadDentistDocument(
    id: string,
    file: { name: string; type: string; sizeBytes: number }
  ): Promise<DentistDocument> {
    const data = await request<{ document: DentistDocument }>(
      `/api/dentists/${encodeURIComponent(id)}/documents`,
      {
        method: 'POST',
        body: JSON.stringify(file),
      }
    );
    return data.document;
  },

  getClinicProfile(): Promise<ClinicProfile> {
    return request<ClinicProfile>('/api/clinics/me');
  },

  updateClinicProfile(updates: Partial<ClinicProfile>): Promise<ClinicProfile> {
    return request<ClinicProfile>('/api/clinics/me', {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async getOffers(): Promise<Offer[]> {
    const data = await request<{ offers: Offer[] }>('/api/offers');
    return data.offers;
  },

  getOfferById(id: string): Promise<Offer> {
    return request<Offer>(`/api/offers/${encodeURIComponent(id)}`);
  },

  createOffer(offerData: {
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
    return request('/api/offers', {
      method: 'POST',
      body: JSON.stringify(offerData),
    });
  },

  async updateOffer(
    id: string,
    updates: { salaryValue?: number; dates?: string; additionalNotes?: string }
  ): Promise<Offer> {
    const data = await request<{ offer: Offer }>(`/api/offers/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
    return data.offer;
  },

  async deleteOffer(id: string): Promise<void> {
    await request<{ success: boolean }>(`/api/offers/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  updateOfferStatus(
    id: string,
    status: Extract<OfferStatus, 'Accepted' | 'Declined'>
  ): Promise<{ success: boolean; offer: Offer }> {
    return request(`/api/offers/${encodeURIComponent(id)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  releaseOfferEscrow(id: string): Promise<{ success: boolean; offer: Offer }> {
    return request(`/api/offers/${encodeURIComponent(id)}/release-escrow`, {
      method: 'POST',
    });
  },

  counterOffer(
    id: string,
    counterData: { proposedRate: string; proposedDays: string[]; note: string }
  ): Promise<{ success: boolean; offer: Offer; message: string }> {
    return request(`/api/offers/${encodeURIComponent(id)}/counter`, {
      method: 'POST',
      body: JSON.stringify(counterData),
    });
  },

  async getOfferMessages(offerId: string): Promise<OfferMessage[]> {
    const data = await request<{ messages: OfferMessage[] }>(
      `/api/offers/${encodeURIComponent(offerId)}/messages`
    );
    return data.messages;
  },

  async sendOfferMessage(offerId: string, body: string): Promise<OfferMessage> {
    const data = await request<{ message: OfferMessage }>(
      `/api/offers/${encodeURIComponent(offerId)}/messages`,
      {
        method: 'POST',
        body: JSON.stringify({ body }),
      }
    );
    return data.message;
  },

  initiateMpesaStkPush(phone: string, amount: number, offerId?: string): Promise<STKPushResponse> {
    return request<STKPushResponse>('/api/mpesa/stkpush', {
      method: 'POST',
      body: JSON.stringify({ phone, amount, offerId }),
    });
  },

  queryMpesaStatus(checkoutRequestId: string): Promise<MpesaQueryResponse> {
    return request<MpesaQueryResponse>(`/api/mpesa/query/${encodeURIComponent(checkoutRequestId)}`);
  },

  getMarketAnalytics(): Promise<MarketAnalytics> {
    return request<MarketAnalytics>('/api/analytics/rates', { auth: 'none' });
  },
};
