import React from 'react';

interface GreetingBannerProps {
  driverName: string;
  isOnline: boolean;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export function GreetingBanner({ driverName, isOnline }: GreetingBannerProps) {
  const firstName = (driverName || 'Driver').trim().split(' ')[0];

  return (
    <section aria-label="Greeting" className="space-y-1">
      <h1 className="text-[24px] leading-[30px] tracking-[-0.015em] font-bold text-on-surface">
        {getTimeGreeting()}, {firstName} <span aria-hidden="true">👋</span>
      </h1>
      <p className="text-[14px] leading-[20px] text-on-surface-variant">
        {isOnline
          ? 'Ready to take new trips?'
          : 'Go online whenever you are ready to drive.'}
      </p>
    </section>
  );
}
