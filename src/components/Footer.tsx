import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-surface-subtle text-ink border-t border-outline-variant py-12 mt-auto">
      <div className="max-w-7xl mx-auto px-4 md:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <div className="col-span-1 md:col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2.5 mb-4">
            <span className="w-7 h-7 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[16px]">medical_services</span>
            </span>
            <span className="font-headline-sm text-headline-sm text-ink">DentMatch KE</span>
          </div>
          <p className="text-body-md text-ink-muted leading-relaxed max-w-xs">
            Direct reverse-recruitment infrastructure for KMPDC-verified dental professionals and clinics across Kenya.
          </p>
        </div>

        <div>
          <h5 className="text-label-md uppercase tracking-wider text-ink mb-4">Platform</h5>
          <ul className="text-body-md space-y-2.5 text-ink-muted">
            <li>
              <Link to="/#how-it-works" className="hover:text-primary-ink transition-colors">
                How it Works
              </Link>
            </li>
            <li>
              <Link to="/#for-dentists" className="hover:text-primary-ink transition-colors">
                For Dentists
              </Link>
            </li>
            <li>
              <Link to="/#for-clinics" className="hover:text-primary-ink transition-colors">
                For Clinics
              </Link>
            </li>
            <li>
              <Link to="/#success-stories" className="hover:text-primary-ink transition-colors">
                Sample Profile
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h5 className="text-label-md uppercase tracking-wider text-ink mb-4">Compliance</h5>
          <ul className="text-body-md space-y-2.5 text-ink-muted">
            <li>
              <Link to="/login?role=dentist" className="hover:text-primary-ink transition-colors">
                KMPDC Verification
              </Link>
            </li>
            <li>
              <Link to="/privacy-policy" className="hover:text-primary-ink transition-colors">
                Data Privacy (DPA 2019)
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-primary-ink transition-colors">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h5 className="text-label-md uppercase tracking-wider text-ink mb-4">Portals</h5>
          <ul className="text-body-md space-y-2.5 text-ink-muted">
            <li>
              <Link to="/login?role=dentist" className="hover:text-primary-ink transition-colors">
                Dentist Sign In
              </Link>
            </li>
            <li>
              <Link to="/login?role=clinic" className="hover:text-primary-ink transition-colors">
                Clinic Sign In
              </Link>
            </li>
            <li>
              <span className="text-ink-subtle font-mono text-xs">Nairobi · Mombasa · Kisumu</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 md:px-8 mt-10 pt-6 border-t border-outline-variant flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-ink-muted">
        <p>© 2026 DentMatch KE. All Rights Reserved.</p>
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary-ink">verified_user</span>
            KMPDC CAP 253 Aligned
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="material-symbols-outlined text-[16px] text-primary-ink">lock</span>
            M-Pesa Escrow
          </span>
        </div>
      </div>
    </footer>
  );
}
