export type UserRole = 'dentist' | 'clinic';

export interface DentistEducation {
  degree: string;
  school: string;
  year: string;
}

export interface DentistHistoryItem {
  role: string;
  clinic: string;
  duration: string;
}

export interface DentistDocument {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  uploadedAt: string;
  status: 'Verified' | 'Pending Review';
}

export interface Dentist {
  id: string;
  name: string;
  phone?: string;
  specialty: string;
  location: string;
  experience: string;
  expectedSalary: string;
  license: string;
  rating: number;
  avatarInitials: string;
  isVerified: boolean;
  verificationStatus?: 'Verified' | 'Pending Manual Review' | 'Unverified';
  isVisible?: boolean;
  status: 'Available' | 'In Locum' | 'Off-Duty';
  bio: string;
  education: DentistEducation;
  history: DentistHistoryItem[];
  equipment: string[];
  documents?: DentistDocument[];
  locumDailyRate: number;
  permanentMonthlyRate: number;
}

export interface ClinicProfile {
  id: string;
  name: string;
  location: string;
  phone: string;
  email: string;
  kmpdc: string;
  chairs: string;
  equipment: string[];
  isVerified: boolean;
}

export type OfferStatus = 'Pending' | 'Accepted' | 'Declined' | 'Countered';
export type EscrowStatus = 'None' | 'Holding' | 'Released' | 'Refunded';

export interface CounterOfferDetails {
  proposedRate: string;
  proposedDays: string[];
  note: string;
  timestamp: string;
}

export interface Offer {
  id: string;
  dentistId: string;
  dentistName: string;
  clinicId: string;
  clinicName: string;
  clinicLocation: string;
  clinicPhone: string;
  role: string;
  dates: string;
  rate: string;
  salaryValue: number;
  positionType: 'locum' | 'permanent';
  selectedDays: string[];
  equipment: string[];
  timeAgo: string;
  status: OfferStatus;
  additionalNotes: string;
  escrowStatus: EscrowStatus;
  escrowAmount?: number;
  mpesaCheckoutRequestId?: string;
  mpesaReceiptNumber?: string;
  counterOffer?: CounterOfferDetails;
  createdAt: string;
}

export interface OfferMessage {
  id: string;
  offerId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  isSelf: boolean;
  createdAt: string;
}

export interface KMPDCRecord {
  licenseNumber: string;
  practitionerName: string;
  specialty: string;
  qualifications: string;
  registrationYear: string;
  status: 'Active' | 'Suspended' | 'Pending Renewal';
  county: string;
}

export interface KMPDCVerificationResult {
  verified: boolean;
  formatValid?: boolean;
  verificationSource?: 'KMPDC_REGISTRY' | 'FORMAT_CHECK';
  data?: KMPDCRecord;
  message: string;
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  displayName?: string | null;
  phone?: string | null;
  role: UserRole | null;
  needsRoleSelection: boolean;
  dentistId?: string | null;
  clinicId?: string | null;
  dentistProfile?: Dentist;
  clinicProfile?: ClinicProfile;
}

export interface STKPushResponse {
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResponseCode: string;
  ResponseDescription: string;
  CustomerMessage: string;
  amount: number;
  phone: string;
  offerId?: string;
}

export interface MpesaQueryResponse {
  ResponseCode: string;
  ResponseDescription: string;
  MerchantRequestID: string;
  CheckoutRequestID: string;
  ResultCode: string;
  ResultDesc: string;
  transactionStatus: 'Pending' | 'Completed' | 'Failed';
  mpesaReceiptNumber?: string;
  amount?: number;
}

export interface MarketBenchmark {
  county: string;
  locumDailyMedian: number;
  permanentMonthlyMedian: number;
  demandIndex: string;
}

export interface MarketAnalytics {
  benchmarks: MarketBenchmark[];
  verifiedPractitionersCount: number;
  activeOffersCount: number;
  averageTimeToMatchHours: number;
}
