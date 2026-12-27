import React, { useEffect } from 'react';
import heroHospitalOne from '../assets/images/hero_hospital_one_1798135558460.jpg';
import heroHospitalTwo from '../assets/images/hero_hospital_two_1798135560443.jpg';
import heroHospitalThree from '../assets/images/hero_hospital_three_1798135561331.jpg';
import heroClinicFour from '../assets/images/hero_clinic_four_1798135562919.jpg';
import heroHospitalFive from '../assets/images/hero_hospital_five_1798135561730.jpg';

export interface HeroFacilitySlide {
  id: string;
  src: string;
  alt: string;
}

export const HERO_FACILITY_SLIDES: HeroFacilitySlide[] = [
  {
    id: 'multispeciality-exterior',
    src: heroHospitalOne,
    alt: 'Modern multispeciality hospital exterior with white facade and teal glass canopy',
  },
  {
    id: 'premium-hospital',
    src: heroHospitalTwo,
    alt: 'Contemporary curved glass and limestone private hospital with reflecting pool',
  },
  {
    id: 'urban-campus',
    src: heroHospitalThree,
    alt: 'Large urban hospital campus with interconnected glass towers and skybridges',
  },
  {
    id: 'neighbourhood-clinic',
    src: heroClinicFour,
    alt: 'Modern two-story neighbourhood medical clinic exterior with wood cladding and garden',
  },
  {
    id: 'sculptural-hospital',
    src: heroHospitalFive,
    alt: 'Architecturally distinct twilight hospital with vertical louvers and rooftop gardens',
  },
];

interface HeroBackgroundLayerProps {
  activeIndex: number;
  prevIndex: number;
  direction: 1 | -1;
  reducedMotion: boolean;
  isTabActive?: boolean;
}

export const HeroBackgroundLayer: React.FC<HeroBackgroundLayerProps> = ({
  activeIndex,
  prevIndex,
  direction,
  reducedMotion,
  isTabActive = true,
}) => {
  // Preload all hero facility exteriors for seamless transitions
  useEffect(() => {
    HERO_FACILITY_SLIDES.forEach((slide) => {
      const img = new Image();
      img.src = slide.src;
    });
  }, []);

  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
      style={{
        perspective: reducedMotion ? 'none' : '1400px',
      }}
    >
      {/* Subtle 3D Crossfade & Cinematic Zoom Hospital Photography Stage */}
      <div
        className="absolute inset-0"
        style={{
          transformStyle: reducedMotion ? 'flat' : 'preserve-3d',
        }}
      >
        {HERO_FACILITY_SLIDES.map((slide, idx) => {
          const isActive = idx === activeIndex;
          const isPrevious = idx === prevIndex && prevIndex !== activeIndex;
          const shouldZoom = !reducedMotion && (isActive || isPrevious);

          let transform = 'translate3d(0, 0, 0) scale(1) rotateY(0deg)';
          let opacity = 0;
          let zIndex = 1;

          if (isActive) {
            transform = reducedMotion
              ? 'translate3d(0, 0, 0) scale(1)'
              : 'translate3d(0, 0, 0) scale(1) rotateY(0deg)';
            opacity = 1;
            zIndex = 3;
          } else if (isPrevious) {
            transform = reducedMotion
              ? 'translate3d(0, 0, 0) scale(1)'
              : `translate3d(${-direction * 2.5}%, 0, -70px) scale(1.04) rotateY(${direction * 2}deg)`;
            opacity = 0;
            zIndex = 2;
          } else {
            transform = reducedMotion
              ? 'translate3d(0, 0, 0) scale(1)'
              : `translate3d(${direction * 2.5}%, 0, -70px) scale(1.04) rotateY(${-direction * 2}deg)`;
            opacity = 0;
            zIndex = 1;
          }

          return (
            <div
              key={slide.id}
              className="absolute inset-0"
              style={{
                transform,
                opacity,
                zIndex,
                transition: reducedMotion
                  ? 'opacity 320ms ease'
                  : 'transform 1600ms cubic-bezier(0.22, 1, 0.36, 1), opacity 1400ms cubic-bezier(0.22, 1, 0.36, 1)',
                backfaceVisibility: 'hidden',
                willChange: reducedMotion ? 'opacity' : 'transform, opacity',
              }}
            >
              <img
                src={slide.src}
                alt=""
                referrerPolicy="no-referrer"
                loading={idx === 0 ? 'eager' : 'lazy'}
                draggable={false}
                className={`h-full w-full object-cover object-[68%_center] ${
                  shouldZoom ? 'sc-hero-zoom' : ''
                }`}
                style={
                  shouldZoom
                    ? {
                        animationPlayState: isTabActive ? 'running' : 'paused',
                      }
                    : undefined
                }
              />
            </div>
          );
        })}
      </div>

      {/* Ocean-Blue Multi-Stop Blending Overlay (preserves existing Smart Clinic theme palette) */}
      <div
        className="absolute inset-0 z-10"
        style={{
          background: [
            'linear-gradient(100deg, color-mix(in srgb, var(--navy) 94%, transparent) 0%, color-mix(in srgb, var(--navy) 86%, transparent) 38%, color-mix(in srgb, var(--navy2) 56%, transparent) 72%, color-mix(in srgb, var(--navy) 46%, transparent) 100%)',
            'linear-gradient(180deg, color-mix(in srgb, var(--navy) 52%, transparent) 0%, transparent 32%, color-mix(in srgb, var(--navy) 58%, transparent) 76%, color-mix(in srgb, var(--navy) 90%, transparent) 100%)',
            'radial-gradient(circle at 82% 20%, color-mix(in srgb, var(--teal) 24%, transparent) 0%, transparent 48%)',
          ].join(', '),
        }}
      />
    </div>
  );
};

