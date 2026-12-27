import React from 'react';

interface IconProps {
  className?: string;
}

/** Smart Clinic Brand Mark: rounded medical shield with balanced cross + pulse line */
export const BrandMarkIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.5 5 5.2v6.1c0 4.5 3 8.4 7 10.2 4-1.8 7-5.7 7-10.2V5.2L12 2.5Z" />
    <path d="M12 8v8" />
    <path d="M8 12h8" />
  </svg>
);

export const StethoscopeIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M6 3v4a5 5 0 0 0 10 0V3" />
    <path d="M11 12v3a5 5 0 0 0 10 0v-2" />
    <circle cx="21" cy="11" r="2" />
    <path d="M4.5 3h3" />
    <path d="M14.5 3h3" />
  </svg>
);

export const HeartPulseIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M19.5 12.6c1.5-1.5 2.5-3.3 2.5-5.1A4.5 4.5 0 0 0 17.5 3c-1.8 0-3.4.9-4.5 2.3A5.5 5.5 0 0 0 8.5 3 4.5 4.5 0 0 0 4 7.5c0 1.8 1 3.6 2.5 5.1L12 19.8l7.5-7.2Z" />
    <path d="M7.5 12h2.2l1.3-2.4 2 4.8 1.3-2.4h2.2" />
  </svg>
);

export const HospitalIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="4" y="4" width="16" height="17" rx="2" />
    <path d="M9 21v-4h6v4" />
    <path d="M12 7v5" />
    <path d="M9.5 9.5h5" />
    <path d="M8 14h2" />
    <path d="M14 14h2" />
  </svg>
);

export const MedicalClipboardIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <rect x="8" y="2.5" width="8" height="3.5" rx="1" />
    <path d="M8 4.2H6a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V6.2a2 2 0 0 0-2-2h-2" />
    <path d="M12 10v5" />
    <path d="M9.5 12.5h5" />
    <path d="M9 17.5h6" />
  </svg>
);

export const EyeCareIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M2.5 12S6.5 6 12 6s9.5 6 9.5 6-4 6-9.5 6-9.5-6-9.5-6Z" />
    <circle cx="12" cy="12" r="2.75" />
  </svg>
);

export const ToothIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M7.5 3.5c-2.2 0-3.5 1.8-3.5 4 0 2.6.9 4.7 1.7 7.1.7 2.2 1.2 5.9 2.7 5.9 1.3 0 1.6-2.5 2.4-4.2.3-.7 2.1-.7 2.4 0 .8 1.7 1.1 4.2 2.4 4.2 1.5 0 2-3.7 2.7-5.9.8-2.4 1.7-4.5 1.7-7.1 0-2.2-1.3-4-3.5-4-1.6 0-2.8.8-4.5.8s-2.9-.8-4.5-.8Z" />
  </svg>
);

export const BoneIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M17.5 5.5a2.2 2.2 0 1 1 1 4.2L9.7 18.5a2.2 2.2 0 1 1-4.2-1 2.2 2.2 0 1 1 1-4.2l8.8-8.8a2.2 2.2 0 0 1 2.2 1Z" />
  </svg>
);

export const LungsIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 4v6" />
    <path d="M12 10 8.5 13" />
    <path d="M12 10l3.5 3" />
    <path d="M9.5 8.5C7 8.5 3.5 11.2 3.5 16c0 2.5 1.5 3.5 3.2 3.5 2 0 3.3-1.4 3.3-3.5v-4.2c0-1.9-.2-3.3-.5-3.3Z" />
    <path d="M14.5 8.5c2.5 0 6 2.7 6 7.5 0 2.5-1.5 3.5-3.2 3.5-2 0-3.3-1.4-3.3-3.5v-4.2c0-1.9.2-3.3.5-3.3Z" />
  </svg>
);

export const BrainIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 5a3 3 0 0 0-5.4-1.7A3 3 0 0 0 4 6.5a3.2 3.2 0 0 0-.4 5.9A3.2 3.2 0 0 0 6 18.2 3 3 0 0 0 12 19V5Z" />
    <path d="M12 5a3 3 0 0 1 5.4-1.7A3 3 0 0 1 20 6.5a3.2 3.2 0 0 1 .4 5.9A3.2 3.2 0 0 1 18 18.2 3 3 0 0 1 12 19" />
    <path d="M8.5 9.5c1 .5 1.5 1.2 1.5 2.5" />
    <path d="M15.5 9.5c-1 .5-1.5 1.2-1.5 2.5" />
  </svg>
);

export const ShieldCareIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 2.8 4.8 5.6v5.8c0 4.4 3 8.1 7.2 9.8 4.2-1.7 7.2-5.4 7.2-9.8V5.6L12 2.8Z" />
    <path d="m9 12 2 2 4-4" />
  </svg>
);

export const ChildCareIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="8.5" />
    <path d="M9.5 10.5h.01" />
    <path d="M14.5 10.5h.01" />
    <path d="M9.2 14.2a3.5 3.5 0 0 0 5.6 0" />
    <path d="M12 3.5c0 1.4-1 2.2-2.2 2.2" />
  </svg>
);

export const EarIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M7 10a5.5 5.5 0 1 1 10.6 2c-.7 2-2.2 3.2-2.8 4.9-.4 1.3-1.2 3.6-3.4 3.6-1.9 0-3.2-1.4-3.4-3" />
    <path d="M10.2 10.2a2.5 2.5 0 0 1 4.5 1.1c0 1.4-1.2 2-1.7 3.2" />
  </svg>
);

export const DermatologyIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <path d="M12 3.5c3.5 3.8 5.5 6.8 5.5 9.8a5.5 5.5 0 1 1-11 0c0-3 2-6 5.5-9.8Z" />
    <path d="M9.5 13.8a2.6 2.6 0 0 0 2.6 2.6" />
  </svg>
);

export const WomensHealthIcon: React.FC<IconProps> = ({ className = 'h-5 w-5' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="9" r="5" />
    <path d="M12 14v7" />
    <path d="M9 18h6" />
  </svg>
);

export function getSpecialtyIcon(specialty: string): React.FC<IconProps> {
  switch (specialty.toLowerCase()) {
    case 'cardiology':
      return HeartPulseIcon;
    case 'dermatology':
      return DermatologyIcon;
    case 'gynaecology':
    case "women's health":
      return WomensHealthIcon;
    case 'urology':
      return ShieldCareIcon;
    case 'paediatrics':
      return ChildCareIcon;
    case 'orthopaedics':
      return BoneIcon;
    case 'neurology':
    case 'psychiatry':
      return BrainIcon;
    case 'ophthalmology':
      return EyeCareIcon;
    case 'dental':
    case 'dental care':
      return ToothIcon;
    case 'pulmonology':
      return LungsIcon;
    case 'ent':
      return EarIcon;
    case 'family medicine':
      return HospitalIcon;
    default:
      return StethoscopeIcon;
  }
}
