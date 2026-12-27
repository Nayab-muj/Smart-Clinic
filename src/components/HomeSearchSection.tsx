import React, { useEffect, useMemo, useRef, useState } from 'react';
import { MapPin, Search, Stethoscope, UserRound, X } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS, SPECIALTIES } from '../data/seedData';

interface DoctorSuggestionItem {
  id: string;
  type: 'specialty' | 'doctor';
  value: string;
  subtitle?: string;
}

export const HomeSearchSection: React.FC = () => {
  const { db, getClinic, navigate } = useClinic();
  const [doctorQuery, setDoctorQuery] = useState('');
  const [locationQuery, setLocationQuery] = useState('');
  const [openDropdown, setOpenDropdown] = useState<'doctor' | 'location' | null>(null);
  const [activeIndex, setActiveIndex] = useState<number>(-1);

  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setOpenDropdown(null);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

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

  const specialtyOptions = useMemo(() => {
    const set = new Set<string>(SPECIALTIES);
    activeDoctors.forEach((d) => {
      if (d.specialty?.trim()) set.add(d.specialty.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeDoctors]);

  const allDoctorSuggestions = useMemo<DoctorSuggestionItem[]>(() => {
    const items: DoctorSuggestionItem[] = specialtyOptions.map((spec) => ({
      id: `spec-${spec}`,
      type: 'specialty',
      value: spec,
      subtitle: 'Specialty',
    }));

    activeDoctors.forEach((d) => {
      if (!d.name?.trim()) return;
      const clinic = getClinic(d.clinicId);
      const areaLabel = clinic?.area || clinic?.city || d.city || '';
      const subParts = [d.specialty, areaLabel].filter(Boolean);
      items.push({
        id: `doc-${d.id}`,
        type: 'doctor',
        value: d.name.trim(),
        subtitle: subParts.join(' · '),
      });
    });

    return items;
  }, [activeDoctors, getClinic, specialtyOptions]);

  const filteredDoctorSuggestions = useMemo(() => {
    const q = doctorQuery.trim().toLowerCase();
    if (!q) {
      return allDoctorSuggestions.slice(0, 7);
    }
    return allDoctorSuggestions
      .filter(
        (item) =>
          item.value.toLowerCase().includes(q) ||
          (item.subtitle && item.subtitle.toLowerCase().includes(q))
      )
      .slice(0, 8);
  }, [allDoctorSuggestions, doctorQuery]);

  const allLocationSuggestions = useMemo(() => {
    const set = new Set<string>();
    activeClinics.forEach((c) => {
      if (c.area?.trim()) set.add(c.area.trim());
      if (c.city?.trim()) set.add(c.city.trim());
    });
    BENGALURU_AREAS.forEach((loc) => set.add(loc.area));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [activeClinics]);

  const filteredLocationSuggestions = useMemo(() => {
    const q = locationQuery.trim().toLowerCase();
    if (!q) {
      return allLocationSuggestions.slice(0, 7);
    }
    return allLocationSuggestions
      .filter((loc) => loc.toLowerCase().includes(q))
      .slice(0, 8);
  }, [allLocationSuggestions, locationQuery]);

  const runSearch = (rawDoc: string, rawLoc: string) => {
    const trimmedQuery = rawDoc.trim();
    const trimmedLocation = rawLoc.trim();

    const exactSpecialty = specialtyOptions.find(
      (s) => s.toLowerCase() === trimmedQuery.toLowerCase()
    );

    setOpenDropdown(null);
    setActiveIndex(-1);

    navigate('doctors', {
      specialty: exactSpecialty || 'All',
      search: exactSpecialty ? '' : trimmedQuery,
      location: trimmedLocation || 'All',
      clearNearby: true,
    });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(doctorQuery, locationQuery);
  };

  const handleDoctorKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpenDropdown(null);
      setActiveIndex(-1);
      return;
    }
    if (openDropdown !== 'doctor' || filteredDoctorSuggestions.length === 0) {
      if (e.key === 'ArrowDown') {
        setOpenDropdown('doctor');
        setActiveIndex(0);
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < filteredDoctorSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : filteredDoctorSuggestions.length - 1
      );
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = filteredDoctorSuggestions[activeIndex];
      if (chosen) {
        setDoctorQuery(chosen.value);
        setOpenDropdown(null);
        setActiveIndex(-1);
      }
    }
  };

  const handleLocationKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpenDropdown(null);
      setActiveIndex(-1);
      return;
    }
    if (openDropdown !== 'location' || filteredLocationSuggestions.length === 0) {
      if (e.key === 'ArrowDown') {
        setOpenDropdown('location');
        setActiveIndex(0);
        e.preventDefault();
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev < filteredLocationSuggestions.length - 1 ? prev + 1 : 0
      );
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev > 0 ? prev - 1 : filteredLocationSuggestions.length - 1
      );
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = filteredLocationSuggestions[activeIndex];
      if (chosen) {
        setLocationQuery(chosen);
        setOpenDropdown(null);
        setActiveIndex(-1);
      }
    }
  };

  return (
    <section
      id="search"
      className="relative z-20 mx-auto max-w-6xl scroll-mt-20 px-4 text-[#193247] sm:px-6 lg:px-8"
    >
      <div
        ref={containerRef}
        className="rounded-[20px] border border-[#CFE0EB] bg-white/95 p-3 shadow-[0_16px_36px_-6px_rgba(16,43,70,0.14),0_4px_12px_rgba(13,155,145,0.08)] backdrop-blur-xs sm:p-4"
      >
        <form
          onSubmit={handleSubmit}
          role="search"
          aria-label="Search doctors and clinics"
          className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_auto] md:items-center"
        >
          {/* Doctor or Specialty Field */}
          <div className="relative min-w-0">
            <label htmlFor="home-quick-doctor" className="sr-only">
              Doctor name or specialty
            </label>
            <div className="group flex h-[50px] items-center gap-3 rounded-xl border border-[#CFE0EB] bg-[#F3F8FC] px-3.5 transition-colors hover:border-[#B6CDD9] focus-within:border-brand-accent focus-within:bg-white focus-within:ring-3 focus-within:ring-brand-accent/15">
              <Search
                className="pointer-events-none h-[18px] w-[18px] shrink-0 text-[#6E8294] transition-colors group-focus-within:text-brand-accent"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                id="home-quick-doctor"
                type="text"
                autoComplete="off"
                role="combobox"
                aria-expanded={openDropdown === 'doctor' && filteredDoctorSuggestions.length > 0}
                aria-controls="home-doctor-suggestions-list"
                aria-autocomplete="list"
                value={doctorQuery}
                onFocus={() => {
                  setOpenDropdown('doctor');
                  setActiveIndex(-1);
                }}
                onChange={(e) => {
                  setDoctorQuery(e.target.value);
                  setOpenDropdown('doctor');
                  setActiveIndex(-1);
                }}
                onKeyDown={handleDoctorKeyDown}
                placeholder="Doctor name or specialty"
                className="h-full min-w-0 flex-1 bg-transparent text-base leading-normal text-[#193247] placeholder:text-[#8596A6] focus:outline-none focus-visible:outline-none md:text-[15px]"
              />
              {doctorQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setDoctorQuery('');
                    setActiveIndex(-1);
                  }}
                  aria-label="Clear doctor or specialty search"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6E8294] transition-colors cursor-pointer hover:bg-[#EAF0F5] hover:text-brand-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {openDropdown === 'doctor' && filteredDoctorSuggestions.length > 0 && (
              <ul
                id="home-doctor-suggestions-list"
                role="listbox"
                aria-label="Doctor and specialty suggestions"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-xl border border-[#DCE5EE] bg-white p-1.5 shadow-[0_14px_34px_rgba(16,43,70,0.12)]"
              >
                {filteredDoctorSuggestions.map((item, idx) => {
                  const isHighlighted = idx === activeIndex;
                  return (
                    <li key={item.id} role="option" aria-selected={isHighlighted}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setDoctorQuery(item.value);
                          setOpenDropdown(null);
                          setActiveIndex(-1);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          isHighlighted ? 'bg-brand-bg text-brand-primary' : 'text-[#193247] hover:bg-brand-bg'
                        }`}
                      >
                        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-accent-soft text-brand-accent">
                          {item.type === 'specialty' ? (
                            <Stethoscope className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                          ) : (
                            <UserRound className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                          )}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-brand-primary">
                            {item.value}
                          </span>
                          {item.subtitle && (
                            <span className="block truncate text-xs text-[#6E8294]">
                              {item.subtitle}
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Location Field */}
          <div className="relative min-w-0">
            <label htmlFor="home-quick-location" className="sr-only">
              City or locality
            </label>
            <div className="group flex h-[50px] items-center gap-3 rounded-xl border border-[#CFE0EB] bg-[#F3F8FC] px-3.5 transition-colors hover:border-[#B6CDD9] focus-within:border-brand-accent focus-within:bg-white focus-within:ring-3 focus-within:ring-brand-accent/15">
              <MapPin
                className="pointer-events-none h-[18px] w-[18px] shrink-0 text-[#6E8294] transition-colors group-focus-within:text-brand-accent"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                id="home-quick-location"
                type="text"
                autoComplete="off"
                role="combobox"
                aria-expanded={openDropdown === 'location' && filteredLocationSuggestions.length > 0}
                aria-controls="home-location-suggestions-list"
                aria-autocomplete="list"
                value={locationQuery}
                onFocus={() => {
                  setOpenDropdown('location');
                  setActiveIndex(-1);
                }}
                onChange={(e) => {
                  setLocationQuery(e.target.value);
                  setOpenDropdown('location');
                  setActiveIndex(-1);
                }}
                onKeyDown={handleLocationKeyDown}
                placeholder="City or locality"
                className="h-full min-w-0 flex-1 bg-transparent text-base leading-normal text-[#193247] placeholder:text-[#8596A6] focus:outline-none focus-visible:outline-none md:text-[15px]"
              />
              {locationQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setLocationQuery('');
                    setActiveIndex(-1);
                  }}
                  aria-label="Clear city or locality search"
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#6E8294] transition-colors cursor-pointer hover:bg-[#EAF0F5] hover:text-brand-primary"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            {openDropdown === 'location' && filteredLocationSuggestions.length > 0 && (
              <ul
                id="home-location-suggestions-list"
                role="listbox"
                aria-label="City and locality suggestions"
                className="absolute left-0 right-0 top-[calc(100%+6px)] z-30 max-h-72 overflow-y-auto rounded-xl border border-[#DCE5EE] bg-white p-1.5 shadow-[0_14px_34px_rgba(16,43,70,0.12)]"
              >
                {filteredLocationSuggestions.map((loc, idx) => {
                  const isHighlighted = idx === activeIndex;
                  return (
                    <li key={loc} role="option" aria-selected={isHighlighted}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setLocationQuery(loc);
                          setOpenDropdown(null);
                          setActiveIndex(-1);
                        }}
                        onMouseEnter={() => setActiveIndex(idx)}
                        className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors cursor-pointer ${
                          isHighlighted ? 'bg-brand-bg text-brand-primary' : 'text-[#193247] hover:bg-brand-bg'
                        }`}
                      >
                        <MapPin
                          className="h-4 w-4 shrink-0 text-brand-accent"
                          strokeWidth={1.9}
                          aria-hidden="true"
                        />
                        <span className="truncate">{loc}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Search Button */}
          <button
            type="submit"
            className="inline-flex h-[50px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--teal)] px-7 text-[15px] font-semibold leading-none text-[var(--on-teal)] whitespace-nowrap shadow-[0_2px_8px_color-mix(in_srgb,var(--teal)_32%,transparent)] cursor-pointer transition-all hover:-translate-y-px hover:bg-[color-mix(in_srgb,var(--teal)_88%,#000000)] hover:shadow-[0_6px_16px_color-mix(in_srgb,var(--teal)_34%,transparent)] active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--teal)] md:w-auto md:min-w-[144px]"
          >
            <Search className="h-[18px] w-[18px] shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span>Search</span>
          </button>
        </form>
      </div>
    </section>
  );
};
