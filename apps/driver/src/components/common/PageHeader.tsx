import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface PageHeaderProps {
  title: string;
  subtitle: string;
  onBackHome: () => void;
}

export function PageHeader({ title, subtitle, onBackHome }: PageHeaderProps) {
  return (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={onBackHome}
        aria-label="Back to home dashboard"
        className="w-10 h-10 rounded-full bg-surface-container-lowest border border-outline-variant/40 shadow-sm flex items-center justify-center text-on-surface hover:bg-surface-container active:scale-95 transition-all"
      >
        <ArrowLeft className="w-4 h-4" />
      </button>
      <div>
        <h1 className="text-[20px] font-bold text-on-surface leading-tight tracking-[-0.01em]">
          {title}
        </h1>
        <p className="text-[12px] text-on-surface-variant">{subtitle}</p>
      </div>
    </div>
  );
}
