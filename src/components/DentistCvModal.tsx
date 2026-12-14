import React from 'react';
import { Link } from 'react-router-dom';
import type { Dentist } from '../lib/types';

interface DentistCvModalProps {
  dentist: Dentist | null;
  onClose: () => void;
  showSendOfferAction?: boolean;
}

export default function DentistCvModal({
  dentist,
  onClose,
  showSendOfferAction = false,
}: DentistCvModalProps) {
  if (!dentist) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`CV for ${dentist.name}`}
      className="fixed inset-0 bg-black/70 z-[100] flex items-center justify-center p-4 backdrop-blur-xs"
    >
      <div className="bg-surface-card w-full max-w-2xl rounded-2xl border border-outline-variant overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 border-b border-outline-variant flex justify-between items-center">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary-ink">medical_information</span>
            <h2 className="text-headline-sm text-ink">Practitioner Profile & Credentials</h2>
          </div>
          <button
            type="button"
            aria-label="Close practitioner profile"
            onClick={onClose}
            className="text-ink-muted hover:text-ink hover:bg-surface-muted rounded-xl transition-colors min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <span className="material-symbols-outlined text-xl">close</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-xl bg-primary-container text-on-primary-container flex items-center justify-center shrink-0 font-mono font-bold text-lg">
              {dentist.avatarInitials || 'DR'}
            </div>
            <div>
              <h3 className="text-headline-md text-ink flex items-center gap-2">
                <span>{dentist.name}</span>
                {dentist.isVerified && (
                  <span
                    className="material-symbols-outlined text-secondary text-[20px]"
                    style={{ fontVariationSettings: "'FILL' 1" }}
                  >
                    verified
                  </span>
                )}
              </h3>
              <p className="text-primary-ink font-semibold uppercase tracking-wide text-xs mt-0.5">
                {dentist.specialty}
              </p>
              <p className="text-xs text-ink-muted flex items-center gap-1 mt-1">
                <span className="material-symbols-outlined text-[15px]">location_on</span>
                <span>{dentist.location}</span>
              </p>
              {dentist.phone && (
                <p className="font-mono text-xs text-secondary font-semibold mt-1">
                  Direct Line: {dentist.phone}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
              <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">Experience</p>
              <p className="font-mono tabular-nums text-base font-bold text-ink mt-0.5">{dentist.experience}</p>
            </div>
            <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
              <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">KMPDC License</p>
              <p className="font-mono text-base font-bold text-secondary mt-0.5">{dentist.license}</p>
            </div>
            <div className="bg-surface-subtle p-3.5 rounded-xl border border-outline-variant col-span-2 sm:col-span-1">
              <p className="text-[10px] text-ink-muted uppercase font-semibold tracking-wider">Locum Expectation</p>
              <p className="font-mono tabular-nums text-base font-bold text-primary-ink mt-0.5">
                {dentist.expectedSalary}
              </p>
            </div>
          </div>

          {dentist.bio && (
            <div>
              <h4 className="font-semibold text-sm text-ink mb-1.5">Clinical Statement</h4>
              <p className="text-xs text-ink-muted leading-relaxed bg-surface-subtle p-3.5 rounded-xl border border-outline-variant">
                {dentist.bio}
              </p>
            </div>
          )}

          <div>
            <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
              <span className="material-symbols-outlined text-primary-ink text-[18px]">school</span>
              <span>Academic Qualifications</span>
            </h4>
            <div className="p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
              <p className="font-semibold text-sm text-ink">{dentist.education.degree}</p>
              <p className="text-xs text-ink-muted mt-0.5">
                {dentist.education.school} · Graduated {dentist.education.year}
              </p>
            </div>
          </div>

          {dentist.history.length > 0 && (
            <div>
              <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
                <span className="material-symbols-outlined text-primary-ink text-[18px]">work</span>
                <span>Clinical Practice History</span>
              </h4>
              <div className="space-y-2">
                {dentist.history.map((job, idx) => (
                  <div key={idx} className="p-3.5 bg-surface-subtle rounded-xl border border-outline-variant">
                    <p className="font-semibold text-sm text-ink">{job.role}</p>
                    <p className="text-xs text-ink-muted mt-0.5">
                      {job.clinic} · {job.duration}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="font-semibold text-sm text-ink mb-2 flex items-center gap-2 border-b border-outline-variant pb-2">
              <span className="material-symbols-outlined text-primary-ink text-[18px]">precision_manufacturing</span>
              <span>Equipment & Technical Proficiencies</span>
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {dentist.equipment.map((eq) => (
                <span
                  key={eq}
                  className="bg-surface-subtle text-ink px-2.5 py-1 rounded-md text-xs font-medium border border-outline-variant"
                >
                  {eq}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-outline-variant bg-surface-card flex gap-3 justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`${showSendOfferAction ? 'flex-1' : 'px-6'} min-h-[44px] text-ink font-semibold border border-outline-variant rounded-xl hover:bg-surface-muted transition-colors text-sm`}
          >
            Close
          </button>
          {showSendOfferAction && (
            <Link
              to={`/send-offer?dentistId=${dentist.id}`}
              className="flex-1 min-h-[44px] bg-primary hover:bg-primary-hover text-on-primary font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm"
            >
              <span className="material-symbols-outlined text-[18px]">send</span>
              <span>Send Binding Offer</span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
