import type { OfferStatus } from './types';

export function formatOfferRate(amount: number, positionType: 'locum' | 'permanent'): string {
  const formatted = amount.toLocaleString();
  return positionType === 'locum' ? `KES ${formatted} / day` : `KES ${formatted} / month`;
}

export function getOfferStatusBadgeClass(status: OfferStatus): string {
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
}
