import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import StatusBanner from '../components/StatusBanner';
import { useAuth } from '../lib/authContext';
import { ApiService, type Dentist, type DentistDocument, type KMPDCVerificationResult } from '../lib/api';

export default function DentistOnboarding() {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const initialDentist = user?.dentistProfile;

  const [dentist, setDentist] = useState<Dentist | undefined>(initialDentist);
  const [step, setStep] = useState(1);
  const [fullName, setFullName] = useState(initialDentist?.name || user?.displayName || '');
  const [phone, setPhone] = useState(initialDentist?.phone || user?.phone || '');
  const [yearsOfPractice, setYearsOfPractice] = useState(parseInt(initialDentist?.experience || '5', 10) || 5);
  const [specialty, setSpecialty] = useState(initialDentist?.specialty || 'General Dentistry');
  const [location, setLocation] = useState(initialDentist?.location || 'Nairobi (Kilimani / Westlands)');
  const [license, setLicense] = useState(
    initialDentist?.license && initialDentist.license !== 'PENDING' ? initialDentist.license : ''
  );
  const [locumRate, setLocumRate] = useState(String(initialDentist?.locumDailyRate || 15000));
  const [permanentRate, setPermanentRate] = useState(String(initialDentist?.permanentMonthlyRate || 250000));
  const [isVisible, setIsVisible] = useState(initialDentist?.isVisible !== false);

  const [isVerifying, setIsVerifying] = useState(false);
  const [kmpdcResult, setKmpdcResult] = useState<KMPDCVerificationResult | null>(null);
  const [uploadedDoc, setUploadedDoc] = useState<DentistDocument | null>(
    initialDentist?.documents?.[0] || null
  );
  const [isUploading, setIsUploading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const totalSteps = 3;

  useEffect(() => {
    async function loadProfile() {
      try {
        const currentUser = await ApiService.getCurrentUser();
        if (currentUser.dentistProfile) {
          const p = currentUser.dentistProfile;
          setDentist(p);
          setFullName(p.name);
          if (p.phone) setPhone(p.phone);
          setYearsOfPractice(parseInt(p.experience, 10) || 1);
          setSpecialty(p.specialty);
          setLocation(p.location);
          if (p.license && p.license !== 'PENDING') setLicense(p.license);
          setLocumRate(String(p.locumDailyRate || 15000));
          setPermanentRate(String(p.permanentMonthlyRate || 220000));
          setIsVisible(p.isVisible !== false);
          if (p.documents?.[0]) setUploadedDoc(p.documents[0]);
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Could not load practitioner profile.');
      }
    }
    loadProfile();
  }, []);

  const handleVerifyLicense = async () => {
    setErrorMsg('');
    if (!license.trim()) {
      setKmpdcResult({ verified: false, message: 'Please enter a valid KMPDC license number (e.g. A4930).' });
      return;
    }
    setIsVerifying(true);
    try {
      const res = await ApiService.verifyKmpdcLicense(license);
      setKmpdcResult(res);
      if (res.verified && res.data) {
        if (res.data.specialty) setSpecialty(res.data.specialty);
        if (res.data.practitionerName && fullName === 'Dr. New Practitioner') {
          setFullName(res.data.practitionerName);
        }
      }
    } catch (err) {
      setKmpdcResult({
        verified: false,
        message: err instanceof Error ? err.message : 'KMPDC registry lookup failed.',
      });
    } finally {
      setIsVerifying(false);
    }
  };

  const handleFileUpload = async (file: File) => {
    setErrorMsg('');
    if (file.size > 5 * 1024 * 1024) {
      setErrorMsg('File size exceeds 5MB limit. Please choose a smaller PDF, JPG, or PNG.');
      return;
    }

    const dentistId = dentist?.id || user?.dentistId;
    if (!dentistId) {
      setErrorMsg('Active dentist session not found. Please sign in again.');
      return;
    }

    setIsUploading(true);
    try {
      const doc = await ApiService.uploadDentistDocument(dentistId, {
        name: file.name,
        type: file.type,
        sizeBytes: file.size,
      });
      setUploadedDoc(doc);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to upload document. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileUpload(file);
  };

  const handleRemoveFile = () => {
    setUploadedDoc(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const nextStep = async () => {
    setErrorMsg('');
    if (step === 1) {
      if (!fullName.trim() || !license.trim()) {
        setErrorMsg('Please enter your full name and KMPDC license number.');
        return;
      }
      setStep(2);
      return;
    }

    if (step === 2) {
      if (Number(locumRate) < 1000 || Number(permanentRate) < 1000) {
        setErrorMsg('Please enter valid compensation expectations in KES.');
        return;
      }
      setStep(3);
      return;
    }

    const dentistId = dentist?.id || user?.dentistId;
    if (!dentistId) {
      setErrorMsg('Session expired. Please sign in again.');
      return;
    }

    setIsSaving(true);
    try {
      await ApiService.updateDentistProfile(dentistId, {
        name: fullName.trim(),
        phone: phone.trim() || undefined,
        specialty,
        location: location.trim(),
        experience: `${yearsOfPractice} Years`,
        license: license.trim().toUpperCase(),
        locumDailyRate: Number(locumRate),
        permanentMonthlyRate: Number(permanentRate),
        isVisible,
      });
      await refreshUser();
      navigate('/dashboard');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save onboarding profile.');
    } finally {
      setIsSaving(false);
    }
  };

  const prevStep = () => {
    setErrorMsg('');
    if (step > 1) setStep(step - 1);
  };

  return (
    <div className="bg-surface text-ink min-h-screen flex flex-col">
      <AppHeader
        homeTo="/dashboard"
        maxWidthClass="max-w-2xl"
        rightSlot={
          <span className="font-mono text-xs font-semibold text-primary-ink whitespace-nowrap">
            Onboarding · {step}/{totalSteps}
          </span>
        }
      />

      <main className="py-8 px-4 max-w-2xl mx-auto flex flex-col flex-1 w-full">
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2 text-xs">
            <span className="font-semibold text-ink">
              Step {step}:{' '}
              {step === 1
                ? 'KMPDC License & Specialty'
                : step === 2
                ? 'Rate Expectations & Documents'
                : 'Profile Confirmation'}
            </span>
            <span className="font-mono tabular-nums text-ink-muted font-semibold">
              {Math.round((step / totalSteps) * 100)}%
            </span>
          </div>
          <div className="w-full h-1.5 bg-surface-hover rounded-full overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300 rounded-full"
              style={{ width: `${(step / totalSteps) * 100}%` }}
            />
          </div>
        </div>

        <StatusBanner variant="error" message={errorMsg} className="mb-4" />

        <div className="space-y-6 flex-grow flex flex-col">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-headline-lg text-ink mb-1">Verify Your Clinical Credentials</h1>
                <p className="text-body-md text-ink-muted">
                  We validate your Kenya Medical Practitioners and Dentists Council (KMPDC) license before clinics send offers.
                </p>
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-4">
                <div>
                  <label className="text-label-md text-ink-muted uppercase tracking-wider mb-1.5 block">
                    Full Legal Name (As per KMPDC)
                  </label>
                  <input
                    className="w-full px-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm font-semibold text-ink outline-none"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Dr. David Omondi"
                  />
                </div>
                <div>
                  <label className="text-label-md text-ink-muted uppercase tracking-wider mb-1.5 block">
                    Primary Practice County / Area
                  </label>
                  <input
                    className="w-full px-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm font-medium text-ink outline-none"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="Nairobi (Kilimani / Westlands)"
                  />
                </div>
                <div>
                  <label className="text-label-md text-ink-muted uppercase tracking-wider mb-1.5 block">
                    Kenyan Mobile / M-Pesa Number (Private Until Offer Accepted)
                  </label>
                  <input
                    type="tel"
                    className="w-full px-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 font-mono text-sm font-medium text-ink outline-none"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+254 712 345 678"
                  />
                </div>
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-3">
                <label className="text-label-md text-ink-muted uppercase tracking-wider block">
                  KMPDC License Number (e.g. A4930, B8304, C5921)
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted text-[20px]">
                      badge
                    </span>
                    <input
                      className="w-full pl-11 pr-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-mono text-sm font-bold text-ink outline-none uppercase"
                      placeholder="A4930"
                      type="text"
                      value={license}
                      onChange={(e) => setLicense(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleVerifyLicense}
                    disabled={isVerifying}
                    className="bg-primary hover:bg-primary-hover text-on-primary px-5 min-h-[44px] rounded-xl text-xs font-semibold active:scale-[0.98] transition-all flex items-center justify-center gap-1.5 disabled:opacity-70 shrink-0"
                  >
                    <span className="material-symbols-outlined text-[18px]">{isVerifying ? 'sync' : 'verified'}</span>
                    <span>{isVerifying ? 'Querying...' : 'Verify KMPDC'}</span>
                  </button>
                </div>

                {kmpdcResult && (
                  <div
                    className={`p-3.5 rounded-xl border text-xs leading-relaxed space-y-1.5 ${
                      kmpdcResult.verified
                        ? 'bg-secondary-container border-secondary-border text-on-secondary-container'
                        : kmpdcResult.formatValid
                        ? 'bg-primary-container border-primary/30 text-on-primary-container'
                        : 'bg-error-container border-error-border text-on-error-container'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold">
                      <span className="material-symbols-outlined text-base">
                        {kmpdcResult.verified ? 'check_circle' : kmpdcResult.formatValid ? 'schedule' : 'error'}
                      </span>
                      <span>{kmpdcResult.message}</span>
                    </div>
                    {kmpdcResult.data && (
                      <div className="pt-2 text-[11px] text-ink-muted grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-outline-variant">
                        <span>
                          Practitioner: <strong className="text-ink">{kmpdcResult.data.practitionerName}</strong>
                        </span>
                        <span>
                          Status: <strong className="text-secondary">{kmpdcResult.data.status}</strong>
                        </span>
                        <span>
                          Qualifications: <strong className="text-ink">{kmpdcResult.data.qualifications}</strong>
                        </span>
                        <span>
                          County: <strong className="text-ink">{kmpdcResult.data.county}</strong>
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                <label className="text-label-md text-ink-muted uppercase tracking-wider mb-2 block">
                  Primary Clinical Specialty
                </label>
                <div className="relative">
                  <select
                    className="w-full bg-surface-subtle border border-outline rounded-xl px-4 min-h-[44px] text-sm focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 appearance-none cursor-pointer text-ink font-medium outline-none"
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                  >
                    <option value="Orthodontics Specialist">Orthodontics Specialist</option>
                    <option value="General Dentistry">General Dentistry</option>
                    <option value="Oral & Maxillofacial Surgery">Oral & Maxillofacial Surgery</option>
                    <option value="Pediatric Dentistry">Pediatric Dentistry</option>
                    <option value="Periodontics & Implantology">Periodontics & Implantology</option>
                    <option value="Prosthodontics">Prosthodontics</option>
                    <option value="Endodontics">Endodontics</option>
                    <option value="Restorative Dentistry">Restorative Dentistry</option>
                  </select>
                  <span className="material-symbols-outlined absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-ink-muted">
                    expand_more
                  </span>
                </div>
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-3">
                <div className="flex justify-between items-center">
                  <label className="text-label-md text-ink-muted uppercase tracking-wider">
                    Years of Active Practice
                  </label>
                  <span className="font-mono tabular-nums text-base font-bold text-primary-ink">
                    {yearsOfPractice} Years
                  </span>
                </div>
                <input
                  className="w-full h-2 bg-surface-hover rounded-lg appearance-none cursor-pointer accent-primary"
                  max="30"
                  min="1"
                  type="range"
                  value={yearsOfPractice}
                  onChange={(e) => setYearsOfPractice(Number(e.target.value))}
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-headline-lg text-ink mb-1">Rate Expectations & Documents</h1>
                <p className="text-body-md text-ink-muted">
                  Set your minimum daily locum fee and monthly permanent contract benchmark in KES.
                </p>
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                <label className="text-label-md text-ink-muted uppercase tracking-wider mb-3 block">
                  Salary Expectations (KES)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-ink">Locum Shift (Per Day)</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-primary-ink">
                        KES
                      </span>
                      <input
                        className="w-full pl-12 pr-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 font-mono tabular-nums text-sm font-bold text-ink outline-none"
                        type="number"
                        min={1000}
                        value={locumRate}
                        onChange={(e) => setLocumRate(e.target.value)}
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-xs font-semibold text-ink">Permanent Position (Per Month)</label>
                    <div className="relative">
                      <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-primary-ink">
                        KES
                      </span>
                      <input
                        className="w-full pl-12 pr-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:border-primary focus:ring-2 focus:ring-primary/20 font-mono tabular-nums text-sm font-bold text-ink outline-none"
                        type="number"
                        min={1000}
                        value={permanentRate}
                        onChange={(e) => setPermanentRate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                <label className="text-label-md text-ink-muted uppercase tracking-wider mb-3 block">
                  KMPDC Retention Certificate / ID Card (Optional)
                </label>

                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                />

                {!uploadedDoc && !isUploading ? (
                  <div
                    className="border border-dashed border-outline rounded-2xl p-6 flex flex-col items-center justify-center bg-surface-subtle hover:bg-surface-muted transition-colors cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                  >
                    <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center mb-2">
                      <span className="material-symbols-outlined text-[24px]">upload_file</span>
                    </div>
                    <p className="text-xs text-ink font-semibold text-center">Click or Drag to Upload KMPDC Certificate</p>
                    <p className="text-[11px] text-ink-muted text-center mt-0.5">PDF, JPG or PNG · Max 5MB</p>
                  </div>
                ) : isUploading ? (
                  <div className="p-5 bg-surface-subtle rounded-xl border border-outline-variant flex items-center justify-center gap-2 text-xs text-ink-muted">
                    <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                    <span>Uploading document metadata...</span>
                  </div>
                ) : (
                  uploadedDoc && (
                    <div className="flex items-center justify-between p-3 bg-secondary-container rounded-xl border border-secondary-border text-xs">
                      <div className="flex items-center gap-2 truncate">
                        <span className="material-symbols-outlined text-secondary">check_circle</span>
                        <span className="font-semibold truncate text-ink">{uploadedDoc.name}</span>
                      </div>
                      <button
                        type="button"
                        aria-label="Remove uploaded document"
                        onClick={handleRemoveFile}
                        className="text-error hover:bg-error-container min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg transition-colors"
                      >
                        <span className="material-symbols-outlined text-base">delete</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h1 className="text-headline-lg text-ink mb-1">Profile Summary & Activation</h1>
                <p className="text-body-md text-ink-muted">
                  Review your matching profile details before entering the active clinic directory.
                </p>
              </div>

              <div className="bg-primary text-on-primary rounded-2xl p-6 space-y-2">
                <div className="flex items-center gap-2 text-white/90">
                  <span className="material-symbols-outlined text-xl">verified</span>
                  <span className="font-mono text-xs font-bold uppercase tracking-wider">
                    KMPDC {license.toUpperCase()}
                  </span>
                </div>
                <h2 className="text-headline-md text-white">{fullName}</h2>
                <p className="text-xs text-white/85">
                  {specialty} · {yearsOfPractice} Years Experience · {location}
                </p>
                <p className="font-mono tabular-nums text-xs font-bold pt-2 text-white">
                  Locum Rate: KES {Number(locumRate).toLocaleString()} / day
                </p>
              </div>

              <div className="bg-surface-card p-4 rounded-2xl border border-outline-variant flex items-center justify-between gap-4">
                <div>
                  <h3 className="font-semibold text-sm text-ink">Active Locum Availability</h3>
                  <p className="text-xs text-ink-muted">
                    Allow verified Kenyan dental clinics to dispatch reverse-recruitment offers to you.
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0 min-h-[44px]">
                  <input
                    type="checkbox"
                    checked={isVisible}
                    onChange={(e) => setIsVisible(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-11 h-6 bg-surface-hover border border-outline rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[11px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary peer-checked:border-primary" />
                </label>
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 pt-4 mt-auto">
            {step > 1 && (
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 min-h-[48px] border border-outline-variant text-ink font-semibold text-sm rounded-xl active:scale-[0.98] transition-all bg-surface-card hover:bg-surface-muted"
              >
                Back
              </button>
            )}
            <button
              type="button"
              disabled={isSaving}
              onClick={nextStep}
              className="flex-[2] min-h-[48px] bg-primary hover:bg-primary-hover text-on-primary font-semibold text-sm rounded-xl active:scale-[0.98] transition-all flex justify-center items-center gap-1.5 disabled:opacity-60"
            >
              <span>{step === totalSteps ? (isSaving ? 'Saving Profile...' : 'Complete & Go to Dashboard') : 'Continue'}</span>
              {step !== totalSteps && <span className="material-symbols-outlined text-[18px]">arrow_forward</span>}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
