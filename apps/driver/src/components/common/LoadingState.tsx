import React from 'react';

export function LoadingState({ message = 'Loading Portex Driver Portal…' }: { message?: string }) {
  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-6">
      <div className="bg-surface-container-lowest rounded-xl p-6 w-full max-w-xs shadow-sm text-center space-y-3">
        <div
          className="w-9 h-9 rounded-full border-[3px] border-primary-container border-t-transparent animate-spin mx-auto"
          aria-hidden="true"
        />
        <p className="text-[14px] font-medium text-on-surface">{message}</p>
      </div>
    </div>
  );
}
