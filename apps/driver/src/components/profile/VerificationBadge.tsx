import React from 'react';
import { AlertCircle, CheckCircle2, Clock } from 'lucide-react';

interface VerificationBadgeProps {
  status?: string;
}

export function VerificationBadge({ status }: VerificationBadgeProps) {
  if (!status || status === 'APPROVED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-tertiary-fixed/45 text-tertiary text-[11px] leading-[14px] font-medium shrink-0">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Verified
      </span>
    );
  }

  if (status === 'REJECTED' || status === 'SUSPENDED') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-error-container text-on-error-container text-[11px] leading-[14px] font-medium shrink-0">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        {status === 'REJECTED' ? 'Declined' : 'Suspended'}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[11px] leading-[14px] font-medium shrink-0">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      Pending
    </span>
  );
}
