import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  LocateFixed,
  MapPin,
  RotateCcw,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS, SPECIALTIES } from '../data/seedData';
import { ClinicCard } from '../components/ClinicCard';

export const ClinicsPage: React.FC = () => {
  const {
    db,
    getActiveDoctors,
    clinicSearch,
    setClinicSearch,
    nearbyClinicIds,
    nearbyLabel,
    setNearbyFilter,
    openLocationModal,
  } = useClinic();

  const [typeFilter, setTypeFilter] = useState<'All' | 'Large Hospital' | 'Small Clinic'>('All');
  const [cityFilter, setCityFilter] = useState('All');
  const [localityFilter, setLocalityFilter] = useState('All');
  const [specialtyFilter, setSpecialtyFilter] = useState('All');

  const activeClinics = useMemo(
    () => db.clinics.filter((c) => c.active !== false),
    [db.clinics]
  );

  const cityOptions = useMemo(() => {
    const set = new Set<string>();
    activeClinics.forEach((c) => {
      if (c.city?.trim()) set.add(c.city.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClinics]);

  const localityOptions = useMemo(() => {
    const set = new Set<string>();
    if (cityFilter === 'All' || cityFilter.toLowerCase() === 'bengaluru') {
      BENGALURU_AREAS.forEach((loc) => set.add(loc.area));
    }
    activeClinics
      .filter((c) => cityFilter === 'All' || c.city === cityFilter)
      .forEach((c) => {
        if (c.area?.trim()) set.add(c.area.trim());
      });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClinics, cityFilter]);

  const specialtyOptions = useMemo(() => {
    const set = new Set<string>(SPECIALTIES);
    activeClinics.forEach((c) => {
      if (c.specialty && c.specialty !== 'Multispeciality') set.add(c.specialty);
      (c.specialties || []).forEach((s) => {
        if (s?.trim()) set.add(s.trim());
      });
      getActiveDoctors(c.id).forEach((d) => {
        if (d.specialty?.trim()) set.add(d.specialty.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClinics, getActiveDoctors]);

  const filtered = useMemo(() => {
    const q = clinicSearch.trim().toLowerCase();
    return activeClinics.filter((c) => {
      if (nearbyClinicIds && !nearbyClinicIds.includes(c.id)) return false;
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      if (cityFilter !== 'All' && c.city !== cityFilter) return false;
      if (localityFilter !== 'All' && (c.area || '') !== localityFilter) return false;

      const clinicDocs = getActiveDoctors(c.id);
      const clinicSpecs = new Set<string>([
        c.specialty,
        ...(c.specialties || []),
        ...clinicDocs.map((d) => d.specialty),
      ]);
      if (specialtyFilter !== 'All' && !clinicSpecs.has(specialtyFilter)) return false;

      if (!q) return true;
      const specText = Array.from(clinicSpecs).join(' ');
      return `${c.name} ${specText} ${c.address} ${c.city} ${c.area || ''} ${c.type}`
        .toLowerCase()
        .includes(q);
    });
  }, [
    activeClinics,
    getActiveDoctors,
    clinicSearch,
    nearbyClinicIds,
    typeFilter,
    cityFilter,
    localityFilter,
    specialtyFilter,
  ]);

  const hasFilters =
    Boolean(clinicSearch.trim()) ||
    typeFilter !== 'All' ||
    cityFilter !== 'All' ||
    localityFilter !== 'All' ||
    specialtyFilter !== 'All' ||
    Boolean(nearbyClinicIds);

  const handleClearFilters = () => {
    setClinicSearch('');
    setTypeFilter('All');
    setCityFilter('All');
    setLocalityFilter('All');
    setSpecialtyFilter('All');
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
            Find Clinics
          </h1>
          <p className="mt-1.5 text-sm text-[#516678] tabular-nums">
            Showing {filtered.length} of {activeClinics.length} active clinic
            {activeClinics.length === 1 ? '' : 's'} — check specialties, doctors, and opening hours.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={openLocationModal}
            className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
          >
            <LocateFixed className="h-4 w-4 text-brand-accent" />
            Search near location
          </button>
        </div>
      </div>

      {/* 5-Filter Bar: Clinic Name, Clinic Type, City, Locality, Specialty */}
      <div className="sc-card mt-6 space-y-3 p-4 sm:p-5">
        <div className="grid gap-3 md:grid-cols-12">
          {/* 1. Clinic Name Search */}
          <div className="relative md:col-span-6 lg:col-span-5">
            <label htmlFor="find-clinics-search" className="sr-only">
              Search clinic name
            </label>
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              id="find-clinics-search"
              type="text"
              value={clinicSearch}
              onChange={(e) => setClinicSearch(e.target.value)}
              placeholder="Search by clinic name, address, or keyword..."
              className="sc-input h-11 pl-11 pr-4"
            />
          </div>

          {/* 2. Clinic Type Filter */}
          <div className="relative md:col-span-3 lg:col-span-3">
            <Building2
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <select
              value={typeFilter}
              onChange={(e) =>
                setTypeFilter(e.target.value as 'All' | 'Large Hospital' | 'Small Clinic')
              }
              className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
              aria-label="Filter by clinic type"
            >
              <option value="All">All clinic types</option>
              <option value="Large Hospital">Large Clinic</option>
              <option value="Small Clinic">Small Clinic</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>

          {/* 3. Specialty Filter */}
          <div className="relative md:col-span-3 lg:col-span-4">
            <Stethoscope
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <select
              value={specialtyFilter}
              onChange={(e) => setSpecialtyFilter(e.target.value)}
              className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
              aria-label="Filter by specialty"
            >
              <option value="All">All specialties</option>
              {specialtyOptions.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>
        </div>

        <div className="grid gap-3 border-t border-[#E9EFF5] pt-3 sm:grid-cols-2 lg:grid-cols-12">
          {/* 4. City Filter */}
          <div className="relative lg:col-span-4">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <select
              value={cityFilter}
              onChange={(e) => {
                setCityFilter(e.target.value);
                setLocalityFilter('All');
              }}
              className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
              aria-label="Filter by city"
            >
              <option value="All">All cities</option>
              {cityOptions.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>

          {/* 5. Locality Filter */}
          <div className="relative lg:col-span-5">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <select
              value={localityFilter}
              onChange={(e) => setLocalityFilter(e.target.value)}
              className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
              aria-label="Filter by locality"
            >
              <option value="All">All localities</option>
              {localityOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
          </div>

          <div className="flex items-center justify-end sm:col-span-2 lg:col-span-3">
            <button
              type="button"
              onClick={handleClearFilters}
              disabled={!hasFilters}
              className={`sc-btn sc-btn-soft h-11 w-full whitespace-nowrap ${
                !hasFilters ? 'cursor-not-allowed opacity-50' : ''
              }`}
            >
              <RotateCcw className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {nearbyLabel && (
        <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-brand-accent/30 theme-teal2-bg px-4 py-2.5 text-sm theme-navy-text">
          <span>
            Showing nearby results for <strong>{nearbyLabel}</strong>
          </span>
          <button
            type="button"
            onClick={() => setNearbyFilter(null, null)}
            className="inline-flex items-center gap-1 text-xs font-semibold cursor-pointer underline whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            Clear location filter
          </button>
        </div>
      )}

      {/* Responsive Clinic Cards Grid */}
      <div className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((clinic) => (
          <ClinicCard key={clinic.id} clinic={clinic} />
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-12 text-center shadow-[0_1px_4px_rgba(16,43,70,0.03)]">
          <p className="font-display text-base font-bold text-brand-primary">
            No active clinics match your search criteria
          </p>
          <p className="mt-1 text-sm text-[#516678]">
            Try clearing filters or selecting a broader city, locality, or specialty.
          </p>
          <button
            type="button"
            onClick={handleClearFilters}
            className="sc-btn sc-btn-primary mt-4"
          >
            <RotateCcw className="h-4 w-4" />
            Clear Filters
          </button>
        </div>
      )}
    </div>
  );
};
