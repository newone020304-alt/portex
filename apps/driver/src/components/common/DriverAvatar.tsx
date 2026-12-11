import React from 'react';

interface DriverAvatarProps {
  name?: string;
  photoUrl?: string;
  sizeClass?: string;
  ringClass?: string;
}

export function DriverAvatar({
  name,
  photoUrl,
  sizeClass = 'w-10 h-10',
  ringClass = 'ring-2 ring-primary-fixed',
}: DriverAvatarProps) {
  const initials = (name || 'Driver')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('');

  return (
    <div
      className={`${sizeClass} rounded-full overflow-hidden ${ringClass} bg-gradient-to-br from-primary-container to-secondary-container text-on-primary font-bold text-xs flex items-center justify-center shrink-0`}
    >
      {photoUrl ? (
        <img src={photoUrl} alt={name || 'Driver profile avatar'} className="w-full h-full object-cover" />
      ) : (
        <span>{initials || 'PX'}</span>
      )}
    </div>
  );
}
