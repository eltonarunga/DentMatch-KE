import React from 'react';
import { Link } from 'react-router-dom';
import AppHeader from '../components/AppHeader';
import Footer from '../components/Footer';

export default function PrivacyPolicy() {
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
        <h1 className="text-headline-lg text-ink mb-2">Privacy Policy</h1>
        <p className="text-ink-muted mb-8 text-label-md font-mono">Last Updated: May 2026</p>

        <div className="space-y-8 text-body-md">
          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">1. Introduction</h2>
            <p className="text-ink-muted leading-relaxed">
              Welcome to DentMatch KE ("we," "our," or "us"). We are committed to protecting your personal information and your right to privacy under the Kenya Data Protection Act (2019).
            </p>
            <p className="text-ink-muted leading-relaxed">
              This Privacy Policy applies to all information collected through our website (DentMatch KE) and related services, sales, marketing, or events.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">2. Information We Collect</h2>
            <p className="text-ink-muted leading-relaxed">
              We collect personal information that you voluntarily provide to us when you register on the platform or participate in hiring workflows:
            </p>
            <ul className="list-disc pl-5 text-ink-muted space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-ink">Personal Info Provided by You:</strong> Names, Kenyan mobile phone numbers, email addresses, KMPDC registration numbers, and practice locations.
              </li>
              <li>
                <strong className="text-ink">Credentials:</strong> We utilize One-Time Passwords (OTPs) sent via SMS for authentication and do not store conventional passwords.
              </li>
              <li>
                <strong className="text-ink">Document Uploads:</strong> For verification purposes, we collect practitioner licenses and retention certificates as required by the Kenya Medical Practitioners and Dentists Council (KMPDC).
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">3. How We Use Your Information</h2>
            <ul className="list-disc pl-5 text-ink-muted space-y-1.5 leading-relaxed">
              <li>To facilitate passwordless phone OTP account creation and sign-in.</li>
              <li>To verify your active professional standing with KMPDC.</li>
              <li>To match verified dental professionals with clinics seeking locum or permanent staff.</li>
              <li>To unmask direct practitioner phone numbers strictly after explicit offer acceptance.</li>
              <li>To maintain platform security and prevent fraudulent activity.</li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">4. Sharing & Disclosure</h2>
            <ul className="list-disc pl-5 text-ink-muted space-y-1.5 leading-relaxed">
              <li>
                <strong className="text-ink">Compliance with Laws:</strong> Where legally required under Kenyan law or court order.
              </li>
              <li>
                <strong className="text-ink">With Verified Clinics:</strong> Credential summaries and anonymized contact records are visible to verified hiring clinics; direct phone numbers stay masked until you accept an offer.
              </li>
            </ul>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">5. Data Retention & Security</h2>
            <p className="text-ink-muted leading-relaxed">
              We retain personal records only as long as necessary to fulfill clinical matchmaking, escrow auditing, and statutory compliance requirements, protected by signed session tokens and role-based access controls.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-headline-md text-ink">6. Contact Us</h2>
            <p className="text-ink-muted">
              For privacy inquiries, email <span className="font-mono text-primary-ink">privacy@dentmatch.co.ke</span>.
            </p>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
