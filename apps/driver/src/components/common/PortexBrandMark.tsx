import React from 'react';

interface PortexBrandMarkProps {
  titleClassName?: string;
}

export function PortexBrandMark({
  titleClassName = 'text-primary-container',
}: PortexBrandMarkProps) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="w-10 h-10 rounded-xl bg-gradient-to-br from-primary-container to-secondary-container flex items-center justify-center shadow-sm shrink-0"
        aria-hidden="true"
      >
        <span className="text-on-primary text-[22px] font-bold leading-none">P</span>
      </div>
      <div className="flex flex-col">
        <span className={`text-[22px] font-bold leading-tight tracking-[-0.01em] ${titleClassName}`}>
          Portex
        </span>
        <span className="text-[11px] font-medium text-on-surface-variant leading-[14px]">
          Driver Portal
        </span>
      </div>
    </div>
  );
}
