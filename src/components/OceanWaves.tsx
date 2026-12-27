import React from 'react';

type OceanWaveVariant =
  | 'hero-bottom'
  | 'section-bottom'
  | 'clinics-bottom'
  | 'dashboard-bottom';

interface OceanWavesProps {
  variant: OceanWaveVariant;
  className?: string;
}

/**
 * Decorative, lightweight layered ocean wave dividers using theme tokens.
 * Always pointer-events-none and overflow-hidden so layouts, clicks, and mobile scroll stay clean.
 */
export const OceanWaves: React.FC<OceanWavesProps> = ({ variant, className = '' }) => {
  if (variant === 'hero-bottom') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 select-none overflow-hidden leading-none ${className}`}
      >
        <svg
          viewBox="0 0 1440 120"
          preserveAspectRatio="none"
          className="block h-full w-full"
          focusable="false"
        >
          {/* Distant pale aqua crest */}
          <path
            d="M0,48 C220,96 420,12 720,44 C1020,76 1220,18 1440,54 L1440,120 L0,120 Z"
            fill="var(--aqua, #B5E0E3)"
            fillOpacity="0.28"
          />
          {/* Subtle mid teal veil */}
          <path
            d="M0,68 C260,26 520,104 820,66 C1100,32 1280,82 1440,62 L1440,120 L0,120 Z"
            fill="var(--teal, #0D9B91)"
            fillOpacity="0.14"
          />
          {/* Foreground ice-blue canvas blend */}
          <path
            d="M0,84 C300,114 600,48 920,82 C1160,108 1320,76 1440,86 L1440,120 L0,120 Z"
            fill="var(--ocean-canvas, #EDF5FA)"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'section-bottom') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 select-none overflow-hidden leading-none ${className}`}
      >
        <svg
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="block h-full w-full"
          focusable="false"
        >
          <path
            d="M0,42 C280,92 560,14 860,52 C1140,88 1310,36 1440,48 L1440,110 L0,110 Z"
            fill="var(--aqua, #B5E0E3)"
            fillOpacity="0.24"
          />
          <path
            d="M0,64 C320,24 620,96 960,60 C1180,36 1340,70 1440,62 L1440,110 L0,110 Z"
            fill="var(--teal, #0D9B91)"
            fillOpacity="0.06"
          />
          <path
            d="M0,78 C360,106 720,52 1080,82 C1260,96 1370,74 1440,80 L1440,110 L0,110 Z"
            fill="#E3F1F6"
            fillOpacity="0.88"
          />
        </svg>
      </div>
    );
  }

  if (variant === 'clinics-bottom') {
    return (
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 select-none overflow-hidden leading-none ${className}`}
      >
        <svg
          viewBox="0 0 1440 110"
          preserveAspectRatio="none"
          className="block h-full w-full"
          focusable="false"
        >
          <path
            d="M0,38 C240,88 540,16 840,56 C1120,92 1300,40 1440,50 L1440,110 L0,110 Z"
            fill="var(--aqua, #B5E0E3)"
            fillOpacity="0.34"
          />
          <path
            d="M0,62 C310,22 650,94 980,58 C1200,36 1340,74 1440,66 L1440,110 L0,110 Z"
            fill="var(--teal, #0D9B91)"
            fillOpacity="0.08"
          />
          <path
            d="M0,80 C340,108 690,56 1040,84 C1240,100 1360,80 1440,82 L1440,110 L0,110 Z"
            fill="#EBF4F9"
          />
        </svg>
      </div>
    );
  }

  // dashboard-bottom: ultra-calm subtle layered waves behind dashboard content
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-x-0 bottom-0 z-0 select-none overflow-hidden leading-none ${className}`}
    >
      <svg
        viewBox="0 0 1440 120"
        preserveAspectRatio="none"
        className="block h-full w-full"
        focusable="false"
      >
        <path
          d="M0,48 C280,102 620,16 960,64 C1180,94 1340,48 1440,56 L1440,120 L0,120 Z"
          fill="var(--aqua, #B5E0E3)"
          fillOpacity="0.28"
        />
        <path
          d="M0,74 C360,36 680,104 1040,72 C1240,54 1360,86 1440,78 L1440,120 L0,120 Z"
          fill="var(--teal, #0D9B91)"
          fillOpacity="0.07"
        />
        <path
          d="M0,92 C340,116 700,68 1060,96 C1250,110 1370,92 1440,94 L1440,120 L0,120 Z"
          fill="#FFFFFF"
          fillOpacity="0.45"
        />
      </svg>
    </div>
  );
};
