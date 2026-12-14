import React from 'react';
import { Link } from 'react-router-dom';

export interface BottomNavItem {
  to: string;
  icon: string;
  label: string;
  active: boolean;
}

export default function MobileBottomNav({ items }: { items: BottomNavItem[] }) {
  return (
    <nav className="fixed bottom-0 left-0 w-full z-50 h-16 pb-safe flex justify-around items-center px-4 bg-surface/90 backdrop-blur-md md:hidden border-t border-outline-variant">
      {items.map((item) => (
        <Link
          key={item.to}
          to={item.to}
          className={`flex flex-col items-center justify-center min-h-[44px] min-w-[64px] transition-colors ${
            item.active ? 'text-primary-ink' : 'text-ink-muted hover:text-ink'
          }`}
        >
          <span
            className="material-symbols-outlined text-[22px]"
            style={item.active ? { fontVariationSettings: "'FILL' 1" } : undefined}
          >
            {item.icon}
          </span>
          <span className={`text-[11px] mt-0.5 ${item.active ? 'font-semibold' : 'font-medium'}`}>
            {item.label}
          </span>
        </Link>
      ))}
    </nav>
  );
}
