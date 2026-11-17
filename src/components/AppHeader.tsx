import React from 'react';
import { Link } from 'react-router-dom';
import ThemeToggle from './ThemeToggle';

interface AppHeaderProps {
  homeTo?: string;
  backTo?: string;
  backLabel?: string;
  title?: string;
  rightSlot?: React.ReactNode;
  sticky?: boolean;
  maxWidthClass?: string;
}

export default function AppHeader({
  homeTo = '/',
  backTo,
  backLabel = 'Back',
  title,
  rightSlot,
  sticky = true,
  maxWidthClass = 'max-w-7xl',
}: AppHeaderProps) {
  return (
    <header
      className={`${
        sticky ? 'sticky top-0' : ''
      } z-50 w-full bg-surface/90 backdrop-blur-md border-b border-outline-variant`}
    >
      <div
        className={`${maxWidthClass} mx-auto h-14 md:h-16 px-4 md:px-8 flex items-center justify-between gap-3`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {backTo && (
            <Link
              to={backTo}
              aria-label={backLabel}
              className="min-h-[44px] min-w-[44px] -ml-2 inline-flex items-center justify-center rounded-xl text-ink-muted hover:text-ink hover:bg-surface-muted transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-[20px]">arrow_back</span>
            </Link>
          )}
          <Link to={homeTo} className="flex items-center gap-2.5 min-w-0">
            <span className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[18px]">medical_services</span>
            </span>
            <span className="font-headline-sm text-headline-sm text-ink truncate">
              {title || 'DentMatch KE'}
            </span>
          </Link>
        </div>

        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          {rightSlot}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
