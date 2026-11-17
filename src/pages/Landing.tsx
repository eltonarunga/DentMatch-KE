import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';

export default function Landing() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  return (
    <div className="bg-surface text-ink font-body-md overflow-x-hidden min-h-screen flex flex-col">
      <AppHeader
        homeTo="/"
        rightSlot={
          <>
            <nav className="hidden md:flex items-center gap-5">
              <a
                href="#how-it-works"
                className="text-label-md text-ink-muted hover:text-ink transition-colors whitespace-nowrap shrink-0 px-2 py-2"
              >
                How it Works
              </a>
              <Link
                to="/login?role=dentist"
                className="text-label-md text-primary-ink hover:underline whitespace-nowrap shrink-0 px-2 py-2"
              >
                Dentist Login
              </Link>
              <Link
                to="/login?role=clinic"
                className="bg-primary hover:bg-primary-hover text-on-primary text-label-md px-4 min-h-[40px] inline-flex items-center rounded-xl transition-colors whitespace-nowrap shrink-0"
              >
                Clinic Login
              </Link>
            </nav>
            <button
              type="button"
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              className="md:hidden min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl border border-outline-variant bg-surface-card text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors"
            >
              <span className="material-symbols-outlined text-[20px]">
                {isMobileMenuOpen ? 'close' : 'menu'}
              </span>
            </button>
          </>
        }
      />

      {isMobileMenuOpen && (
        <div className="md:hidden fixed top-14 left-0 w-full bg-surface border-b border-outline-variant z-40 px-4 py-4 flex flex-col gap-1">
          <a
            href="#how-it-works"
            onClick={() => setIsMobileMenuOpen(false)}
            className="text-body-md font-semibold text-ink hover:text-primary-ink min-h-[44px] flex items-center border-b border-outline-variant"
          >
            How it Works
          </a>
          <Link
            to="/login?role=dentist"
            onClick={() => setIsMobileMenuOpen(false)}
            className="text-body-md font-semibold text-ink hover:text-primary-ink min-h-[44px] flex items-center border-b border-outline-variant"
          >
            Dentist Login
          </Link>
          <Link
            to="/login?role=clinic"
            onClick={() => setIsMobileMenuOpen(false)}
            className="text-body-md font-semibold text-primary-ink min-h-[44px] flex items-center"
          >
            Clinic Login
          </Link>
        </div>
      )}

      <main className="flex-1">
        {/* Hero */}
        <section className="hero-surface border-b border-outline-variant">
          <div className="max-w-7xl mx-auto px-4 md:px-8 pt-12 pb-16 md:py-24 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-7">
              <p className="text-label-md uppercase tracking-wider text-primary-ink mb-4 flex items-center gap-2">
                <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                  verified
                </span>
                <span>KMPDC Verified · Nairobi · Mombasa · Kisumu</span>
              </p>
              <h1 className="text-display-lg-mobile md:text-display-lg text-ink mb-6 text-balance">
                Reverse-Recruitment for Kenya’s Verified Dental Talent.
              </h1>
              <p className="text-body-lg text-ink-muted mb-9 max-w-xl leading-relaxed text-pretty">
                <strong className="text-ink font-semibold">Stop chasing unverified job boards.</strong> Publish your KMPDC credentials, daily KES locum rates, and equipment proficiencies—let top Kenyan clinics send binding offers directly to you.
              </p>
              <div className="flex flex-col sm:flex-row gap-3">
                <Link
                  to="/login?role=dentist"
                  className="bg-primary hover:bg-primary-hover text-on-primary font-semibold text-base px-7 min-h-[48px] rounded-xl transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]">person</span>
                  <span>I’m a Dentist</span>
                </Link>
                <Link
                  to="/login?role=clinic"
                  className="bg-surface-card hover:bg-surface-muted text-ink font-semibold text-base px-7 min-h-[48px] rounded-xl border border-outline transition-colors active:scale-[0.98] inline-flex items-center justify-center gap-2"
                >
                  <span className="material-symbols-outlined text-[20px]">apartment</span>
                  <span>I’m a Clinic</span>
                </Link>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="bg-surface-card border border-outline-variant rounded-2xl p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-outline-variant pb-4">
                  <div>
                    <p className="text-label-md uppercase tracking-wider text-ink-muted">Live Benchmark</p>
                    <p className="font-headline-sm text-ink mt-0.5">Nairobi Locum Clearing Rate</p>
                  </div>
                  <span className="font-mono tabular-nums text-xs font-semibold px-2.5 py-1 rounded-md bg-primary-container text-on-primary-container">
                    KMPDC CAP 253
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-xl bg-surface-subtle border border-outline-variant">
                    <p className="text-xs text-ink-muted mb-1">Daily Locum</p>
                    <p className="font-mono tabular-nums text-lg font-bold text-primary-ink">KES 15,000</p>
                  </div>
                  <div className="p-3.5 rounded-xl bg-surface-subtle border border-outline-variant">
                    <p className="text-xs text-ink-muted mb-1">Median Match</p>
                    <p className="font-mono tabular-nums text-lg font-bold text-ink">48 Hours</p>
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs text-ink-muted pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-secondary">account_balance_wallet</span>
                    Lipa Na M-Pesa Escrow
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px] text-primary-ink">chat</span>
                    WhatsApp Handshake
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Credibility Strip */}
        <section className="bg-surface-subtle border-b border-outline-variant py-6">
          <div className="max-w-7xl mx-auto px-4 md:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
            <span className="uppercase tracking-widest font-semibold text-ink-subtle">
              Built for Kenyan Clinical Governance
            </span>
            <div className="flex flex-wrap justify-center items-center gap-6 font-mono font-semibold text-ink">
              <span>KMPDC REGISTRY</span>
              <span className="text-ink-subtle">·</span>
              <span>KDA BENCHMARKS</span>
              <span className="text-ink-subtle">·</span>
              <span>SAFARICOM DARAJA ESCROW</span>
              <span className="text-ink-subtle">·</span>
              <span>DPA 2019 COMPLIANT</span>
            </div>
          </div>
        </section>

        {/* Mechanism / Asymmetric Grid */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-4 md:px-8 py-16 md:py-20">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            <div className="bg-surface-card p-6 rounded-2xl border border-outline-variant">
              <div className="w-10 h-10 bg-primary-container text-on-primary-container rounded-xl flex items-center justify-center mb-5">
                <span className="material-symbols-outlined text-[20px]">apartment</span>
              </div>
              <p className="font-mono tabular-nums text-3xl font-bold text-ink mb-1">100+</p>
              <p className="text-body-md text-ink-muted">
                Licensed dental clinics hiring directly through verified profiles.
              </p>
            </div>

            <div className="bg-surface-card p-6 rounded-2xl border border-outline-variant">
              <div className="w-10 h-10 bg-surface-muted text-ink rounded-xl flex items-center justify-center mb-5 border border-outline-variant">
                <span className="material-symbols-outlined text-[20px]">groups</span>
              </div>
              <p className="font-mono tabular-nums text-3xl font-bold text-ink mb-1">500+</p>
              <p className="text-body-md text-ink-muted">
                Dental surgeons and specialists with active KMPDC retention credentials.
              </p>
            </div>

            <div className="md:col-span-2 bg-primary text-on-primary p-7 rounded-2xl flex flex-col justify-between gap-6">
              <div>
                <p className="text-label-md uppercase tracking-wider text-white/80 mb-2">
                  Direct Contract Workflow
                </p>
                <h2 className="text-headline-md text-white mb-2">
                  Equipment-Matched Offers in Under 48 Hours
                </h2>
                <p className="text-body-md text-white/85 max-w-lg">
                  Clinics filter by specialty, county, and operatory hardware (CBCT, iTero, Rotary Endo) before locking locum fees in M-Pesa escrow.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono text-white/90 border-t border-white/20 pt-4">
                <span>01. KMPDC CHECK</span>
                <span>→</span>
                <span>02. M-PESA ESCROW</span>
                <span>→</span>
                <span>03. WHATSAPP HANDSHAKE</span>
              </div>
            </div>
          </div>
        </section>

        {/* Dual Value Proposition */}
        <section id="for-dentists" className="border-t border-outline-variant bg-surface-subtle py-16 md:py-20">
          <div className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-2 gap-12">
            <div className="space-y-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-primary-ink mb-1">01 · Practitioners</p>
                <h2 className="text-headline-lg text-ink">For Dental Practitioners</h2>
              </div>
              <div className="space-y-4">
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-secondary shrink-0 mt-0.5">check_circle</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">KMPDC-Vetted Clinics Only</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Every clinic registers a facility code before dispatching locum or permanent offers.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-primary-ink shrink-0 mt-0.5">payments</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Upfront KES Rate Transparency</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Receive binding daily or monthly compensation terms in KES before sharing your phone number.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-primary-ink shrink-0 mt-0.5">biotech</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Equipment & Specialty Led</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Highlight proficiency in Orthodontics, Maxillofacial Surgery, Implants, and Pediatric care.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div id="for-clinics" className="space-y-6">
              <div>
                <p className="font-mono text-xs uppercase tracking-wider text-primary-ink mb-1">02 · Dental Clinics</p>
                <h2 className="text-headline-lg text-ink">For Dental Clinics</h2>
              </div>
              <div className="space-y-4">
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-primary-ink shrink-0 mt-0.5">person_search</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">Pre-Screened Clinical Pool</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Skip unverified CVs. Filter practitioners by active KMPDC number, county, and instrumentation.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-primary-ink shrink-0 mt-0.5">speed</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">70% Faster Locum Coverage</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Lock chairside cover within hours using instant STK Push escrow guarantees.
                    </p>
                  </div>
                </div>
                <div className="flex gap-4 p-4 rounded-xl bg-surface-card border border-outline-variant">
                  <span className="material-symbols-outlined text-secondary shrink-0 mt-0.5">shield</span>
                  <div>
                    <h3 className="text-base font-bold text-ink">DPA 2019 Privacy Handshake</h3>
                    <p className="text-body-md text-ink-muted mt-0.5">
                      Direct WhatsApp coordination unlocks automatically the moment a clinician accepts your terms.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sample Practitioner Card */}
        <section id="success-stories" className="max-w-7xl mx-auto px-4 md:px-8 py-16 md:py-20">
          <div className="max-w-2xl mx-auto text-center mb-10">
            <h2 className="text-headline-lg text-ink mb-3">Sample Practitioner Profile</h2>
            <p className="text-body-lg text-ink-muted">
              Credential-first profiles built for clinical directors to evaluate fit in seconds.
            </p>
          </div>

          <div className="max-w-md mx-auto bg-surface-card rounded-2xl border border-outline-variant p-6 md:p-7 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="text-headline-md text-ink">Dr. Amara Kamau</h3>
                <p className="text-xs font-mono uppercase tracking-wider text-primary-ink mt-1">
                  Orthodontics Specialist
                </p>
                <p className="text-xs text-ink-muted mt-2 flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-warning" style={{ fontVariationSettings: "'FILL' 1" }}>
                    star
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-ink">4.9</span>
                  <span>·</span>
                  <span>12 Clinic Recommendations</span>
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-md bg-secondary-container text-on-secondary-container border border-secondary-border text-[11px] font-mono font-semibold uppercase">
                Available
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-surface-subtle border border-outline-variant p-3.5 rounded-xl">
                <p className="text-[11px] text-ink-muted uppercase tracking-wider mb-1">Experience</p>
                <p className="font-mono tabular-nums font-bold text-ink">8 Years</p>
              </div>
              <div className="bg-surface-subtle border border-outline-variant p-3.5 rounded-xl">
                <p className="text-[11px] text-ink-muted uppercase tracking-wider mb-1">KMPDC License</p>
                <p className="font-mono font-bold text-secondary flex items-center gap-1">
                  <span className="material-symbols-outlined text-[16px]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    verified
                  </span>
                  <span>Active</span>
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] text-ink-muted uppercase tracking-wider mb-2.5">Core Competencies</p>
              <div className="flex flex-wrap gap-2">
                <span className="bg-surface-muted text-ink border border-outline-variant px-3 py-1 rounded-md text-xs font-medium">
                  Invisalign® Certified
                </span>
                <span className="bg-surface-muted text-ink border border-outline-variant px-3 py-1 rounded-md text-xs font-medium">
                  Oral Surgery
                </span>
                <span className="bg-surface-muted text-ink border border-outline-variant px-3 py-1 rounded-md text-xs font-medium">
                  Implantology
                </span>
              </div>
            </div>

            <Link
              to="/login?role=clinic"
              className="w-full bg-primary hover:bg-primary-hover text-on-primary font-semibold min-h-[48px] rounded-xl active:scale-[0.98] transition-all flex items-center justify-center gap-2"
            >
              <span className="material-symbols-outlined text-[20px]">send</span>
              <span>Send Binding Offer</span>
            </Link>
          </div>
        </section>

        {/* Final Conversion CTA */}
        <section className="bg-inverse-surface text-inverse-on-surface border-t border-outline-variant py-16 md:py-20 px-4">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-display-lg-mobile md:text-headline-lg text-white mb-4 text-balance">
              Ready to match verified clinical talent?
            </h2>
            <p className="text-body-lg text-white/75 mb-8 max-w-xl mx-auto text-pretty">
              Join KMPDC-verified dentists and leading dental practices across Kenya on a single transparent marketplace.
            </p>
            <div className="flex flex-col sm:flex-row justify-center gap-3">
              <Link
                to="/login?role=dentist"
                className="bg-primary hover:bg-primary-hover text-white font-semibold px-8 min-h-[48px] rounded-xl transition-colors inline-flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">person</span>
                <span>Create Dentist Profile</span>
              </Link>
              <Link
                to="/login?role=clinic"
                className="bg-transparent border border-white/30 hover:bg-white/10 text-white font-semibold px-8 min-h-[48px] rounded-xl transition-colors inline-flex items-center justify-center gap-2"
              >
                <span className="material-symbols-outlined text-[20px]">apartment</span>
                <span>Register Clinic</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
