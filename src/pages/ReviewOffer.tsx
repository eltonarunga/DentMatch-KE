import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import OfferMessagesPanel from '../components/OfferMessagesPanel';
import StatusBanner from '../components/StatusBanner';
import { ApiService, type Offer } from '../lib/api';
import { formatOfferRate } from '../lib/format';

export default function ReviewOffer() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const offerId = searchParams.get('offerId') || '';
  const [offer, setOffer] = useState<Offer | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  const [isAccepting, setIsAccepting] = useState(false);
  const [isDeclining, setIsDeclining] = useState(false);
  const [isCountering, setIsCountering] = useState(false);
  const [showCounterModal, setShowCounterModal] = useState(false);
  const [counterRate, setCounterRate] = useState('18000');
  const [counterNote, setCounterNote] = useState(
    'I am available for the requested shift with adjusted specialist rate.'
  );

  useEffect(() => {
    async function loadOffer() {
      setLoading(true);
      setErrorMsg('');
      try {
        if (offerId) {
          const data = await ApiService.getOfferById(offerId);
          setOffer(data);
          setCounterRate(String(Math.round(data.salaryValue * 1.15)));
        } else {
          const allOffers = await ApiService.getOffers();
          if (allOffers.length > 0) {
            setOffer(allOffers[0]);
            setCounterRate(String(Math.round(allOffers[0].salaryValue * 1.15)));
          }
        }
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load offer details.');
      } finally {
        setLoading(false);
      }
    }
    loadOffer();
  }, [offerId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-surface text-ink">
        <div className="text-center space-y-2">
          <span className="material-symbols-outlined animate-spin text-4xl text-primary-ink">progress_activity</span>
          <p className="text-sm text-ink-muted">Loading contract offer...</p>
        </div>
      </div>
    );
  }

  if (!offer) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-surface text-ink">
        <div className="text-center space-y-4 max-w-sm bg-surface-card border border-outline-variant rounded-2xl p-6">
          <span className="material-symbols-outlined text-4xl text-ink-muted">error</span>
          <h2 className="text-headline-sm text-ink">Offer Not Found</h2>
          {errorMsg && <p className="text-xs text-error">{errorMsg}</p>}
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="w-full bg-primary hover:bg-primary-hover text-on-primary min-h-[44px] rounded-xl font-semibold text-sm"
          >
            Return to Dashboard
          </button>
        </div>
      </div>
    );
  }

  const getWhatsAppConfirmUrl = () => {
    const clinicDigits = (offer.clinicPhone || '').replace(/[^\d]/g, '');
    const text = `Habari ${offer.clinicName}, this is ${offer.dentistName} (KMPDC Verified). I have formally accepted your clinical ${offer.role.toLowerCase()} offer (${offer.rate}) on DentMatch KE. Let's synchronize patient appointments!`;
    return clinicDigits
      ? `https://wa.me/${clinicDigits}?text=${encodeURIComponent(text)}`
      : `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const handleAccept = async () => {
    setIsAccepting(true);
    setErrorMsg('');
    try {
      const res = await ApiService.updateOfferStatus(offer.id, 'Accepted');
      setOffer(res.offer);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not accept offer.');
    } finally {
      setIsAccepting(false);
    }
  };

  const handleDecline = async () => {
    setIsDeclining(true);
    setErrorMsg('');
    try {
      const res = await ApiService.updateOfferStatus(offer.id, 'Declined');
      setOffer(res.offer);
      setTimeout(() => navigate('/dashboard'), 600);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not decline offer.');
      setIsDeclining(false);
    }
  };

  const handleCounterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCountering(true);
    setErrorMsg('');
    try {
      const formattedRate = formatOfferRate(Number(counterRate), offer.positionType);

      const res = await ApiService.counterOffer(offer.id, {
        proposedRate: formattedRate,
        proposedDays: offer.selectedDays || ['Mon', 'Tue', 'Wed'],
        note: counterNote,
      });

      setOffer(res.offer);
      setShowCounterModal(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not submit counter-offer.');
    } finally {
      setIsCountering(false);
    }
  };

  return (
    <div className="bg-surface text-ink min-h-screen pb-16">
      <AppHeader
        homeTo="/dashboard"
        backTo="/dashboard"
        backLabel="Back to dashboard"
        title="Contract Handshake"
        maxWidthClass="max-w-3xl"
        rightSlot={
          <span className="font-mono text-xs font-semibold text-secondary flex items-center gap-1 whitespace-nowrap">
            <span className="material-symbols-outlined text-[15px]">verified</span>
            <span className="hidden sm:inline">KMPDC Standard</span>
          </span>
        }
      />

      <main className="max-w-3xl mx-auto px-4 py-6 md:py-10">
        <StatusBanner variant="error" message={errorMsg} className="mb-4" />

        <div className="bg-surface-card border border-outline-variant rounded-2xl p-5 mb-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-2xl">domain</span>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-headline-sm text-ink">{offer.clinicName}</h1>
                <span
                  className="material-symbols-outlined text-secondary text-[18px]"
                  title="Verified Clinic"
                  style={{ fontVariationSettings: "'FILL' 1" }}
                >
                  verified
                </span>
              </div>
              <p className="text-xs text-ink-muted flex items-center gap-1 mt-0.5">
                <span className="material-symbols-outlined text-[15px] text-primary-ink">location_on</span>
                {offer.clinicLocation}
              </p>
            </div>
          </div>
          <div className="inline-flex items-center gap-1.5 bg-surface-subtle border border-outline-variant text-ink px-3 py-1.5 rounded-md font-mono font-semibold text-xs self-start sm:self-auto">
            <span className="material-symbols-outlined text-[15px] text-primary-ink">schedule</span>
            <span>{offer.status} Offer</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          <div className="bg-surface-card border border-outline-variant rounded-2xl p-5 space-y-4">
            <h2 className="font-mono text-xs uppercase tracking-wider text-ink-muted">1. Contract Terms</h2>

            <div className="space-y-3.5 text-xs">
              <div>
                <p className="text-ink-muted mb-1">Position Role</p>
                <span className="inline-block px-2.5 py-1 bg-primary-container text-on-primary-container rounded-md font-mono font-semibold">
                  {offer.role}
                </span>
              </div>

              <div>
                <p className="text-ink-muted mb-1">Planned Shift Schedule</p>
                <p className="text-sm text-ink font-semibold">{offer.dates}</p>
                <p className="text-ink-muted mt-0.5">Days: {offer.selectedDays?.join(', ') || 'Mon - Fri'}</p>
              </div>

              <div>
                <p className="text-ink-muted mb-1">Offered Compensation</p>
                <p className="font-mono tabular-nums text-xl text-primary-ink font-bold">{offer.rate}</p>
                <p className="text-ink-muted mt-1">
                  Status: <strong className="font-mono uppercase text-ink">{offer.status}</strong>
                  {offer.escrowStatus && offer.escrowStatus !== 'None' && (
                    <span className="ml-2 text-secondary font-semibold">· Escrow: {offer.escrowStatus}</span>
                  )}
                </p>
                {offer.counterOffer && (
                  <div className="mt-2.5 p-3 rounded-xl bg-primary-container border border-primary/20">
                    <p className="font-mono font-bold text-on-primary-container">
                      Your Counter-Offer: {offer.counterOffer.proposedRate}
                    </p>
                    <p className="text-ink-muted mt-0.5">{offer.counterOffer.note}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="bg-surface-card border border-outline-variant rounded-2xl p-5 space-y-4">
            <h2 className="font-mono text-xs uppercase tracking-wider text-ink-muted">
              2. Clinical Equipment & Support
            </h2>

            <div className="space-y-4 text-xs">
              <div>
                <p className="text-ink-muted mb-2">Equipped Facilities</p>
                <div className="flex flex-wrap gap-1.5">
                  {offer.equipment?.map((eq, i) => (
                    <span
                      key={i}
                      className="bg-surface-subtle text-ink px-2.5 py-1 rounded-md font-medium border border-outline-variant"
                    >
                      {eq}
                    </span>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-ink-muted mb-1.5">Chairside Dental Assistant</p>
                <div className="flex items-center gap-2.5 bg-surface-subtle p-3 rounded-xl border border-outline-variant">
                  <span className="material-symbols-outlined text-primary-ink text-xl">group</span>
                  <div>
                    <span className="font-semibold text-ink text-xs block">Certified Nursing Assistant Provided</span>
                    <span className="text-ink-muted text-[11px]">Chairside preparation, sterilization & charting</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {offer.additionalNotes && (
          <div className="bg-surface-subtle border border-outline-variant rounded-2xl p-4 mb-6">
            <h3 className="text-xs font-semibold text-primary-ink mb-1.5 flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px]">chat</span>
              <span>Message from Clinic Medical Director</span>
            </h3>
            <p className="text-xs text-ink leading-relaxed italic">"{offer.additionalNotes}"</p>
          </div>
        )}

        <div className="mb-6">
          <OfferMessagesPanel offerId={offer.id} />
        </div>

        {offer.status === 'Accepted' && (
          <div className="mb-6 p-5 rounded-2xl bg-secondary-container border border-secondary-border flex flex-col sm:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="font-bold text-sm text-on-secondary-container">Contract Accepted</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {offer.clinicPhone
                  ? `Coordinate arrival and patient schedule directly with ${offer.clinicName} (${offer.clinicPhone}) on WhatsApp.`
                  : `Contract confirmed with ${offer.clinicName}. Share your confirmation on WhatsApp.`}
              </p>
            </div>
            <a
              href={getWhatsAppConfirmUrl()}
              target="_blank"
              rel="noreferrer"
              className="w-full sm:w-auto px-5 min-h-[44px] bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold rounded-xl flex items-center justify-center gap-2 text-xs transition-colors"
            >
              <span className="material-symbols-outlined text-base">chat</span>
              <span>Open WhatsApp Chat</span>
            </a>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-3 items-center border-t border-outline-variant pt-6">
          <button
            type="button"
            onClick={handleDecline}
            disabled={isDeclining || isAccepting || offer.status === 'Accepted' || offer.status === 'Declined'}
            className="w-full sm:w-auto px-5 min-h-[48px] font-semibold text-error border border-outline-variant hover:bg-error-container rounded-xl transition-colors text-xs disabled:opacity-50"
          >
            {isDeclining ? 'Processing...' : offer.status === 'Declined' ? 'Declined' : 'Decline Offer'}
          </button>

          <button
            type="button"
            onClick={() => setShowCounterModal(true)}
            disabled={offer.status === 'Accepted' || offer.status === 'Declined'}
            className="w-full sm:w-auto px-5 min-h-[48px] font-semibold text-ink border border-outline-variant hover:bg-surface-muted rounded-xl transition-colors text-xs disabled:opacity-50"
          >
            Counter-Offer Rate
          </button>

          <button
            type="button"
            onClick={handleAccept}
            disabled={isAccepting || isDeclining || offer.status === 'Accepted' || offer.status === 'Declined'}
            className="w-full sm:flex-1 min-h-[48px] px-6 bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50 text-xs"
          >
            {isAccepting ? (
              <>
                <span className="material-symbols-outlined animate-spin text-sm">progress_activity</span>
                <span>Confirming Acceptance...</span>
              </>
            ) : offer.status === 'Accepted' ? (
              'Contract Accepted'
            ) : (
              <>
                <span className="material-symbols-outlined text-base">verified</span>
                <span>Accept Binding Offer</span>
              </>
            )}
          </button>
        </div>
      </main>

      {showCounterModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Submit counter offer"
          className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-xs"
        >
          <div className="bg-surface-card w-full max-w-md rounded-2xl p-6 space-y-4 border border-outline-variant">
            <div className="flex justify-between items-center">
              <h3 className="text-headline-sm text-ink">Submit Counter-Offer</h3>
              <button
                type="button"
                aria-label="Close counter-offer modal"
                onClick={() => setShowCounterModal(false)}
                className="text-ink-muted hover:text-ink min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-surface-muted"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleCounterSubmit} className="space-y-4 text-xs">
              <div>
                <label className="font-semibold text-ink-muted block mb-1">
                  {offer.positionType === 'permanent' ? 'Your Proposed Monthly Salary (KES)' : 'Your Proposed Daily Rate (KES)'}
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono font-bold text-primary-ink">
                    KES
                  </span>
                  <input
                    type="number"
                    min={1000}
                    value={counterRate}
                    onChange={(e) => setCounterRate(e.target.value)}
                    className="w-full pl-14 pr-4 min-h-[44px] bg-surface-subtle border border-outline rounded-xl font-mono tabular-nums text-sm font-bold text-ink outline-none focus:bg-surface-card focus:border-primary"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="font-semibold text-ink-muted block mb-1">Clinical Note / Reason for Counter</label>
                <textarea
                  value={counterNote}
                  onChange={(e) => setCounterNote(e.target.value)}
                  rows={3}
                  className="w-full p-3 bg-surface-subtle border border-outline rounded-xl text-xs text-ink outline-none focus:bg-surface-card focus:border-primary"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCounterModal(false)}
                  className="flex-1 min-h-[44px] border border-outline-variant text-ink font-semibold rounded-xl hover:bg-surface-muted"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCountering}
                  className="flex-1 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-xl flex items-center justify-center gap-1.5"
                >
                  {isCountering ? 'Submitting...' : 'Send Counter-Offer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
