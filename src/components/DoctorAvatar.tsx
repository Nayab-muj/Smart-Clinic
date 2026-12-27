import React, { useEffect, useState } from 'react';
import { Doctor } from '../types/clinic';
import { getDoctorPortrait } from '../data/seedData';
import { StethoscopeIcon } from './MedicalIcons';

interface DoctorAvatarProps {
  doctor: Doctor;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZES = {
  sm: 'h-10 w-10 rounded-lg',
  md: 'h-14 w-14 rounded-xl',
  lg: 'h-20 w-20 rounded-xl',
  xl: 'h-32 w-32 rounded-2xl',
};

const ICON_SIZES = {
  sm: 'h-5 w-5',
  md: 'h-6 w-6',
  lg: 'h-8 w-8',
  xl: 'h-12 w-12',
};

export function getDoctorInitials(name: string): string {
  const cleaned = name.replace(/^\s*(dr\.?|prof\.?)\s+/i, '').trim();
  if (!cleaned) return '';
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

const INITIAL_TEXT_SIZES = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-lg',
  xl: 'text-3xl',
};

export const DoctorAvatar: React.FC<DoctorAvatarProps> = ({
  doctor,
  size = 'md',
  className = '',
}) => {
  const portrait = getDoctorPortrait(doctor);
  const [failedUrls, setFailedUrls] = useState<string[]>([]);

  useEffect(() => {
    setFailedUrls([]);
  }, [portrait?.url, portrait?.fallbackUrl]);

  const activeUrl =
    portrait?.url && !failedUrls.includes(portrait.url)
      ? portrait.url
      : portrait?.fallbackUrl && !failedUrls.includes(portrait.fallbackUrl)
        ? portrait.fallbackUrl
        : null;

  const initials = getDoctorInitials(doctor.name);

  if (portrait && activeUrl) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden border border-[#DCE5EE] bg-brand-bg ring-2 ring-white shadow-[0_2px_8px_rgba(16,43,70,0.08)] ${SIZES[size]} ${className}`}
        title={
          portrait.isStock
            ? `Illustrative demo portrait (does not depict ${doctor.name})`
            : doctor.name
        }
      >
        <img
          src={activeUrl}
          alt={
            portrait.isStock
              ? `Illustrative demo portrait shown on ${doctor.name}'s profile`
              : `${doctor.name} portrait`
          }
          referrerPolicy="no-referrer"
          onError={() =>
            setFailedUrls((prev) => (prev.includes(activeUrl) ? prev : [...prev, activeUrl]))
          }
          className="h-full w-full object-cover object-top transition duration-300 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-brand-accent/30 bg-gradient-to-br from-brand-primary via-brand-secondary to-brand-primary font-display font-bold tracking-wide text-white ring-2 ring-white shadow-[0_4px_12px_rgba(16,43,70,0.14)] ${SIZES[size]} ${className}`}
      aria-label={`${doctor.name} professional avatar`}
      title={`${doctor.name} — ${doctor.specialty}`}
    >
      {/* Subtle clinical watermark cross */}
      <svg
        viewBox="0 0 64 64"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.09]"
      >
        <path d="M26 10h12v16h16v12H38v16H26V38H10V26h16V10Z" fill="currentColor" />
      </svg>

      {initials ? (
        <span className={`relative z-10 ${INITIAL_TEXT_SIZES[size]}`}>{initials}</span>
      ) : (
        <StethoscopeIcon className={`relative z-10 ${ICON_SIZES[size]}`} />
      )}
      {size !== 'sm' && (
        <span
          className="absolute right-1 bottom-1 z-10 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-brand-accent text-white shadow-sm"
          aria-hidden="true"
        >
          <StethoscopeIcon className="h-2.5 w-2.5" />
        </span>
      )}
    </div>
  );
};
