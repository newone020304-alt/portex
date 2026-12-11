import React from 'react';

type BadgeTone = 'primary' | 'success' | 'neutral' | 'warning' | 'danger';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-primary-fixed text-primary-container',
  success: 'bg-tertiary-fixed/45 text-tertiary',
  neutral: 'bg-surface-container text-on-surface-variant',
  warning: 'bg-amber-100 text-amber-900',
  danger: 'bg-error-container text-on-error-container',
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  className?: string;
}

export function StatusBadge({
  label,
  tone = 'primary',
  className = '',
}: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold leading-[14px] ${TONE_CLASSES[tone]} ${className}`}
    >
      {label}
    </span>
  );
}
