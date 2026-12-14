import React from 'react';

interface StatusBannerProps {
  variant: 'error' | 'success';
  message: string;
  className?: string;
}

export default function StatusBanner({ variant, message, className = '' }: StatusBannerProps) {
  if (!message) return null;

  const isError = variant === 'error';

  return (
    <div
      role={isError ? 'alert' : 'status'}
      className={`p-3.5 rounded-xl border text-xs flex items-center gap-2 ${
        isError
          ? 'bg-error-container border-error-border text-on-error-container font-medium'
          : 'bg-secondary-container border-secondary-border text-on-secondary-container font-semibold'
      } ${className}`}
    >
      <span className="material-symbols-outlined text-[18px]">
        {isError ? 'error' : 'check_circle'}
      </span>
      <span>{message}</span>
    </div>
  );
}
