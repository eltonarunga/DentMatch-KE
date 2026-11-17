import express, { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = parseInt(process.env.PORT || "3000", 10);

// Basic Security Headers
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

app.use(express.json({ limit: "2mb" }));

// ----------------------------------------------------
// DOMAIN INTERFACES
// ----------------------------------------------------
export type UserRole = "dentist" | "clinic";

export interface DentistDocumentRecord {
  id: string;
  name: string;
  type: string;
  sizeBytes: number;
  uploadedAt: string;
  status: "Verified" | "Pending Review";
}

export interface DentistRecord {
  id: string;
  name: string;
  phone: string;
  specialty: string;
  location: string;
  experience: string;
  expectedSalary: string;
  license: string;
  rating: number;
  avatarInitials: string;
  isVerified: boolean;
  verificationStatus: "Verified" | "Pending Manual Review" | "Unverified";
  isVisible: boolean;
  status: "Available" | "In Locum" | "Off-Duty";
  bio: string;
  education: {
    degree: string;
    school: string;
    year: string;
  };
  history: Array<{
    role: string;
    clinic: string;
    duration: string;
  }>;
  equipment: string[];
  documents: DentistDocumentRecord[];
  locumDailyRate: number;
  permanentMonthlyRate: number;
}

export interface ClinicRecord {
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

export interface OfferRecord {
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
  positionType: "locum" | "permanent";
  selectedDays: string[];
  equipment: string[];
  timeAgo: string;
  status: "Pending" | "Accepted" | "Declined" | "Countered";
  additionalNotes: string;
  escrowStatus: "None" | "Holding" | "Released" | "Refunded";
  escrowAmount?: number;
  mpesaCheckoutRequestId?: string;
  mpesaReceiptNumber?: string;
  counterOffer?: {
    proposedRate: string;
    proposedDays: string[];
    note: string;
    timestamp: string;
  };
  createdAt: string;
}

export interface MpesaTransactionRecord {
  checkoutRequestId: string;
  merchantRequestId: string;
  clinicId: string;
  phone: string;
  amount: number;
  offerId?: string;
  transactionStatus: "Pending" | "Completed" | "Failed";
  mpesaReceiptNumber?: string;
  createdAt: string;
}

export interface KMPDCRecord {
  licenseNumber: string;
  practitionerName: string;
  specialty: string;
  qualifications: string;
  registrationYear: string;
  status: "Active" | "Suspended" | "Pending Renewal";
  county: string;
}

interface PersistedDatabase {
  dentists: DentistRecord[];
  clinics: ClinicRecord[];
  offers: OfferRecord[];
  mpesaTransactions: Record<string, MpesaTransactionRecord>;
}

interface AuthPayload {
  userId: string;
  phone: string;
  role: UserRole;
  dentistId?: string;
  clinicId?: string;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  auth?: AuthPayload;
}

// ----------------------------------------------------
// OFFICIAL KMPDC SEED REGISTRY
// ----------------------------------------------------
const KMPDC_REGISTRY: Record<string, KMPDCRecord> = {
  A4930: {
    licenseNumber: "A4930",
    practitionerName: "Dr. David Omondi",
    specialty: "Orthodontics Specialist",
    qualifications: "BDS (UoN), MDS Ortho (UoN)",
    registrationYear: "2018",
    status: "Active",
    county: "Nairobi",
  },
  B8304: {
    licenseNumber: "B8304",
    practitionerName: "Dr. Sarah Kimani",
    specialty: "General Dentistry",
    qualifications: "BDS (Moi University)",
    registrationYear: "2022",
    status: "Active",
    county: "Mombasa",
  },
  C5921: {
    licenseNumber: "C5921",
    practitionerName: "Dr. Kevin Mutua",
    specialty: "Oral & Maxillofacial Surgery",
    qualifications: "BDS (UoN), MMed Oral Surg (UoN)",
    registrationYear: "2016",
    status: "Active",
    county: "Nairobi",
  },
  D1042: {
    licenseNumber: "D1042",
    practitionerName: "Dr. Amina Abdi",
    specialty: "Pediatric Dentistry",
    qualifications: "BDS (UoN), MSc Paediatric Dentistry",
    registrationYear: "2020",
    status: "Active",
    county: "Kisumu",
  },
  E7719: {
    licenseNumber: "E7719",
    practitionerName: "Dr. Brian Kiprop",
    specialty: "Periodontics & Implantology",
    qualifications: "BDS (Moi), Fellowship Implantology",
    registrationYear: "2019",
    status: "Active",
    county: "Eldoret",
  },
};

// ----------------------------------------------------
// DURABLE JSON STORAGE (.data/db.json)
// ----------------------------------------------------
const DATA_DIR = path.join(process.cwd(), ".data");
const DB_FILE = path.join(DATA_DIR, "db.json");
const SECRET_FILE = path.join(DATA_DIR, ".session-secret");

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function resolveSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  ensureDataDir();
  if (fs.existsSync(SECRET_FILE)) {
    const existing = fs.readFileSync(SECRET_FILE, "utf8").trim();
    if (existing.length >= 32) return existing;
  }
  const generated = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
  return generated;
}

const SESSION_SECRET = resolveSessionSecret();
const IS_DEMO_OTP_MODE = !process.env.AFRICASTALKING_API_KEY && process.env.ALLOW_DEMO_OTP !== "false";

function createSeedData(): PersistedDatabase {
  return {
    dentists: [
      {
        id: "dentist-842",
        name: "Dr. David Omondi",
        phone: "+254712345678",
        specialty: "Orthodontics Specialist",
        location: "Nairobi (Kilimani / Westlands)",
        experience: "8 Years",
        expectedSalary: "KSh 15k+ / day",
        license: "A4930",
        rating: 4.9,
        avatarInitials: "DO",
        isVerified: true,
        verificationStatus: "Verified",
        isVisible: true,
        status: "Available",
        bio: "Passionate orthodontist experienced with both traditional fixed appliances and clear aligners (Itero / Invisalign). Highly committed to patient satisfaction and clinical excellence.",
        education: {
          degree: "Master of Dental Surgery (MDS) in Orthodontics",
          school: "University of Nairobi",
          year: "2018",
        },
        history: [
          { role: "Senior Orthodontist", clinic: "Nairobi Dental Hospital", duration: "2020 - Present" },
          { role: "Resident Dentist", clinic: "Kenyatta National Hospital", duration: "2018 - 2020" },
        ],
        equipment: ["CBCT Scanner", "Itero Element", "Laser Biolase", "Rotary Endo Motor"],
        documents: [
          {
            id: "doc-seed-1",
            name: "KMPDC_Retention_2026_A4930.pdf",
            type: "application/pdf",
            sizeBytes: 245760,
            uploadedAt: new Date(Date.now() - 30 * 86400 * 1000).toISOString(),
            status: "Verified",
          },
        ],
        locumDailyRate: 15000,
        permanentMonthlyRate: 280000,
      },
      {
        id: "dentist-402",
        name: "Dr. Sarah Kimani",
        phone: "+254722998877",
        specialty: "General Dentistry",
        location: "Mombasa (Nyali / CBD)",
        experience: "4 Years",
        expectedSalary: "KSh 12k+ / day",
        license: "B8304",
        rating: 4.8,
        avatarInitials: "SK",
        isVerified: true,
        verificationStatus: "Verified",
        isVisible: true,
        status: "Available",
        bio: "Skilled general dental practitioner with expertise in restorative dentistry, crown & bridge prosthetics, and rotary endodontics. High patient empathy.",
        education: {
          degree: "Bachelor of Dental Surgery (BDS)",
          school: "Moi University",
          year: "2022",
        },
        history: [
          { role: "Dental Officer", clinic: "Coast General Teaching & Referral Hospital", duration: "2023 - Present" },
          { role: "Intern Dentist", clinic: "Mombasa Dental Center", duration: "2022 - 2023" },
        ],
        equipment: ["Digital X-Ray (RVG)", "Class B Autoclave", "Apex Locator"],
        documents: [],
        locumDailyRate: 12000,
        permanentMonthlyRate: 190000,
      },
      {
        id: "dentist-105",
        name: "Dr. Kevin Mutua",
        phone: "+254733445566",
        specialty: "Oral & Maxillofacial Surgery",
        location: "Nairobi (Upper Hill / Parklands)",
        experience: "10 Years",
        expectedSalary: "KSh 25k+ / day",
        license: "C5921",
        rating: 5.0,
        avatarInitials: "KM",
        isVerified: true,
        verificationStatus: "Verified",
        isVisible: true,
        status: "Available",
        bio: "Consultant maxillofacial surgeon handling complex impactions, surgical extractions, dental implants, trauma reconstructions, and outpatient surgical clinics.",
        education: {
          degree: "MMed Oral & Maxillofacial Surgery",
          school: "University of Nairobi",
          year: "2016",
        },
        history: [
          { role: "Consultant Surgeon", clinic: "Aga Khan University Hospital", duration: "2019 - Present" },
          { role: "Senior Registrar", clinic: "Kenyatta National Hospital", duration: "2016 - 2019" },
        ],
        equipment: ["CBCT Scanner", "Piezo Surgery Unit", "Implant Motor", "Nitrous Oxide Sedation"],
        documents: [],
        locumDailyRate: 25000,
        permanentMonthlyRate: 350000,
      },
      {
        id: "dentist-309",
        name: "Dr. Amina Abdi",
        phone: "+254701234890",
        specialty: "Pediatric Dentistry",
        location: "Kisumu (Milimani)",
        experience: "6 Years",
        expectedSalary: "KSh 16k+ / day",
        license: "D1042",
        rating: 4.9,
        avatarInitials: "AA",
        isVerified: true,
        verificationStatus: "Verified",
        isVisible: true,
        status: "Available",
        bio: "Specialist in child oral health, preventive dentistry, pulpotomies, stainless steel crowns, and nitrous oxide behavioral management for anxious young patients.",
        education: {
          degree: "MSc Paediatric Dentistry",
          school: "University of Nairobi",
          year: "2020",
        },
        history: [
          { role: "Pediatric Dentist Lead", clinic: "Victoria Dental Clinic", duration: "2021 - Present" },
          { role: "Dental Officer", clinic: "Jaramogi Oginga Odinga TRH", duration: "2019 - 2021" },
        ],
        equipment: ["Digital X-Ray (RVG)", "Nitrous Oxide Sedation", "Class B Autoclave"],
        documents: [],
        locumDailyRate: 16000,
        permanentMonthlyRate: 220000,
      },
    ],
    clinics: [
      {
        id: "clinic-1",
        name: "Smilecare Dental Clinic",
        location: "Westlands, Nairobi",
        phone: "+254700000000",
        email: "admin@smilecare.co.ke",
        kmpdc: "FAC-89302",
        chairs: "4 fully equipped dental chairs",
        equipment: ["OPG", "Intraoral Camera", "Rotary Endo", "Autoclave Class B"],
        isVerified: true,
      },
    ],
    offers: [
      {
        id: "offer-1",
        dentistId: "dentist-842",
        dentistName: "Dr. David Omondi",
        clinicId: "clinic-1",
        clinicName: "Starlight Dental Clinic",
        clinicLocation: "Kilimani, Nairobi",
        clinicPhone: "+254720000111",
        role: "Locum",
        dates: "15th-17th Nov, 2026",
        rate: "KES 15,000 / day",
        salaryValue: 15000,
        positionType: "locum",
        selectedDays: ["Mon", "Tue", "Wed", "Thu", "Fri"],
        equipment: ["Digital X-Ray (RVG)", "Class B Autoclave", "Rotary Endo Motor"],
        timeAgo: "2 hours ago",
        status: "Pending",
        additionalNotes:
          "We have an upcoming peak orthodontic review schedule. 4 fully equipped chairs and dedicated dental nursing assistant provided.",
        escrowStatus: "Holding",
        escrowAmount: 15000,
        createdAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      },
      {
        id: "offer-2",
        dentistId: "dentist-402",
        dentistName: "Dr. Sarah Kimani",
        clinicId: "clinic-1",
        clinicName: "Prime Dental Center",
        clinicLocation: "Nyali, Mombasa",
        clinicPhone: "+254722112233",
        role: "Permanent",
        dates: "Full Time",
        rate: "KES 250,000 / month",
        salaryValue: 250000,
        positionType: "permanent",
        selectedDays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        equipment: ["CBCT Scanner", "Soft Tissue Laser", "Class B Autoclave"],
        timeAgo: "2 days ago",
        status: "Accepted",
        additionalNotes: "Permanent lead practitioner contract with CPD allowance and health cover.",
        escrowStatus: "None",
        createdAt: new Date(Date.now() - 48 * 3600 * 1000).toISOString(),
      },
    ],
    mpesaTransactions: {},
  };
}

function loadDb(): PersistedDatabase {
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, "utf8");
      const parsed = JSON.parse(raw) as PersistedDatabase;
      if (Array.isArray(parsed.dentists) && Array.isArray(parsed.clinics) && Array.isArray(parsed.offers)) {
        return {
          ...parsed,
          mpesaTransactions: parsed.mpesaTransactions || {},
        };
      }
    } catch (err) {
      console.warn("[DentMatch KE] Failed to parse .data/db.json, re-seeding:", err);
    }
  }
  const seed = createSeedData();
  saveDb(seed);
  return seed;
}

function saveDb(data: PersistedDatabase): void {
  ensureDataDir();
  const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpFile, DB_FILE);
}

const db: PersistedDatabase = loadDb();

// In-Memory OTP Store with expiry & attempt limits
const otpStore: Record<string, { code: string; expiresAt: number; role: UserRole; attempts: number }> = {};

// ----------------------------------------------------
// HELPERS & AUTHENTICATION MIDDLEWARE
// ----------------------------------------------------
function normalizeKenyanPhone(phone: string): string {
  let cleaned = phone.replace(/[\s\-()]/g, "");
  if (cleaned.startsWith("07") || cleaned.startsWith("01")) {
    cleaned = "+254" + cleaned.substring(1);
  } else if (cleaned.startsWith("254")) {
    cleaned = "+" + cleaned;
  } else if (!cleaned.startsWith("+254") && cleaned.length === 9) {
    cleaned = "+254" + cleaned;
  }
  return cleaned;
}

function isValidKenyanPhone(normalizedPhone: string): boolean {
  return /^\+254(7|1)\d{8}$/.test(normalizedPhone);
}

function formatTimeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.max(0, Math.floor(diffMs / 60000));
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min${mins === 1 ? "" : "s"} ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

function signToken(payload: Omit<AuthPayload, "exp">, ttlSeconds = 86400): string {
  const fullPayload: AuthPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const headerB64 = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(fullPayload)).toString("base64url");
  const signingInput = `${headerB64}.${payloadB64}`;
  const signature = crypto.createHmac("sha256", SESSION_SECRET).update(signingInput).digest("base64url");
  return `${signingInput}.${signature}`;
}

function verifyToken(token: string): AuthPayload | null {
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, signatureB64] = parts;
  const signingInput = `${headerB64}.${payloadB64}`;
  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(signingInput).digest("base64url");

  const sigBuf = Buffer.from(signatureB64);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const decoded = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as AuthPayload;
    if (!decoded.exp || decoded.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function extractAuth(req: AuthenticatedRequest): AuthPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) return null;
  return verifyToken(header.slice(7).trim());
}

function optionalAuth(req: AuthenticatedRequest, _res: Response, next: NextFunction): void {
  const payload = extractAuth(req);
  if (payload) req.auth = payload;
  next();
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const payload = extractAuth(req);
  if (!payload) {
    res.status(401).json({ error: "Authentication required. Please sign in with your Kenyan phone number." });
    return;
  }
  req.auth = payload;
  next();
}

function requireRole(role: UserRole) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: "Authentication required." });
      return;
    }
    if (req.auth.role !== role) {
      res.status(403).json({ error: `Access restricted to ${role} accounts.` });
      return;
    }
    next();
  };
}

function maskDentistForViewer(dentist: DentistRecord, auth?: AuthPayload): Omit<DentistRecord, "phone"> & { phone?: string } {
  const isSelf = auth?.role === "dentist" && auth.dentistId === dentist.id;
  const hasAcceptedOffer =
    auth?.role === "clinic" &&
    db.offers.some(
      (o) => o.clinicId === auth.clinicId && o.dentistId === dentist.id && o.status === "Accepted"
    );

  if (isSelf || hasAcceptedOffer) {
    return { ...dentist };
  }

  const { phone: _redactedPhone, ...publicFields } = dentist;
  return publicFields;
}

function serializeOffer(offer: OfferRecord): OfferRecord {
  return {
    ...offer,
    timeAgo: formatTimeAgo(offer.createdAt),
  };
}

// ----------------------------------------------------
// API ROUTES
// ----------------------------------------------------

// 1. Health & Diagnostics
app.get("/api/health", (_req: Request, res: Response) => {
  const memory = process.memoryUsage();
  res.json({
    status: "ok",
    service: "DentMatch KE API",
    version: "2.1.0",
    environment: process.env.NODE_ENV || "development",
    demoOtpMode: IS_DEMO_OTP_MODE,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
    system: {
      nodeVersion: process.version,
      platform: process.platform,
      memoryRssMb: Math.round(memory.rss / (1024 * 1024)),
      memoryHeapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
    },
    database: {
      status: "connected",
      storage: "json-file",
      dentistsCount: db.dentists.length,
      clinicsCount: db.clinics.length,
      offersCount: db.offers.length,
      kmpdcRegistryCount: Object.keys(KMPDC_REGISTRY).length,
    },
  });
});

app.get("/api/info", (_req: Request, res: Response) => {
  res.json({
    platform: "DentMatch KE",
    description: "Kenya's Reverse-Recruitment Dental Marketplace",
    version: "2.1.0",
    features: [
      "KMPDC Registry Verification",
      "Safaricom Lipa Na M-Pesa Online STK Push Escrow",
      "Africa's Talking SMS & WhatsApp Notification Triggers",
      "Reverse-Recruitment Contracting Flow",
      "Market Compensation Benchmarks (KES)",
    ],
    supportedCounties: ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Eldoret", "Kiambu"],
    currency: "KES",
    dialCode: "+254",
  });
});

// 2. KMPDC Registry Verification
app.get("/api/kmpdc/verify/:licenseNumber", (req: Request, res: Response) => {
  const license = req.params.licenseNumber.trim().toUpperCase();
  const record = KMPDC_REGISTRY[license];

  if (record) {
    res.json({
      verified: record.status === "Active",
      formatValid: true,
      verificationSource: "KMPDC_REGISTRY",
      data: record,
      message: `Verified KMPDC Registry Record for ${record.practitionerName}`,
    });
    return;
  }

  const isValidFormat = /^[A-Z][0-9]{4,5}$/.test(license);
  if (isValidFormat) {
    res.json({
      verified: false,
      formatValid: true,
      verificationSource: "FORMAT_CHECK",
      message: `Format valid (${license}), not yet matched in seeded KMPDC registry. Profile will be flagged Pending Manual Review.`,
    });
    return;
  }

  res.status(404).json({
    verified: false,
    formatValid: false,
    message: `License number '${license}' is invalid or not found in the KMPDC registry (expected format e.g. A4930).`,
  });
});

// 3. Phone OTP Authentication
app.post("/api/auth/otp/send", (req: Request, res: Response) => {
  const { phone, role } = req.body as { phone?: string; role?: string };
  if (!phone || !phone.trim()) {
    res.status(400).json({ error: "Phone number is required." });
    return;
  }

  const normalizedPhone = normalizeKenyanPhone(phone);
  if (!isValidKenyanPhone(normalizedPhone)) {
    res.status(400).json({ error: "Enter a valid Kenyan mobile number (+254 7XX XXX XXX or 01XX XXX XXX)." });
    return;
  }

  const validRole: UserRole = role === "clinic" ? "clinic" : "dentist";
  const code = IS_DEMO_OTP_MODE ? "7788" : String(crypto.randomInt(1000, 10000));
  const expiresAt = Date.now() + 10 * 60 * 1000;

  otpStore[normalizedPhone] = { code, expiresAt, role: validRole, attempts: 0 };

  console.log(`[DentMatch KE Auth] OTP issued for ${normalizedPhone} (${validRole})`);

  res.json({
    success: true,
    phone: normalizedPhone,
    message: `Verification code sent to ${normalizedPhone} via SMS & WhatsApp.`,
    ...(IS_DEMO_OTP_MODE ? { debugCode: code } : {}),
  });
});

app.post("/api/auth/otp/verify", (req: Request, res: Response) => {
  const { phone, code, role } = req.body as { phone?: string; code?: string; role?: string };
  if (!phone || !code) {
    res.status(400).json({ error: "Phone and verification code are required." });
    return;
  }

  const normalizedPhone = normalizeKenyanPhone(phone);
  const cleanCode = String(code).trim();
  const stored = otpStore[normalizedPhone];

  if (stored) {
    if (Date.now() > stored.expiresAt) {
      delete otpStore[normalizedPhone];
      res.status(400).json({ error: "Verification code has expired. Please request a new code." });
      return;
    }
    if (stored.attempts >= 5) {
      delete otpStore[normalizedPhone];
      res.status(429).json({ error: "Too many failed attempts. Please request a new verification code." });
      return;
    }
  }

  const matchesStored = Boolean(stored && stored.code === cleanCode);
  const matchesDemoCode = IS_DEMO_OTP_MODE && (cleanCode === "7788" || cleanCode === "1234");

  if (!matchesStored && !matchesDemoCode) {
    if (stored) stored.attempts += 1;
    res.status(400).json({
      error: IS_DEMO_OTP_MODE
        ? "Invalid or expired verification code. Demo code: 7788"
        : "Invalid or expired verification code.",
    });
    return;
  }

  delete otpStore[normalizedPhone];

  const resolvedRole: UserRole =
    role === "clinic" || role === "dentist" ? role : stored?.role || "dentist";

  let isNewUser = false;

  if (resolvedRole === "dentist") {
    let dentist = db.dentists.find((d) => normalizeKenyanPhone(d.phone) === normalizedPhone);
    if (!dentist) {
      isNewUser = true;
      dentist = {
        id: `dentist-${Date.now()}`,
        name: "Dr. New Practitioner",
        phone: normalizedPhone,
        specialty: "General Dentistry",
        location: "Nairobi",
        experience: "1 Year",
        expectedSalary: "KSh 12k+ / day",
        license: "PENDING",
        rating: 5.0,
        avatarInitials: "DR",
        isVerified: false,
        verificationStatus: "Unverified",
        isVisible: true,
        status: "Available",
        bio: "Newly registered Kenyan dental practitioner.",
        education: {
          degree: "Bachelor of Dental Surgery (BDS)",
          school: "University of Nairobi",
          year: String(new Date().getFullYear() - 1),
        },
        history: [],
        equipment: ["Digital X-Ray (RVG)", "Class B Autoclave"],
        documents: [],
        locumDailyRate: 12000,
        permanentMonthlyRate: 180000,
      };
      db.dentists.unshift(dentist);
      saveDb(db);
    }

    const token = signToken({
      userId: dentist.id,
      phone: normalizedPhone,
      role: "dentist",
      dentistId: dentist.id,
    });

    res.json({
      success: true,
      isNewUser,
      token,
      user: {
        id: dentist.id,
        phone: normalizedPhone,
        role: "dentist",
        dentistId: dentist.id,
        dentistProfile: dentist,
      },
    });
    return;
  }

  // Clinic role
  let clinic = db.clinics.find((c) => normalizeKenyanPhone(c.phone) === normalizedPhone);
  if (!clinic) {
    isNewUser = true;
    clinic = {
      id: `clinic-${Date.now()}`,
      name: "My Dental Clinic",
      location: "Nairobi",
      phone: normalizedPhone,
      email: "",
      kmpdc: "FAC-PENDING",
      chairs: "2 dental chairs",
      equipment: ["Digital X-Ray (RVG)", "Autoclave Class B"],
      isVerified: false,
    };
    db.clinics.push(clinic);
    saveDb(db);
  }

  const token = signToken({
    userId: clinic.id,
    phone: normalizedPhone,
    role: "clinic",
    clinicId: clinic.id,
  });

  res.json({
    success: true,
    isNewUser,
    token,
    user: {
      id: clinic.id,
      phone: normalizedPhone,
      role: "clinic",
      clinicId: clinic.id,
      clinicProfile: clinic,
    },
  });
});

app.get("/api/auth/me", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  if (auth.role === "dentist") {
    const dentist = db.dentists.find((d) => d.id === auth.dentistId);
    if (!dentist) {
      res.status(404).json({ error: "Dentist profile not found." });
      return;
    }
    res.json({
      user: {
        id: auth.userId,
        phone: auth.phone,
        role: "dentist",
        dentistId: dentist.id,
        dentistProfile: dentist,
      },
    });
    return;
  }

  const clinic = db.clinics.find((c) => c.id === auth.clinicId);
  if (!clinic) {
    res.status(404).json({ error: "Clinic profile not found." });
    return;
  }
  res.json({
    user: {
      id: auth.userId,
      phone: auth.phone,
      role: "clinic",
      clinicId: clinic.id,
      clinicProfile: clinic,
    },
  });
});

// 4. Dentists Marketplace API
app.get("/api/dentists", optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const { specialty, location, search } = req.query;

  let results = db.dentists.filter((d) => d.isVisible !== false);

  if (specialty && specialty !== "all" && specialty !== "All Specialties") {
    results = results.filter((d) =>
      d.specialty.toLowerCase().includes(String(specialty).toLowerCase())
    );
  }

  if (location && location !== "all" && location !== "All Locations") {
    results = results.filter((d) =>
      d.location.toLowerCase().includes(String(location).toLowerCase())
    );
  }

  if (search) {
    const q = String(search).toLowerCase();
    results = results.filter(
      (d) =>
        d.name.toLowerCase().includes(q) ||
        d.specialty.toLowerCase().includes(q) ||
        d.location.toLowerCase().includes(q) ||
        d.license.toLowerCase().includes(q) ||
        d.equipment.some((eq) => eq.toLowerCase().includes(q))
    );
  }

  res.json({
    total: results.length,
    dentists: results.map((d) => maskDentistForViewer(d, req.auth)),
  });
});

app.get("/api/dentists/:id", optionalAuth, (req: AuthenticatedRequest, res: Response) => {
  const dentist = db.dentists.find((d) => d.id === req.params.id);
  if (!dentist) {
    res.status(404).json({ error: "Dentist not found" });
    return;
  }
  res.json(maskDentistForViewer(dentist, req.auth));
});

app.patch("/api/dentists/:id", requireAuth, requireRole("dentist"), (req: AuthenticatedRequest, res: Response) => {
  if (req.auth!.dentistId !== req.params.id) {
    res.status(403).json({ error: "You can only update your own practitioner profile." });
    return;
  }

  const index = db.dentists.findIndex((d) => d.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Dentist not found" });
    return;
  }

  const current = db.dentists[index];
  const body = req.body as Partial<DentistRecord>;
  const updated: DentistRecord = { ...current };

  if (typeof body.name === "string" && body.name.trim()) {
    updated.name = body.name.trim();
    updated.avatarInitials = updated.name
      .replace(/^Dr\.?\s+/i, "")
      .split(/\s+/)
      .map((n) => n[0])
      .join("")
      .substring(0, 2)
      .toUpperCase() || "DR";
  }
  if (typeof body.specialty === "string" && body.specialty.trim()) {
    updated.specialty = body.specialty.trim();
  }
  if (typeof body.location === "string" && body.location.trim()) {
    updated.location = body.location.trim();
  }
  if (typeof body.experience === "string" && body.experience.trim()) {
    updated.experience = body.experience.trim();
  }
  if (typeof body.bio === "string") {
    updated.bio = body.bio.trim();
  }
  if (typeof body.isVisible === "boolean") {
    updated.isVisible = body.isVisible;
  }
  if (body.status && ["Available", "In Locum", "Off-Duty"].includes(body.status)) {
    updated.status = body.status;
  }
  if (typeof body.locumDailyRate === "number" && Number.isFinite(body.locumDailyRate) && body.locumDailyRate > 0) {
    updated.locumDailyRate = body.locumDailyRate;
    updated.expectedSalary = `KSh ${Math.round(body.locumDailyRate / 1000)}k+ / day`;
  }
  if (
    typeof body.permanentMonthlyRate === "number" &&
    Number.isFinite(body.permanentMonthlyRate) &&
    body.permanentMonthlyRate > 0
  ) {
    updated.permanentMonthlyRate = body.permanentMonthlyRate;
  }
  if (typeof body.expectedSalary === "string" && body.expectedSalary.trim() && !body.locumDailyRate) {
    updated.expectedSalary = body.expectedSalary.trim();
  }
  if (Array.isArray(body.equipment)) {
    updated.equipment = body.equipment.filter((item): item is string => typeof item === "string" && item.trim().length > 0);
  }
  if (body.education && typeof body.education === "object") {
    updated.education = {
      degree: String(body.education.degree || current.education.degree),
      school: String(body.education.school || current.education.school),
      year: String(body.education.year || current.education.year),
    };
  }
  if (typeof body.license === "string" && body.license.trim()) {
    const normalizedLicense = body.license.trim().toUpperCase();
    updated.license = normalizedLicense;
    const registryRecord = KMPDC_REGISTRY[normalizedLicense];
    if (registryRecord && registryRecord.status === "Active") {
      updated.isVerified = true;
      updated.verificationStatus = "Verified";
    } else if (/^[A-Z][0-9]{4,5}$/.test(normalizedLicense)) {
      updated.isVerified = false;
      updated.verificationStatus = "Pending Manual Review";
    } else {
      updated.isVerified = false;
      updated.verificationStatus = "Unverified";
    }
  }

  db.dentists[index] = updated;
  saveDb(db);
  res.json(updated);
});

app.post(
  "/api/dentists/:id/documents",
  requireAuth,
  requireRole("dentist"),
  (req: AuthenticatedRequest, res: Response) => {
    if (req.auth!.dentistId !== req.params.id) {
      res.status(403).json({ error: "You can only upload documents to your own profile." });
      return;
    }

    const index = db.dentists.findIndex((d) => d.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: "Dentist not found" });
      return;
    }

    const { name, type, sizeBytes } = req.body as { name?: string; type?: string; sizeBytes?: number };
    if (!name || typeof sizeBytes !== "number" || sizeBytes <= 0) {
      res.status(400).json({ error: "Valid file metadata (name, sizeBytes) is required." });
      return;
    }
    if (sizeBytes > 5 * 1024 * 1024) {
      res.status(400).json({ error: "File size exceeds 5MB limit." });
      return;
    }

    const allowedExtensions = /\.(pdf|jpg|jpeg|png)$/i;
    if (!allowedExtensions.test(name)) {
      res.status(400).json({ error: "Only PDF, JPG, and PNG certificates are supported." });
      return;
    }

    const doc: DentistDocumentRecord = {
      id: `doc-${Date.now()}`,
      name: path.basename(name),
      type: type || "application/octet-stream",
      sizeBytes,
      uploadedAt: new Date().toISOString(),
      status: "Pending Review",
    };

    const existingDocs = db.dentists[index].documents || [];
    db.dentists[index].documents = [doc, ...existingDocs];
    saveDb(db);

    res.status(201).json({ success: true, document: doc });
  }
);

// 5. Clinic Profile API
app.get("/api/clinics/me", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const clinic = db.clinics.find((c) => c.id === req.auth!.clinicId);
  if (!clinic) {
    res.status(404).json({ error: "Clinic profile not found" });
    return;
  }
  res.json(clinic);
});

app.patch("/api/clinics/me", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const index = db.clinics.findIndex((c) => c.id === req.auth!.clinicId);
  if (index === -1) {
    res.status(404).json({ error: "Clinic profile not found" });
    return;
  }

  const current = db.clinics[index];
  const body = req.body as Partial<ClinicRecord>;
  const updated: ClinicRecord = { ...current };

  if (typeof body.name === "string" && body.name.trim()) updated.name = body.name.trim();
  if (typeof body.location === "string" && body.location.trim()) updated.location = body.location.trim();
  if (typeof body.phone === "string" && body.phone.trim()) updated.phone = body.phone.trim();
  if (typeof body.email === "string") updated.email = body.email.trim();
  if (typeof body.kmpdc === "string" && body.kmpdc.trim()) updated.kmpdc = body.kmpdc.trim().toUpperCase();
  if (typeof body.chairs === "string" && body.chairs.trim()) updated.chairs = body.chairs.trim();
  if (Array.isArray(body.equipment)) {
    updated.equipment = body.equipment.filter((e): e is string => typeof e === "string" && e.trim().length > 0);
  }

  db.clinics[index] = updated;
  saveDb(db);
  res.json(updated);
});

// 6. Offers API (Reverse-Recruitment Handshakes)
app.get("/api/offers", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const { status } = req.query;

  let results = db.offers.filter((o) =>
    auth.role === "dentist" ? o.dentistId === auth.dentistId : o.clinicId === auth.clinicId
  );

  if (status) {
    results = results.filter((o) => o.status.toLowerCase() === String(status).toLowerCase());
  }

  res.json({
    total: results.length,
    offers: results.map(serializeOffer),
  });
});

app.get("/api/offers/:id", requireAuth, (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const offer = db.offers.find((o) => o.id === req.params.id);
  if (!offer) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }

  const isParticipant =
    (auth.role === "dentist" && offer.dentistId === auth.dentistId) ||
    (auth.role === "clinic" && offer.clinicId === auth.clinicId);
  if (!isParticipant) {
    res.status(403).json({ error: "You do not have permission to view this offer." });
    return;
  }

  res.json(serializeOffer(offer));
});

app.post("/api/offers", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const auth = req.auth!;
  const clinic = db.clinics.find((c) => c.id === auth.clinicId);
  if (!clinic) {
    res.status(404).json({ error: "Clinic profile not found" });
    return;
  }

  const {
    dentistId,
    dates,
    salaryValue,
    positionType,
    selectedDays,
    equipment,
    clinicLocation,
    additionalNotes,
    enableEscrow,
    mpesaCheckoutRequestId,
  } = req.body as {
    dentistId?: string;
    dates?: string;
    salaryValue?: number;
    positionType?: string;
    selectedDays?: string[];
    equipment?: string[];
    clinicLocation?: string;
    additionalNotes?: string;
    enableEscrow?: boolean;
    mpesaCheckoutRequestId?: string;
  };

  if (!dentistId) {
    res.status(400).json({ error: "Target dentistId is required." });
    return;
  }

  const dentist = db.dentists.find((d) => d.id === dentistId);
  if (!dentist) {
    res.status(404).json({ error: "Target dentist not found." });
    return;
  }

  const numericSalary = Number(salaryValue);
  if (!Number.isFinite(numericSalary) || numericSalary < 1000) {
    res.status(400).json({ error: "Offered compensation must be at least KES 1,000." });
    return;
  }

  const resolvedType: "locum" | "permanent" = positionType === "permanent" ? "permanent" : "locum";
  const resolvedDates = (dates || "").trim();
  if (!resolvedDates) {
    res.status(400).json({ error: "Shift dates or start date are required." });
    return;
  }

  let escrowStatus: OfferRecord["escrowStatus"] = "None";
  let escrowAmount = 0;
  let mpesaReceiptNumber: string | undefined;

  if (enableEscrow && resolvedType === "locum") {
    if (mpesaCheckoutRequestId) {
      const tx = db.mpesaTransactions[mpesaCheckoutRequestId];
      if (!tx || tx.clinicId !== clinic.id || tx.transactionStatus !== "Completed") {
        res.status(400).json({ error: "M-Pesa STK transaction not verified as completed." });
        return;
      }
      mpesaReceiptNumber = tx.mpesaReceiptNumber;
    }
    escrowStatus = "Holding";
    escrowAmount = numericSalary;
  }

  const nowIso = new Date().toISOString();
  const newOffer: OfferRecord = {
    id: `offer-${Date.now()}`,
    dentistId: dentist.id,
    dentistName: dentist.name,
    clinicId: clinic.id,
    clinicName: clinic.name,
    clinicLocation: (clinicLocation || clinic.location).trim(),
    clinicPhone: clinic.phone,
    role: resolvedType === "locum" ? "Locum" : "Permanent",
    dates: resolvedDates,
    rate:
      resolvedType === "locum"
        ? `KES ${numericSalary.toLocaleString()} / day`
        : `KES ${numericSalary.toLocaleString()} / month`,
    salaryValue: numericSalary,
    positionType: resolvedType,
    selectedDays: Array.isArray(selectedDays) && selectedDays.length > 0 ? selectedDays : ["Mon", "Tue", "Wed", "Thu", "Fri"],
    equipment: Array.isArray(equipment) ? equipment : [],
    timeAgo: "Just now",
    status: "Pending",
    additionalNotes: (additionalNotes || "").trim(),
    escrowStatus,
    escrowAmount,
    mpesaCheckoutRequestId,
    mpesaReceiptNumber,
    createdAt: nowIso,
  };

  db.offers.unshift(newOffer);
  saveDb(db);

  res.status(201).json({
    success: true,
    offer: serializeOffer(newOffer),
    whatsappNotificationSent: true,
    message: `Offer dispatched directly to ${newOffer.dentistName} via WhatsApp & SMS.`,
  });
});

app.patch("/api/offers/:id", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const index = db.offers.findIndex((o) => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }
  const existing = db.offers[index];
  if (existing.clinicId !== req.auth!.clinicId) {
    res.status(403).json({ error: "You can only edit offers created by your clinic." });
    return;
  }
  if (existing.status === "Accepted" || existing.status === "Declined") {
    res.status(400).json({ error: `Cannot edit an offer that is already ${existing.status}.` });
    return;
  }

  const { salaryValue, dates, additionalNotes } = req.body as {
    salaryValue?: number;
    dates?: string;
    additionalNotes?: string;
  };

  if (salaryValue !== undefined) {
    const numeric = Number(salaryValue);
    if (!Number.isFinite(numeric) || numeric < 1000) {
      res.status(400).json({ error: "Salary must be at least KES 1,000." });
      return;
    }
    existing.salaryValue = numeric;
    existing.rate =
      existing.positionType === "locum"
        ? `KES ${numeric.toLocaleString()} / day`
        : `KES ${numeric.toLocaleString()} / month`;
    if (existing.escrowStatus === "Holding") {
      existing.escrowAmount = numeric;
    }
  }
  if (typeof dates === "string" && dates.trim()) {
    existing.dates = dates.trim();
  }
  if (typeof additionalNotes === "string") {
    existing.additionalNotes = additionalNotes.trim();
  }
  if (existing.status === "Countered") {
    existing.status = "Pending";
  }

  saveDb(db);
  res.json({ success: true, offer: serializeOffer(existing) });
});

app.delete("/api/offers/:id", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const index = db.offers.findIndex((o) => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }
  if (db.offers[index].clinicId !== req.auth!.clinicId) {
    res.status(403).json({ error: "You can only delete offers created by your clinic." });
    return;
  }
  db.offers.splice(index, 1);
  saveDb(db);
  res.json({ success: true });
});

app.patch("/api/offers/:id/status", requireAuth, requireRole("dentist"), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { status } = req.body as { status?: string };

  if (status !== "Accepted" && status !== "Declined") {
    res.status(400).json({ error: "Status must be either 'Accepted' or 'Declined'." });
    return;
  }

  const index = db.offers.findIndex((o) => o.id === id);
  if (index === -1) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }

  const offer = db.offers[index];
  if (offer.dentistId !== req.auth!.dentistId) {
    res.status(403).json({ error: "Only the recipient practitioner can respond to this offer." });
    return;
  }

  offer.status = status;
  // Escrow remains Holding when Accepted (released after shift completion); refunds on Decline.
  if (status === "Declined" && offer.escrowStatus === "Holding") {
    offer.escrowStatus = "Refunded";
  }

  saveDb(db);
  res.json({
    success: true,
    offer: serializeOffer(offer),
  });
});

app.post("/api/offers/:id/release-escrow", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const index = db.offers.findIndex((o) => o.id === req.params.id);
  if (index === -1) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }

  const offer = db.offers[index];
  if (offer.clinicId !== req.auth!.clinicId) {
    res.status(403).json({ error: "Only the issuing clinic can release escrow funds." });
    return;
  }
  if (offer.status !== "Accepted" || offer.escrowStatus !== "Holding") {
    res.status(400).json({ error: "Escrow can only be released for accepted offers currently holding funds." });
    return;
  }

  offer.escrowStatus = "Released";
  saveDb(db);
  res.json({ success: true, offer: serializeOffer(offer) });
});

app.post("/api/offers/:id/counter", requireAuth, requireRole("dentist"), (req: AuthenticatedRequest, res: Response) => {
  const { id } = req.params;
  const { proposedRate, proposedDays, note } = req.body as {
    proposedRate?: string;
    proposedDays?: string[];
    note?: string;
  };

  const index = db.offers.findIndex((o) => o.id === id);
  if (index === -1) {
    res.status(404).json({ error: "Offer not found" });
    return;
  }

  const offer = db.offers[index];
  if (offer.dentistId !== req.auth!.dentistId) {
    res.status(403).json({ error: "Only the recipient practitioner can counter this offer." });
    return;
  }
  if (offer.status === "Accepted" || offer.status === "Declined") {
    res.status(400).json({ error: `Cannot counter an offer that is already ${offer.status}.` });
    return;
  }
  if (!proposedRate || !proposedRate.trim()) {
    res.status(400).json({ error: "Proposed rate is required." });
    return;
  }

  offer.status = "Countered";
  offer.counterOffer = {
    proposedRate: proposedRate.trim(),
    proposedDays: Array.isArray(proposedDays) && proposedDays.length > 0 ? proposedDays : offer.selectedDays,
    note: (note || "Counter proposal submitted").trim(),
    timestamp: new Date().toISOString(),
  };

  saveDb(db);

  res.json({
    success: true,
    offer: serializeOffer(offer),
    message: "Counter offer submitted. Clinic has been notified.",
  });
});

// 7. Safaricom Lipa Na M-Pesa Online (Daraja STK Push Simulation & Escrow)
app.post("/api/mpesa/stkpush", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const { phone, amount, offerId } = req.body as { phone?: string; amount?: number; offerId?: string };
  if (!phone || amount === undefined) {
    res.status(400).json({ error: "Phone number and amount in KES are required." });
    return;
  }

  const normalizedPhone = normalizeKenyanPhone(phone);
  if (!isValidKenyanPhone(normalizedPhone)) {
    res.status(400).json({ error: "Enter a valid Kenyan M-Pesa phone number (+254 7XX / 01XX)." });
    return;
  }

  const numericAmount = Number(amount);
  if (!Number.isFinite(numericAmount) || numericAmount < 1) {
    res.status(400).json({ error: "Amount must be a positive number in KES." });
    return;
  }

  const checkoutId = `ws_CO_${Date.now()}_${crypto.randomInt(10000, 99999)}`;
  const merchantRequestId = `MR_${Date.now()}`;

  db.mpesaTransactions[checkoutId] = {
    checkoutRequestId: checkoutId,
    merchantRequestId,
    clinicId: req.auth!.clinicId!,
    phone: normalizedPhone,
    amount: numericAmount,
    offerId,
    transactionStatus: "Pending",
    createdAt: new Date().toISOString(),
  };
  saveDb(db);

  console.log(`[M-PESA Daraja] STK Push initiated to ${normalizedPhone} for KES ${numericAmount}`);

  res.json({
    MerchantRequestID: merchantRequestId,
    CheckoutRequestID: checkoutId,
    ResponseCode: "0",
    ResponseDescription: "Success. Request accepted for processing",
    CustomerMessage: `Success. An STK push of KES ${numericAmount.toLocaleString()} has been sent to ${normalizedPhone}. Enter M-Pesa PIN on your phone to complete.`,
    amount: numericAmount,
    phone: normalizedPhone,
    offerId,
  });
});

app.get("/api/mpesa/query/:checkoutRequestId", requireAuth, requireRole("clinic"), (req: AuthenticatedRequest, res: Response) => {
  const tx = db.mpesaTransactions[req.params.checkoutRequestId];
  if (!tx) {
    res.status(404).json({ error: "M-Pesa checkout request not found." });
    return;
  }
  if (tx.clinicId !== req.auth!.clinicId) {
    res.status(403).json({ error: "Forbidden transaction query." });
    return;
  }

  // In simulation mode (no live Daraja credentials), complete pending transaction on query
  if (tx.transactionStatus === "Pending" && !process.env.SAFARICOM_CONSUMER_KEY) {
    tx.transactionStatus = "Completed";
    tx.mpesaReceiptNumber = `SLK${crypto.randomInt(10000000, 99999999)}`;
    saveDb(db);
  }

  res.json({
    ResponseCode: "0",
    ResponseDescription: "The service request has been accepted successfully",
    MerchantRequestID: tx.merchantRequestId,
    CheckoutRequestID: tx.checkoutRequestId,
    ResultCode: tx.transactionStatus === "Completed" ? "0" : "1032",
    ResultDesc:
      tx.transactionStatus === "Completed"
        ? "The service request is processed successfully."
        : "Pending customer confirmation.",
    transactionStatus: tx.transactionStatus,
    mpesaReceiptNumber: tx.mpesaReceiptNumber,
    amount: tx.amount,
  });
});

app.post("/api/mpesa/callback", (req: Request, res: Response) => {
  const stkCallback = req.body?.Body?.stkCallback as
    | { CheckoutRequestID?: string; ResultCode?: number; CallbackMetadata?: { Item?: Array<{ Name: string; Value?: unknown }> } }
    | undefined;

  if (!stkCallback?.CheckoutRequestID) {
    res.status(400).json({ error: "Invalid Daraja callback payload." });
    return;
  }

  const tx = db.mpesaTransactions[stkCallback.CheckoutRequestID];
  if (tx) {
    if (stkCallback.ResultCode === 0) {
      const receiptItem = stkCallback.CallbackMetadata?.Item?.find((i) => i.Name === "MpesaReceiptNumber");
      tx.transactionStatus = "Completed";
      tx.mpesaReceiptNumber = String(receiptItem?.Value || `SLK${crypto.randomInt(10000000, 99999999)}`);
    } else {
      tx.transactionStatus = "Failed";
    }
    saveDb(db);
  }

  res.json({ ResultCode: 0, ResultDesc: "Callback received" });
});

// 8. Market Rates Analytics
app.get("/api/analytics/rates", (_req: Request, res: Response) => {
  res.json({
    benchmarks: [
      { county: "Nairobi (Kilimani / Westlands)", locumDailyMedian: 16000, permanentMonthlyMedian: 270000, demandIndex: "High" },
      { county: "Mombasa (Nyali / CBD)", locumDailyMedian: 13500, permanentMonthlyMedian: 210000, demandIndex: "Medium" },
      { county: "Kisumu (Milimani / CBD)", locumDailyMedian: 12500, permanentMonthlyMedian: 195000, demandIndex: "Medium" },
      { county: "Nakuru", locumDailyMedian: 12000, permanentMonthlyMedian: 180000, demandIndex: "Medium" },
      { county: "Eldoret (Uasin Gishu)", locumDailyMedian: 13000, permanentMonthlyMedian: 200000, demandIndex: "High" },
    ],
    verifiedPractitionersCount: db.dentists.filter((d) => d.isVerified).length,
    activeOffersCount: db.offers.filter((o) => o.status === "Pending" || o.status === "Countered").length,
    averageTimeToMatchHours: 3.5,
  });
});

// ----------------------------------------------------
// API 404 & ERROR HANDLING
// ----------------------------------------------------
app.all("/api/*", (req: Request, res: Response) => {
  res.status(404).json({
    error: "API endpoint not found",
    method: req.method,
    path: req.path,
  });
});

app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[DentMatch Server Error]:", err);
  res.status(err.status || 500).json({
    error: err.message || "Internal Server Error",
    status: err.status || 500,
  });
});

// ----------------------------------------------------
// VITE & STATIC SERVING INTEGRATION
// ----------------------------------------------------
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const possiblePaths = [
      path.join(process.cwd(), "dist"),
      path.join(__dirname, "dist"),
      path.join(__dirname, "..", "dist"),
    ];
    const distPath = possiblePaths.find((p) => fs.existsSync(p)) || path.join(process.cwd(), "dist");

    app.use(
      express.static(distPath, {
        maxAge: "1d",
        index: false,
      })
    );

    app.get("*", (_req: Request, res: Response) => {
      const indexPath = path.join(distPath, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("DentMatch KE bundle not built. Please run 'npm run build' first.");
      }
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`[DentMatch KE] Server listening on http://0.0.0.0:${PORT} in ${process.env.NODE_ENV || "development"} mode`);
  });

  const handleShutdown = (signal: string) => {
    console.log(`[DentMatch KE] Received ${signal}. Closing HTTP connections gracefully...`);
    server.close(() => {
      console.log("[DentMatch KE] Server shutdown complete.");
      process.exit(0);
    });
  };

  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
  process.on("SIGINT", () => handleShutdown("SIGINT"));
}

startServer();
