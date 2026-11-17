import React from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';

export default function TermsOfService() {
  return (
    <div className="bg-surface text-ink font-body-md min-h-screen flex flex-col">
      <AppHeader
        homeTo="/"
        rightSlot={
          <Link
            to="/"
            className="text-label-md text-ink-muted hover:text-ink transition-colors inline-flex items-center gap-1.5 min-h-[44px] px-2"
          >
            <span className="material-symbols-outlined text-[18px]">arrow_back</span>
            <span className="hidden sm:inline">Back to Home</span>
          </Link>
        }
      />

      <main className="flex-1 max-w-4xl mx-auto w-full px-4 md:px-8 py-12 md:py-16">
        <h1 className="text-headline-lg text-ink mb-2">Terms of Service</h1>
        <p className="text-ink-muted mb-8 text-label-md font-mono">Last Updated: May 2026</p>

        <div className="space-y-8 text-body-md">
          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">1. Agreement to Terms</h2>
            <p className="text-ink-muted leading-relaxed">
              By accessing or using DentMatch KE (the "Service"), you agree to be bound by these Terms of Service. DentMatch KE is a reverse-recruitment platform connecting registered dental professionals with licensed dental clinics in Kenya.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">2. Eligibility & KMPDC Verification</h2>
            <ul className="list-disc pl-5 text-ink-muted space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-ink">Professionals:</strong> You must hold a valid, unencumbered registration with the Kenya Medical Practitioners and Dentists Council (KMPDC).
              </li>
              <li>
                <strong className="text-ink">Clinics:</strong> You must operate a legally registered dental facility in Kenya.
              </li>
              <li>
                We reserve the right to suspend accounts with expired, invalid, or misrepresented credentials.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">3. User Accounts & Phone OTP</h2>
            <p className="text-ink-muted leading-relaxed">
              DentMatch KE uses One-Time Passwords (OTPs) delivered via SMS/WhatsApp to your Kenyan mobile number. You are responsible for safeguarding access to your registered device and maintaining accurate profile information.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">4. Offers & M-Pesa Escrow</h2>
            <ul className="list-disc pl-5 text-ink-muted space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-ink">Matchmaking:</strong> DentMatch KE facilitates direct binding offers and escrow coordination but is not the direct clinical employer.
              </li>
              <li>
                <strong className="text-ink">Escrow Guarantee:</strong> Locum funds placed in Lipa Na M-Pesa escrow remain held until shift completion release or offer decline refund.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">5. Professional Conduct</h2>
            <p className="text-ink-muted leading-relaxed">
              All practitioners and clinic administrators must adhere to KMPDC CAP 253 ethical standards.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">6. Contact Us</h2>
            <p className="text-ink-muted">
              For legal questions, contact <span className="font-mono text-primary-ink">legal@dentmatch.co.ke</span>.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
