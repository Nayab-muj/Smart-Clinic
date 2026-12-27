import React, { useMemo } from 'react';
import {
  ChevronDown,
  Hospital,
  LocateFixed,
  MapPin,
  MessageSquareText,
  RotateCcw,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS, SPECIALTIES } from '../data/seedData';
import { DoctorCard } from '../components/DoctorCard';
import { hasAvailableSlotToday } from '../utils/storage';

export const DoctorsPage: React.FC = () => {
  const {
    db,
    getClinic,
    navigate,
    doctorSearch,
    setDoctorSearch,
    doctorSpecialty,
    setDoctorSpecialty,
    doctorClinic,
    setDoctorClinic,
    doctorLocation,
    setDoctorLocation,
    doctorGender,
    setDoctorGender,
    doctorAvailableToday,
    setDoctorAvailableToday,
    nearbyClinicIds,
    nearbyLabel,
    setNearbyFilter,
    openCreditsModal,
    openLocationModal,
  } = useClinic();

  const activeClinics = useMemo(
    () =>
      db.clinics
        .filter((c) => c.active !== false)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [db.clinics]
  );

  const activeDoctors = useMemo(
    () =>
      db.doctors.filter(
        (d) => d.active !== false && getClinic(d.clinicId)?.active !== false
      ),
    [db.doctors, getClinic]
  );

  const specialtyOptions = useMemo(() => {
    const set = new Set<string>(SPECIALTIES);
    activeDoctors.forEach((d) => {
      if (d.specialty?.trim()) set.add(d.specialty.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeDoctors]);

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    BENGALURU_AREAS.forEach((loc) => set.add(`${loc.area}, ${loc.city}`));
    activeClinics.forEach((c) => {
      const label = [c.area, c.city].filter(Boolean).join(', ');
      if (label) set.add(label);
      else if (c.city) set.add(c.city);
    });
    activeDoctors.forEach((d) => {
      if (!getClinic(d.clinicId) && d.city) set.add(d.city);
    });
    if (doctorLocation && doctorLocation !== 'All') {
      set.add(doctorLocation);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClinics, activeDoctors, doctorLocation, getClinic]);

  const filtered = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    const locFilter = doctorLocation.trim().toLowerCase();
    return activeDoctors.filter((d) => {
      const clinic = getClinic(d.clinicId);
      const docLoc = clinic
        ? [clinic.area, clinic.city, clinic.address].filter(Boolean).join(', ')
        : d.city;

      if (nearbyClinicIds && !nearbyClinicIds.includes(d.clinicId)) return false;
      if (doctorSpecialty !== 'All' && d.specialty !== doctorSpecialty) return false;
      if (doctorClinic !== 'All' && d.clinicId !== doctorClinic) return false;
      if (doctorLocation !== 'All' && !docLoc.toLowerCase().includes(locFilter)) return false;
      if (doctorGender !== 'All' && d.gender !== doctorGender) return false;
      if (
        db.settings.availability &&
        doctorAvailableToday &&
        !hasAvailableSlotToday(d, clinic, db.appointments)
      ) {
        return false;
      }
      if (!q) return true;
      return `${d.name} ${d.specialty} ${d.qualification} ${clinic?.name || ''} ${clinic?.area || ''} ${clinic?.address || ''} ${d.city}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    activeDoctors,
    db.appointments,
    db.settings.availability,
    getClinic,
    doctorSearch,
    doctorSpecialty,
    doctorClinic,
    doctorLocation,
    doctorGender,
    doctorAvailableToday,
    nearbyClinicIds,
  ]);

  const activeFilterCount =
    (doctorSearch.trim().length > 0 ? 1 : 0) +
    (doctorSpecialty !== 'All' ? 1 : 0) +
    (doctorClinic !== 'All' ? 1 : 0) +
    (doctorLocation !== 'All' ? 1 : 0) +
    (doctorGender !== 'All' ? 1 : 0) +
    (doctorAvailableToday ? 1 : 0) +
    (nearbyClinicIds !== null || Boolean(nearbyLabel) ? 1 : 0);

  const hasFilters = activeFilterCount > 0;

  const handleClearFilters = () => {
    setDoctorSearch('');
    setDoctorSpecialty('All');
    setDoctorClinic('All');
    setDoctorLocation('All');
    setDoctorGender('All');
    setDoctorAvailableToday(false);
    setNearbyFilter(null, null);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1
            className="font-display text-3xl font-bold tracking-tight text-brand-primary sm:text-4xl"
            style={{ textWrap: 'balance' }}
          >
            Find Doctors
          </h1>
          <p className="mt-1.5 text-sm text-[#516678] tabular-nums" aria-live="polite">
            Showing {filtered.length} of {activeDoctors.length} active specialist
            {activeDoctors.length === 1 ? '' : 's'} across registered clinics
            {hasFilters ? ` · ${activeFilterCount} filter${activeFilterCount === 1 ? '' : 's'} applied` : ''}.
          </p>
          <p className="mt-1 text-xs text-[#6E8294]">
            Stock portraits are illustrative demo images under the Pexels License and do not depict
            the fictional doctors listed below.{' '}
            <button
              type="button"
              onClick={openCreditsModal}
              className="font-semibold theme-teal-text cursor-pointer hover:underline"
            >
              Portrait sources &amp; licensing
            </button>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openLocationModal}
            className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4 text-brand-accent" />
            Search near location
          </button>
          <button
            type="button"
            onClick={() => navigate('ai-assistant')}
            className="sc-btn sc-btn-sm border border-[#0D9B91]/35 bg-[#E7F7F5] text-[#102B46] whitespace-nowrap hover:bg-[#D4F1ED]"
          >
            <MessageSquareText className="h-3.5 w-3.5 text-[#0D9B91]" />
            Smart Clinic AI
          </button>
        </div>
      </div>

      {/* Directory Filters */}
      <div className="sc-card mt-6 space-y-3 p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Search Bar */}
          <div className="relative sm:col-span-2 lg:col-span-5">
            <label htmlFor="find-doctors-search" className="sr-only">
              Search doctors
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <input
              id="find-doctors-search"
              type="text"
              value={doctorSearch}
              onChange={(e) => setDoctorSearch(e.target.value)}
              placeholder="Search doctor name, specialty, qualification, or clinic..."
              className="h-11 w-full rounded-lg border border-[#C6D4E1] bg-white pl-11 pr-4 text-base leading-normal text-[#193247] placeholder:text-[#8596A6] transition-colors hover:border-[#173D5D]/45 focus:border-brand-accent focus:outline-none focus:ring-3 focus:ring-brand-accent/18 md:text-sm"
            />
          </div>

          {/* Specialty Filter */}
          <div className="relative lg:col-span-3">
            <Stethoscope
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <select
              value={doctorSpecialty}
              onChange={(e) => setDoctorSpecialty(e.target.value)}
              className="h-11 w-full appearance-none cursor-pointer truncate rounded-lg border border-[#C6D4E1] bg-white pl-11 pr-10 text-base leading-normal text-[#193247] transition-colors hover:border-[#173D5D]/45 focus:border-brand-accent focus:outline-none focus:ring-3 focus:ring-brand-accent/18 md:text-sm"
              aria-label="Filter by specialty"
            >
              <option value="All">All specialties</option>
              {specialtyOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {/* Clinic Filter */}
          <div className="relative lg:col-span-4">
            <Hospital
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <select
              value={doctorClinic}
              onChange={(e) => setDoctorClinic(e.target.value)}
              className="h-11 w-full appearance-none cursor-pointer truncate rounded-lg border border-[#C6D4E1] bg-white pl-11 pr-10 text-base leading-normal text-[#193247] transition-colors hover:border-[#173D5D]/45 focus:border-brand-accent focus:outline-none focus:ring-3 focus:ring-brand-accent/18 md:text-sm"
              aria-label="Filter by clinic"
            >
              <option value="All">All clinics ({activeClinics.length})</option>
              {activeClinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-[#E9EFF5] pt-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* Location Filter */}
          <div className="relative lg:col-span-4">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <select
              value={doctorLocation}
              onChange={(e) => setDoctorLocation(e.target.value)}
              className="h-11 w-full appearance-none cursor-pointer truncate rounded-lg border border-[#C6D4E1] bg-white pl-11 pr-10 text-base leading-normal text-[#193247] transition-colors hover:border-[#173D5D]/45 focus:border-brand-accent focus:outline-none focus:ring-3 focus:ring-brand-accent/18 md:text-sm"
              aria-label="Filter by location"
            >
              <option value="All">All locations</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {/* Gender Filter */}
          <div className="relative lg:col-span-3">
            <Users
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
            <select
              value={doctorGender}
              onChange={(e) => setDoctorGender(e.target.value)}
              className="h-11 w-full appearance-none cursor-pointer truncate rounded-lg border border-[#C6D4E1] bg-white pl-11 pr-10 text-base leading-normal text-[#193247] transition-colors hover:border-[#173D5D]/45 focus:border-brand-accent focus:outline-none focus:ring-3 focus:ring-brand-accent/18 md:text-sm"
              aria-label="Filter by gender"
            >
              <option value="All">Any gender</option>
              <option value="Female">Female doctors</option>
              <option value="Male">Male doctors</option>
              <option value="Other">Other</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={2}
              aria-hidden="true"
            />
          </div>

          {db.settings.availability && (
            <label className="flex h-11 cursor-pointer items-center justify-center gap-2.5 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 text-sm font-semibold text-[#193247] whitespace-nowrap transition hover:border-brand-accent lg:col-span-3">
              <input
                type="checkbox"
                checked={doctorAvailableToday}
                onChange={(e) => setDoctorAvailableToday(e.target.checked)}
                className="h-4 w-4 shrink-0 cursor-pointer accent-brand-accent"
              />
              <span>Available today only</span>
            </label>
          )}

          <div
            className={`flex items-center justify-end ${
              db.settings.availability ? 'sm:col-span-2 lg:col-span-2' : 'sm:col-span-2 lg:col-span-5'
            }`}
          >
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={!hasFilters}
              aria-disabled={!hasFilters}
              className="sc-btn sc-btn-soft h-11 w-full whitespace-nowrap"
            >
              <RotateCcw className="h-[18px] w-[18px] shrink-0" strokeWidth={2} aria-hidden="true" />
              <span>Clear Filters</span>
            </button>
          </div>
        </div>
      </div>

      {nearbyLabel && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand-accent/30 theme-teal2-bg px-4 py-2.5 text-sm theme-navy-text">
          <span>
            Showing doctors near <strong>{nearbyLabel}</strong>
          </span>
          <button
            type="button"
            onClick={() => setNearbyFilter(null, null)}
            className="text-xs font-semibold cursor-pointer underline whitespace-nowrap"
          >
            Clear location radius
          </button>
        </div>
      )}

      {/* Responsive Doctor Card Grid */}
      <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((doc) => (
          <DoctorCard key={doc.id} doctor={doc} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-12 text-center shadow-[0_1px_4px_rgba(16,43,70,0.03)]">
          <p className="font-display text-base font-bold text-brand-primary">
            No doctors match your current filters
          </p>
          <p className="mt-1 text-sm text-[#516678]">
            Try broadening your search, or click <strong>Clear Filters</strong> above to show all
            active doctors again.
          </p>
        </div>
      )}
    </div>
  );
};
