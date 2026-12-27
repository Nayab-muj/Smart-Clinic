import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, CalendarCheck2 } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { ClinicCard } from '../components/ClinicCard';
import { DoctorCard } from '../components/DoctorCard';
import { HomeSearchSection } from '../components/HomeSearchSection';
import {
  HERO_FACILITY_SLIDES,
  HeroBackgroundLayer,
} from '../components/HeroBackgroundSlider';
import { OceanWaves } from '../components/OceanWaves';

const LEGACY_HERO_DESCRIPTION =
  'Find trusted doctors, discover nearby clinics and hospitals, and book appointments online with clear schedules, instant token numbers, and printable visit slips.';

const CONCISE_HERO_DESCRIPTION =
  'Find trusted doctors, explore nearby clinics and book appointments easily.';

export const HomePage: React.FC = () => {
  const { db, getClinic, navigate, openBooking } = useClinic();
  const [heroSlideIndex, setHeroSlideIndex] = useState(0);
  const [prevHeroSlideIndex, setPrevHeroSlideIndex] = useState(0);
  const [heroDirection, setHeroDirection] = useState<1 | -1>(1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isTabActive, setIsTabActive] = useState(
    () => (typeof document === 'undefined' ? true : !document.hidden)
  );
  const totalSlides = HERO_FACILITY_SLIDES.length;

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const handleVisibility = () => setIsTabActive(!document.hidden);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // Auto-advance every 6 seconds unless tab is inactive or reduced motion is enabled
  useEffect(() => {
    if (reducedMotion || !isTabActive) return;
    const timer = window.setInterval(() => {
      setHeroSlideIndex((curr) => {
        setPrevHeroSlideIndex(curr);
        setHeroDirection(1);
        return (curr + 1) % totalSlides;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isTabActive, reducedMotion, totalSlides]);

  const activeClinics = useMemo(
    () => db.clinics.filter((c) => c.active !== false),
    [db.clinics]
  );

  const activeDoctors = useMemo(
    () =>
      db.doctors.filter(
        (d) => d.active !== false && getClinic(d.clinicId)?.active !== false
      ),
    [db.doctors, getClinic]
  );

  const featuredDoctors = useMemo(() => {
    const map = new Map(activeDoctors.map((d) => [d.id, d]));
    const selected = (db.settings.featuredDoctorIds || [])
      .map((id) => map.get(id))
      .filter((d): d is NonNullable<typeof d> => Boolean(d));
    return (selected.length > 0 ? selected : activeDoctors).slice(0, 3);
  }, [activeDoctors, db.settings.featuredDoctorIds]);

  const featuredClinics = useMemo(() => {
    const map = new Map(activeClinics.map((c) => [c.id, c]));
    const selected = (db.settings.featuredClinicIds || [])
      .map((id) => map.get(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
    return (selected.length > 0 ? selected : activeClinics).slice(0, 2);
  }, [activeClinics, db.settings.featuredClinicIds]);

  const heroHeading = db.settings.heroHeading?.trim() || 'Clinic care, connected.';
  const rawHeroDesc = db.settings.heroDescription?.trim() || '';
  const heroDescription =
    !rawHeroDesc || rawHeroDesc === LEGACY_HERO_DESCRIPTION
      ? CONCISE_HERO_DESCRIPTION
      : rawHeroDesc;

  return (
    <div>
      {/* B. HERO SECTION + C. QUICK SEARCH */}
      <section
        id="home"
        className="theme-hero-gradient relative pb-14 text-white sm:pb-16"
      >
        <HeroBackgroundLayer
          activeIndex={heroSlideIndex}
          prevIndex={prevHeroSlideIndex}
          direction={heroDirection}
          reducedMotion={reducedMotion}
          isTabActive={isTabActive}
        />

        <div className="relative z-10 mx-auto max-w-6xl px-4 pb-10 pt-16 sm:px-6 sm:pb-12 sm:pt-20 lg:px-8 lg:pb-14 lg:pt-24">
          <div className="max-w-2xl">
            <h1
              className="font-display font-extrabold tracking-tight text-white [text-wrap:balance] drop-shadow-[0_2px_12px_rgba(7,24,41,0.35)]"
              style={{ fontSize: 'clamp(2.1rem, 4.4vw, 3.6rem)', lineHeight: 1.08 }}
            >
              {heroHeading}
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#E3EDF6] sm:text-lg">
              {heroDescription}
            </p>

            <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                onClick={() =>
                  navigate('doctors', { specialty: 'All', search: '', clearNearby: true })
                }
                className="sc-btn sc-btn-primary whitespace-nowrap"
              >
                Find a Doctor
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => openBooking()}
                className="sc-btn border border-white/30 bg-white/10 text-white backdrop-blur-xs whitespace-nowrap hover:bg-white/20"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Appointment
              </button>
            </div>
          </div>
        </div>

        {/* C. QUICK SEARCH */}
        <HomeSearchSection />

        {/* Subtle layered wave transition blending hero into light ice-blue canvas */}
        <OceanWaves variant="hero-bottom" className="h-10 sm:h-14" />
      </section>

      {/* D. FEATURED DOCTORS */}
      <section
        id="doctors"
        className="relative scroll-mt-20 pb-16 pt-12 sm:pb-20 sm:pt-14"
      >
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-4 sm:items-end">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl">
              Featured Doctors
            </h2>
            <p className="mt-1.5 text-sm text-[#516678]">
              Consult trusted specialists across registered clinics.
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              navigate('doctors', { specialty: 'All', search: '', clearNearby: true })
            }
            className="sc-btn sc-btn-secondary h-10 shrink-0 px-4 text-sm whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
          >
            View All Doctors
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        {featuredDoctors.length > 0 ? (
          <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 sm:gap-6 lg:grid-cols-3">
            {featuredDoctors.map((doc) => (
              <DoctorCard key={doc.id} doctor={doc} compact />
            ))}
          </div>
        ) : (
          <div className="sc-card flex flex-wrap items-center justify-between gap-4 p-6 text-sm text-[#516678]">
            <span>No active doctors are currently available.</span>
            <button
              type="button"
              onClick={() =>
                navigate('doctors', { specialty: 'All', search: '', clearNearby: true })
              }
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              View All Doctors
            </button>
          </div>
        )}
        </div>
        <OceanWaves variant="section-bottom" className="h-10 sm:h-14" />
      </section>

      {/* E. FEATURED CLINICS */}
      <section
        id="clinics"
        className="sc-section-aqua relative scroll-mt-20 border-t border-[#CFE0EB]/60 pb-16 pt-12 sm:pb-20 sm:pt-14"
      >
        <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl">
                Featured Clinics
              </h2>
              <p className="mt-1 text-sm text-[#516678]">
                Visit verified multispeciality hospitals and neighbourhood clinics.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('clinics', { clearNearby: true })}
              className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
            >
              View All Clinics
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          {featuredClinics.length > 0 ? (
            <div className="grid gap-5 md:grid-cols-2">
              {featuredClinics.map((clinic) => (
                <ClinicCard key={clinic.id} clinic={clinic} compact />
              ))}
            </div>
          ) : (
            <div className="sc-card flex flex-wrap items-center justify-between gap-4 p-6 text-sm text-[#516678]">
              <span>No active clinics are currently available.</span>
              <button
                type="button"
                onClick={() => navigate('clinics', { clearNearby: true })}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                View All Clinics
              </button>
            </div>
          )}
        </div>
        <OceanWaves variant="clinics-bottom" className="h-10 sm:h-14" />
      </section>
    </div>
  );
};
