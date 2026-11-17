import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import { SessionStore } from '../lib/dataStore';
import { ApiService, type Dentist, type Offer } from '../lib/api';

export default function DentistDashboard() {
  const cachedUser = SessionStore.getUser();
  const [dentist, setDentist] = useState<Dentist | null>(cachedUser?.dentistProfile || null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    async function loadDashboard() {
      setLoading(true);
      setErrorMsg('');
      try {
        const [user, offerList] = await Promise.all([
          ApiService.getCurrentUser(),
          ApiService.getOffers(),
        ]);
        if (user.dentistProfile) setDentist(user.dentistProfile);
        setOffers(offerList);
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load dashboard data.');
      } finally {
        setLoading(false);
      }
    }
    loadDashboard();
  }, []);

  const activeCount = offers.filter((o) => o.status === 'Pending' || o.status === 'Countered').length;

  const badgeClass = (status: Offer['status']) => {
    switch (status) {
      case 'Accepted':
        return 'bg-secondary-container text-on-secondary-container border-secondary-border';
      case 'Declined':
        return 'bg-error-container text-on-error-container border-error-border';
      case 'Countered':
        return 'bg-warning-container text-warning border-warning-border';
      default:
        return 'bg-surface-muted text-ink border-outline-variant';
    }
  };

  return (
    <div className="bg-surface text-ink font-body-md min-h-screen pb-24">
      <AppHeader
        homeTo="/dashboard"
        rightSlot={
          <nav className="hidden md:flex gap-2 items-center">
            <Link
              to="/dashboard"
              className="text-label-md text-primary-ink bg-primary-container px-3 py-2 rounded-xl whitespace-nowrap shrink-0"
            >
              Dashboard
            </Link>
            <Link
              to="/profile/dentist"
              className="text-label-md text-ink-muted hover:text-ink hover:bg-surface-muted px-3 py-2 rounded-xl transition-colors whitespace-nowrap shrink-0"
            >
              Profile
            </Link>
          </nav>
        }
      />

      <main className="max-w-7xl mx-auto px-4 md:px-8 pt-6 md:pt-8 space-y-8">
        {errorMsg && (
          <div
            className="p-3.5 rounded-xl bg-error-container border border-error-border text-on-error-container text-xs font-medium flex items-center gap-2"
            role="alert"
          >
            <span className="material-symbols-outlined text-[18px]">error</span>
            <span>{errorMsg}</span>
          </div>
        )}

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="md:col-span-2 bg-surface-card border border-outline-variant p-6 rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-headline-lg text-ink mb-2">
                Welcome back, {dentist?.name || 'Practitioner'}
              </h1>
              <p className="text-xs font-mono text-ink-muted flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 text-secondary font-semibold">
                  <span className="material-symbols-outlined text-[15px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    verified
                  </span>
                  {dentist?.isVerified
                    ? `KMPDC Verified (${dentist.license})`
                    : `KMPDC ${dentist?.verificationStatus || 'Pending'} (${dentist?.license || 'N/A'})`}
                </span>
                <span>·</span>
                <span>{dentist?.specialty || 'Dental Practitioner'}</span>
              </p>
            </div>
            <div className="flex flex-col sm:items-end">
              <span className="font-mono tabular-nums text-primary-ink font-bold text-3xl md:text-4xl">
                {activeCount}
              </span>
              <span className="text-ink-muted text-label-md uppercase tracking-wider">Active Offers</span>
            </div>
          </div>

          <div className="bg-surface-subtle text-ink p-6 rounded-2xl flex flex-col justify-between border border-outline-variant gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-headline-sm text-ink">Profile Strength</h2>
                <span className="font-mono tabular-nums text-xs font-bold text-primary-ink">
                  {dentist?.isVerified ? '90%' : '65%'}
                </span>
              </div>
              <div className="w-full bg-surface-hover rounded-full h-1.5 mb-3">
                <div
                  className="bg-primary h-1.5 rounded-full transition-all"
                  style={{ width: dentist?.isVerified ? '90%' : '65%' }}
                />
              </div>
              <p className="text-body-md text-ink-muted text-xs leading-relaxed">
                {dentist?.isVerified
                  ? 'Your KMPDC registration is verified. Keep your equipment and locum rate current.'
                  : 'Complete KMPDC verification and upload your retention certificate to boost clinic trust.'}
              </p>
            </div>
            <Link
              to="/profile/dentist"
              className="bg-surface-card hover:bg-surface-muted text-ink font-semibold min-h-[44px] rounded-xl w-full transition-colors flex items-center justify-center border border-outline text-sm"
            >
              Update Profile
            </Link>
          </div>
        </section>

        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-headline-md text-ink">Incoming Clinic Opportunities</h2>
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted">
              <span className="material-symbols-outlined text-[16px] text-secondary">verified_user</span>
              Escrow Guard Active
            </span>
          </div>

          <div className="space-y-4">
            {loading ? (
              <div className="py-12 text-center bg-surface-subtle border border-outline-variant rounded-2xl text-ink-muted">
                <span className="material-symbols-outlined animate-spin text-3xl text-primary-ink mb-2">
                  progress_activity
                </span>
                <p className="text-sm">Loading your offers...</p>
              </div>
            ) : offers.length === 0 ? (
              <div className="py-12 px-4 text-center bg-surface-subtle border border-outline-variant rounded-2xl text-ink-muted space-y-3">
                <span className="material-symbols-outlined text-4xl text-ink-subtle">dashboard_customize</span>
                <p className="text-sm">No active offers right now. Enable Profile Visibility so clinics can reach you.</p>
                <Link
                  to="/profile/dentist"
                  className="inline-flex items-center justify-center px-5 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary text-xs font-semibold rounded-xl"
                >
                  Review Profile Visibility
                </Link>
              </div>
            ) : (
              offers.map((offer) => (
                <div
                  key={offer.id}
                  className="bg-surface-card border border-outline-variant rounded-2xl p-5 md:p-6 hover:border-outline transition-colors"
                >
                  <div className="grid grid-cols-1 md:grid-cols-4 gap-6 items-center">
                    <div className="md:col-span-1 md:border-r border-outline-variant md:pr-4 space-y-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-surface-muted flex items-center justify-center border border-outline-variant shrink-0">
                          <span className="material-symbols-outlined text-primary-ink text-[20px]">apartment</span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-headline-sm text-ink truncate">{offer.clinicName}</h3>
                          <p className="text-xs text-ink-muted truncate">{offer.clinicLocation}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 items-center">
                        <span className="px-2 py-0.5 bg-primary-container text-on-primary-container rounded-md text-[11px] font-mono font-semibold uppercase">
                          {offer.role}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-mono font-semibold uppercase ${badgeClass(
                            offer.status
                          )}`}
                        >
                          {offer.status}
                        </span>
                        {offer.escrowStatus && offer.escrowStatus !== 'None' && (
                          <span className="px-2 py-0.5 rounded-md border border-secondary-border bg-secondary-container text-on-secondary-container text-[11px] font-mono font-semibold uppercase">
                            Escrow: {offer.escrowStatus}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="md:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-[11px] text-ink-muted uppercase font-semibold tracking-wider mb-1">
                          Compensation Terms
                        </p>
                        <p className="font-mono tabular-nums text-primary-ink font-bold text-lg md:text-xl">
                          {offer.rate}
                        </p>
                        <p className="text-xs text-ink-muted font-medium mt-1">Dates: {offer.dates}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-ink-muted uppercase font-semibold tracking-wider mb-1.5">
                          Clinic Equipment
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {offer.equipment.slice(0, 3).map((eq) => (
                            <span
                              key={eq}
                              className="bg-surface-subtle text-ink-muted border border-outline-variant px-2 py-0.5 rounded-md text-[11px] font-medium"
                            >
                              {eq}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="md:col-span-1 flex items-center justify-end">
                      <Link
                        to={`/review-offer?offerId=${offer.id}`}
                        className="w-full bg-primary hover:bg-primary-hover text-on-primary font-semibold min-h-[44px] px-4 rounded-xl active:scale-[0.98] transition-all flex items-center justify-center text-sm"
                      >
                        Review Offer
                      </Link>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-2">
            <span className="material-symbols-outlined text-primary-ink">trending_up</span>
            <h3 className="text-headline-sm text-ink">Market Insights</h3>
            <p className="text-body-md text-ink-muted">
              Median locum rates in Lavington and Kilimani increased by 12% this quarter.
            </p>
          </div>
          <div className="bg-surface-card p-5 rounded-2xl border border-outline-variant space-y-2">
            <span className="material-symbols-outlined text-primary-ink">tips_and_updates</span>
            <h3 className="text-headline-sm text-ink">Career Catalyst</h3>
            <p className="text-body-md text-ink-muted">
              Clinics utilizing Rotary Endo and OPG scanners are matching faster with higher daily rates.
            </p>
          </div>
          <div className="bg-inverse-surface text-inverse-on-surface p-5 rounded-2xl border border-outline-variant flex flex-col justify-between space-y-3">
            <div>
              <h3 className="text-headline-sm text-white">KMPDC Priority Verification</h3>
              <p className="text-body-md text-white/75 mt-1">
                Verified practitioners with uploaded retention certificates rank first in clinic searches.
              </p>
            </div>
            <Link
              to="/onboarding"
              className="text-primary-ink font-semibold inline-flex items-center gap-1 text-xs hover:underline min-h-[44px]"
            >
              <span>Verify Credentials</span>
              <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
            </Link>
          </div>
        </section>
      </main>

      <nav className="fixed bottom-0 left-0 w-full z-50 h-16 pb-safe flex justify-around items-center px-4 bg-surface/90 backdrop-blur-md md:hidden border-t border-outline-variant">
        <Link to="/dashboard" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-primary-ink">
          <span className="material-symbols-outlined text-[22px]" style={{ fontVariationSettings: "'FILL' 1" }}>
            dashboard
          </span>
          <span className="text-[11px] font-semibold mt-0.5">Dashboard</span>
        </Link>
        <Link to="/profile/dentist" className="flex flex-col items-center justify-center min-h-[44px] min-w-[64px] text-ink-muted hover:text-ink">
          <span className="material-symbols-outlined text-[22px]">account_circle</span>
          <span className="text-[11px] font-medium mt-0.5">Profile</span>
        </Link>
      </nav>
    </div>
  );
}
