import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import StatusBanner from '../components/StatusBanner';
import { useAuth } from '../lib/authContext';
import { ApiService, type ClinicProfile, type Dentist } from '../lib/api';
import { formatOfferRate } from '../lib/format';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const EQUIPMENT_LIST = [
  'Digital X-Ray (RVG)',
  'Class B Autoclave',
  'CBCT Scanner',
  'Rotary Endo Motor',
  'Apex Locator',
  'Intraoral Scanner',
  'Dental Implant Motor',
  'Soft Tissue Laser',
];

export default function SendOffer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const cachedClinic = user?.clinicProfile;

  const dentistId = searchParams.get('dentistId') || 'dentist-842';
  const [dentist, setDentist] = useState<Dentist | null>(null);
  const [clinic, setClinic] = useState<ClinicProfile | null>(cachedClinic || null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [positionType, setPositionType] = useState<'locum' | 'permanent'>('locum');
  const [salary, setSalary] = useState('15000');
  const [offerDates, setOfferDates] = useState('20th - 22nd Nov, 2026');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [equipment, setEquipment] = useState<string[]>(['Digital X-Ray (RVG)', 'Class B Autoclave', 'Rotary Endo Motor']);
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [clinicLocation, setClinicLocation] = useState(cachedClinic?.location || 'Westlands, Nairobi');
  const [enableEscrow, setEnableEscrow] = useState(true);
  const [mpesaPhone, setMpesaPhone] = useState(cachedClinic?.phone || user?.phone || '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [stkStatus, setStkStatus] = useState<'idle' | 'prompted' | 'completed'>('idle');
  const [mpesaReceipt, setMpesaReceipt] = useState<string | undefined>();
  const [showSuccess, setShowSuccess] = useState(false);

  useEffect(() => {
    async function loadData() {
      setLoading(true);
      setErrorMsg('');
      try {
        const [dentistData, clinicData] = await Promise.all([
          ApiService.getDentistById(dentistId),
          ApiService.getClinicProfile(),
        ]);
        setDentist(dentistData);
        setClinic(clinicData);
        setClinicLocation(clinicData.location);
        if (clinicData.phone) setMpesaPhone(clinicData.phone);
        if (dentistData.locumDailyRate) setSalary(String(dentistData.locumDailyRate));
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load practitioner or clinic details.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [dentistId]);

  const handleDayToggle = (day: string) => {
    setSelectedDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleEquipmentToggle = (item: string) => {
    setEquipment((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dentist) return;
    setErrorMsg('');

    const numericSalary = Number(salary);
    if (!Number.isFinite(numericSalary) || numericSalary < 1000) {
      setErrorMsg('Please enter a valid compensation amount of at least KES 1,000.');
      return;
    }
    if (!offerDates.trim()) {
      setErrorMsg('Please specify shift dates or a target start date.');
      return;
    }

    if (enableEscrow && positionType === 'locum') {
      const cleanedDigits = mpesaPhone.replace(/[^\d]/g, '');
      if (cleanedDigits.length < 9) {
        setErrorMsg('Please enter a valid Kenyan M-Pesa phone number (e.g., 0712345678 or +254712345678).');
        return;
      }
    }

    setIsSubmitting(true);
    try {
      let checkoutRequestId: string | undefined;

      if (enableEscrow && positionType === 'locum') {
        setStkStatus('prompted');
        const stk = await ApiService.initiateMpesaStkPush(mpesaPhone.trim(), numericSalary);
        checkoutRequestId = stk.CheckoutRequestID;

        const queryRes = await ApiService.queryMpesaStatus(stk.CheckoutRequestID);
        if (queryRes.transactionStatus !== 'Completed') {
          throw new Error('M-Pesa payment confirmation is still pending. Please retry.');
        }
        setMpesaReceipt(queryRes.mpesaReceiptNumber);
        setStkStatus('completed');
      }

      const apiRes = await ApiService.createOffer({
        dentistId: dentist.id,
        dates: offerDates.trim(),
        salaryValue: numericSalary,
        positionType,
        selectedDays,
        equipment,
        clinicLocation,
        additionalNotes:
          additionalNotes.trim() ||
          'We provide clinical support assistants, all PPE, and modern dental instrumentation.',
        enableEscrow: enableEscrow && positionType === 'locum',
        mpesaCheckoutRequestId: checkoutRequestId,
      });

      if (!apiRes.success) {
        throw new Error('Offer could not be saved.');
      }
      setShowSuccess(true);
    } catch (err) {
      setStkStatus('idle');
      setErrorMsg(err instanceof Error ? err.message : 'Failed to dispatch offer. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getWhatsAppShareText = () => {
    const clinicTitle = clinic?.name || 'our clinic';
    return `Habari ${dentist?.name || 'Doctor'}, ${clinicTitle} (${clinicLocation}) has sent you a formal reverse-recruitment offer on DentMatch KE for a ${positionType.toUpperCase()} role (${offerDates}) at KES ${Number(salary).toLocaleString()}${positionType === 'locum' ? '/day' : '/month'}. Please review and respond on DentMatch KE.`;
  };

  const getWhatsAppLink = () => {
    const text = encodeURIComponent(getWhatsAppShareText());
    if (dentist?.phone) {
      const digits = dentist.phone.replace(/[^\d]/g, '');
      return `https://wa.me/${digits}?text=${text}`;
    }
    return `https://wa.me/?text=${text}`;
  };

  return (
    <div className="bg-surface text-ink min-h-screen">
      <AppHeader
        homeTo="/browse"
        backTo="/browse"
        backLabel="Back to directory"
        maxWidthClass="max-w-5xl"
        rightSlot={
          <nav className="hidden sm:flex items-center gap-2">
            <Link
              to="/browse"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
            >
              Browse
            </Link>
            <Link
              to="/profile/clinic"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap"
            >
              Clinic Profile
            </Link>
          </nav>
        }
      />

      <main className="py-6 md:py-10 pb-24 px-4 md:px-8 max-w-5xl mx-auto">
        {loading ? (
          <div className="py-20 text-center text-ink-muted">
            <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink mb-2">
              progress_activity
            </span>
            <p className="text-sm">Loading offer builder...</p>
          </div>
        ) : !dentist ? (
          <div className="bg-surface-card border border-outline-variant rounded-2xl p-8 max-w-md mx-auto text-center space-y-4 mt-8">
            <span className="material-symbols-outlined text-4xl text-error">error</span>
            <h1 className="text-headline-sm text-ink">Practitioner Not Found</h1>
            <p className="text-xs text-ink-muted">{errorMsg || 'Please choose a practitioner from the talent directory.'}</p>
            <Link
              to="/browse"
              className="inline-flex items-center justify-center bg-primary hover:bg-primary-hover text-on-primary px-6 min-h-[44px] rounded-xl font-semibold text-sm"
            >
              Back to Directory
            </Link>
          </div>
        ) : showSuccess ? (
          <div className="bg-surface-card border border-outline-variant rounded-2xl p-8 max-w-lg mx-auto text-center space-y-6 mt-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary-container border border-secondary-border text-secondary flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-3xl" style={{ fontVariationSettings: "'FILL' 1" }}>
                check_circle
              </span>
            </div>
            <div className="space-y-1.5">
              <h1 className="text-headline-md text-ink">Binding Offer Dispatched</h1>
              <p className="text-body-md text-ink-muted">
                Your offer has been officially registered for <strong className="text-ink">{dentist.name}</strong>.
              </p>
            </div>

            <div className="bg-surface-subtle p-4 rounded-xl text-left border border-outline-variant space-y-2.5 text-xs">
              <div className="flex justify-between border-b border-outline-variant pb-2">
                <span className="text-ink-muted">Practitioner:</span>
                <span className="font-mono font-semibold text-ink">
                  {dentist.name} ({dentist.license})
                </span>
              </div>
              <div className="flex justify-between border-b border-outline-variant pb-2">
                <span className="text-ink-muted">Position Type:</span>
                <span className="font-mono font-bold uppercase text-primary-ink">{positionType}</span>
              </div>
              <div className="flex justify-between border-b border-outline-variant pb-2">
                <span className="text-ink-muted">Dates / Start:</span>
                <span className="font-semibold text-ink">{offerDates}</span>
              </div>
              <div className="flex justify-between border-b border-outline-variant pb-2">
                <span className="text-ink-muted">Compensation:</span>
                <span className="font-mono tabular-nums font-bold text-primary-ink">
                  {formatOfferRate(Number(salary), positionType)}
                </span>
              </div>
              {enableEscrow && positionType === 'locum' && (
                <div className="flex justify-between pt-1 text-xs text-secondary font-semibold">
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-sm">verified_user</span>
                    M-Pesa Escrow:
                  </span>
                  <span className="font-mono tabular-nums">
                    KES {Number(salary).toLocaleString()} Held {mpesaReceipt ? `(${mpesaReceipt})` : ''}
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-3 pt-1">
              <a
                href={getWhatsAppLink()}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[48px] bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm"
              >
                <span className="material-symbols-outlined text-xl">chat</span>
                <span>Share Offer Summary via WhatsApp</span>
              </a>
              <button
                type="button"
                onClick={() => navigate('/profile/clinic')}
                className="w-full min-h-[44px] border border-outline-variant hover:bg-surface-muted text-ink font-semibold rounded-xl transition-colors text-sm"
              >
                View in Clinic Sent Offers
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="mb-6">
              <h1 className="text-headline-lg text-ink">Draft Offer for {dentist.name}</h1>
              <p className="text-xs font-mono text-ink-muted mt-1">
                KMPDC {dentist.isVerified ? 'Verified' : 'Pending Review'} · {dentist.specialty}
              </p>
            </div>

            <StatusBanner variant="error" message={errorMsg} className="mb-5" />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form className="lg:col-span-8 space-y-5" onSubmit={handleSubmit}>
                <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-4">
                  <h2 className="text-headline-sm text-ink flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink text-xl">assignment</span>
                    <span>1. Position & Compensation</span>
                  </h2>
                  <div className="space-y-4">
                    <div>
                      <label className="text-xs font-semibold text-ink-muted block mb-2">Position Type</label>
                      <div className="grid grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => {
                            setPositionType('locum');
                            setSalary(String(dentist.locumDailyRate || 15000));
                            setOfferDates('20th - 22nd Nov, 2026');
                          }}
                          className={`p-3.5 min-h-[72px] border rounded-xl transition-all font-semibold text-sm flex flex-col items-center justify-center gap-1 ${
                            positionType === 'locum'
                              ? 'border-primary bg-primary-container text-on-primary-container'
                              : 'border-outline-variant bg-surface-subtle hover:bg-surface-muted text-ink-muted'
                          }`}
                        >
                          <span className="material-symbols-outlined text-xl">event_available</span>
                          <span>Locum (Per Day)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPositionType('permanent');
                            setSalary(String(dentist.permanentMonthlyRate || 220000));
                            setOfferDates('Full Time — Starting 1st Dec, 2026');
                          }}
                          className={`p-3.5 min-h-[72px] border rounded-xl transition-all font-semibold text-sm flex flex-col items-center justify-center gap-1 ${
                            positionType === 'permanent'
                              ? 'border-primary bg-primary-container text-on-primary-container'
                              : 'border-outline-variant bg-surface-subtle hover:bg-surface-muted text-ink-muted'
                          }`}
                        >
                          <span className="material-symbols-outlined text-xl">badge</span>
                          <span>Permanent (Monthly)</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="text-xs font-semibold text-ink-muted block mb-1.5">
                          {positionType === 'permanent' ? 'Proposed Monthly Salary (KES)' : 'Daily Locum Rate (KES)'}
                        </label>
                        <div className="relative">
                          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-xs font-bold text-primary-ink">
                            KES
                          </span>
                          <input
                            value={salary}
                            onChange={(e) => setSalary(e.target.value)}
                            className="w-full pl-14 pr-4 min-h-[48px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-mono tabular-nums font-bold text-lg text-ink"
                            placeholder="15000"
                            type="number"
                            required
                            min={1000}
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-semibold text-ink-muted block mb-1.5">
                          {positionType === 'permanent' ? 'Start Date / Term' : 'Shift Dates'}
                        </label>
                        <input
                          value={offerDates}
                          onChange={(e) => setOfferDates(e.target.value)}
                          className="w-full px-4 min-h-[48px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all font-medium text-sm text-ink"
                          placeholder={positionType === 'permanent' ? 'Full Time — Starting 1st Dec' : 'e.g. 20th - 22nd Nov, 2026'}
                          type="text"
                          required
                        />
                      </div>
                    </div>
                    <p className="text-xs text-ink-muted flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-primary-ink">insights</span>
                      <span>
                        Practitioner expectation:{' '}
                        <strong className="font-mono tabular-nums text-ink">{dentist.expectedSalary}</strong>
                      </span>
                    </p>
                  </div>
                </div>

                <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                  <h2 className="text-headline-sm text-ink mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink text-xl">calendar_month</span>
                    <span>2. Shift Schedule / Working Days</span>
                  </h2>
                  <div className="flex flex-wrap gap-2">
                    {DAYS.map((day) => (
                      <button
                        key={day}
                        onClick={() => handleDayToggle(day)}
                        className={`px-3.5 min-h-[44px] rounded-xl border text-xs font-semibold transition-colors ${
                          selectedDays.includes(day)
                            ? 'border-primary bg-primary text-on-primary'
                            : 'border-outline-variant bg-surface-subtle hover:bg-surface-muted text-ink'
                        }`}
                        type="button"
                      >
                        {day}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                  <h2 className="text-headline-sm text-ink mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink text-xl">biotech</span>
                    <span>3. Equipment Available at Clinic</span>
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {EQUIPMENT_LIST.map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => handleEquipmentToggle(item)}
                        className={`flex items-center gap-2.5 px-3.5 min-h-[44px] border rounded-xl transition-colors text-left text-xs font-medium ${
                          equipment.includes(item)
                            ? 'bg-primary-container text-on-primary-container border-primary/40 font-semibold'
                            : 'bg-surface-subtle hover:bg-surface-muted border-outline-variant text-ink'
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px] text-primary-ink">
                          {equipment.includes(item) ? 'check_box' : 'check_box_outline_blank'}
                        </span>
                        <span>{item}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-4">
                  <h2 className="text-headline-sm text-ink flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink text-xl">location_on</span>
                    <span>4. Practice Location & Clinical Notes</span>
                  </h2>
                  <div>
                    <label className="text-xs font-semibold text-ink-muted block mb-1.5">Clinic Branch Address</label>
                    <input
                      className="w-full px-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none text-sm text-ink"
                      type="text"
                      value={clinicLocation}
                      onChange={(e) => setClinicLocation(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-ink-muted block mb-1.5">
                      Special Notes / Case Mix Requirements
                    </label>
                    <textarea
                      value={additionalNotes}
                      onChange={(e) => setAdditionalNotes(e.target.value)}
                      rows={3}
                      placeholder="e.g., We have 4 fixed appliance reviews and 2 impactions scheduled."
                      className="w-full p-3.5 bg-surface-subtle border border-outline rounded-xl outline-none focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm text-ink placeholder:text-ink-subtle"
                    />
                  </div>
                </div>

                {positionType === 'locum' && (
                  <div className="bg-surface-card p-5 rounded-2xl border border-secondary-border space-y-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <span className="material-symbols-outlined text-secondary text-2xl">
                          account_balance_wallet
                        </span>
                        <div>
                          <h3 className="font-semibold text-sm text-ink">
                            Safaricom Lipa Na M-Pesa Escrow Guarantee
                          </h3>
                          <p className="text-xs text-ink-muted">
                            Holds locum fee in escrow until clinical shift completion.
                          </p>
                        </div>
                      </div>
                      <input
                        type="checkbox"
                        aria-label="Enable M-Pesa Escrow Guarantee"
                        checked={enableEscrow}
                        onChange={(e) => setEnableEscrow(e.target.checked)}
                        className="w-5 h-5 accent-primary cursor-pointer shrink-0"
                      />
                    </div>

                    {enableEscrow && (
                      <div className="pt-3 border-t border-outline-variant space-y-2">
                        <label className="text-xs font-semibold text-ink-muted block">
                          M-Pesa Phone Number for STK Push
                        </label>
                        <input
                          className="w-full px-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl focus:bg-surface-card focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none font-mono text-sm text-ink"
                          value={mpesaPhone}
                          onChange={(e) => setMpesaPhone(e.target.value)}
                          placeholder="0712345678"
                        />
                        <p className="text-[11px] text-secondary">
                          An STK Push prompt confirms the escrow deposit when dispatching this offer.
                        </p>
                      </div>
                    )}
                  </div>
                )}

                <div className="pt-1">
                  <button
                    disabled={isSubmitting}
                    className="w-full bg-primary hover:bg-primary-hover text-on-primary transition-all min-h-[48px] rounded-xl font-semibold flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-50 text-sm"
                    type="submit"
                  >
                    {isSubmitting ? (
                      <>
                        <span className="material-symbols-outlined animate-spin text-xl">progress_activity</span>
                        <span>{stkStatus === 'prompted' ? 'Confirming M-Pesa STK Push...' : 'Submitting Offer...'}</span>
                      </>
                    ) : (
                      <>
                        <span>Submit Direct Offer</span>
                        <span className="material-symbols-outlined text-xl">send</span>
                      </>
                    )}
                  </button>
                  <p className="text-center mt-2.5 text-xs text-ink-muted">
                    Offers adhere to KMPDC ethical guidelines and standard Kenyan dental locum agreements.
                  </p>
                </div>
              </form>

              <aside className="lg:col-span-4 space-y-5">
                <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant">
                  <h3 className="font-semibold text-sm text-ink mb-3 flex items-center gap-2">
                    <span className="material-symbols-outlined text-primary-ink text-lg">person</span>
                    <span>Practitioner Summary</span>
                  </h3>
                  <div className="flex items-center gap-3 mb-4 p-3 rounded-xl bg-surface-subtle border border-outline-variant">
                    <div className="w-11 h-11 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center font-mono font-bold text-sm shrink-0">
                      {dentist.avatarInitials || 'DR'}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-sm text-ink truncate">{dentist.name}</p>
                      <p className="text-xs text-primary-ink font-semibold uppercase truncate">{dentist.specialty}</p>
                    </div>
                  </div>

                  <ul className="space-y-2.5 text-xs">
                    <li className="flex items-center gap-2 text-ink">
                      <span className="material-symbols-outlined text-secondary text-base">verified</span>
                      <span>
                        KMPDC License: <strong className="font-mono">{dentist.license}</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2 text-ink">
                      <span className="material-symbols-outlined text-primary-ink text-base">school</span>
                      <span className="truncate">{dentist.education.degree}</span>
                    </li>
                    <li className="flex items-center gap-2 text-ink">
                      <span className="material-symbols-outlined text-warning text-base">star</span>
                      <span>
                        Rating: <strong className="font-mono tabular-nums">{dentist.rating} / 5.0</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2 text-ink">
                      <span className="material-symbols-outlined text-primary-ink text-base">payments</span>
                      <span>
                        Rate: <strong className="font-mono tabular-nums">{dentist.expectedSalary}</strong>
                      </span>
                    </li>
                  </ul>
                </div>

                <div className="bg-surface-subtle p-5 rounded-2xl border border-outline-variant space-y-2">
                  <div className="flex items-center gap-2 text-xs font-semibold text-secondary">
                    <span className="material-symbols-outlined text-base">verified_user</span>
                    <span>Kenya Data Protection Act Compliant</span>
                  </div>
                  <p className="text-xs text-ink-muted leading-relaxed">
                    Practitioner mobile contact details stay masked until the clinician formally accepts your offer.
                  </p>
                </div>
              </aside>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
