import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Stethoscope,
  X,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS } from '../data/seedData';
import { DoctorAvatar } from './DoctorAvatar';
import { Modal } from './Modal';

export const LocationSearchModal: React.FC = () => {
  const {
    db,
    getClinic,
    closeModal,
    setNearbyFilter,
    navigate,
    openBooking,
    notify,
  } = useClinic();

  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const [manualQuery, setManualQuery] = useState('');
  const [activeLocation, setActiveLocation] = useState<string | null>(null);

  const activeClinics = useMemo(
    () => db.clinics.filter((c) => c.active !== false),
    [db.clinics]
  );

  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => d.active !== false && getClinic(d.clinicId)?.active !== false),
    [db.doctors, getClinic]
  );

  const filteredAreas = useMemo(() => {
    const q = manualQuery.trim().toLowerCase();
    if (!q) return BENGALURU_AREAS;
    return BENGALURU_AREAS.filter((loc) =>
      `${loc.area} ${loc.city}`.toLowerCase().includes(q)
    );
  }, [manualQuery]);

  const locationMatches = useMemo(() => {
    if (!activeLocation) return { clinics: [], doctors: [] };
    const token = activeLocation.split(',')[0].trim().toLowerCase();
    if (!token) return { clinics: [], doctors: [] };

    const clinics = activeClinics.filter((c) =>
      `${c.area || ''} ${c.address} ${c.city} ${c.name}`.toLowerCase().includes(token)
    );
    const matchedClinicIds = new Set(clinics.map((c) => c.id));
    const doctors = activeDoctors.filter((d) => {
      if (matchedClinicIds.has(d.clinicId)) return true;
      const cl = getClinic(d.clinicId);
      return `${d.city} ${cl?.area || ''} ${cl?.address || ''}`.toLowerCase().includes(token);
    });
    return { clinics, doctors };
  }, [activeLocation, activeClinics, activeDoctors, getClinic]);

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      setError('Location services are unavailable in this browser. Search or pick a locality below.');
      return;
    }
    setLocating(true);
    setError('');
    navigator.geolocation.getCurrentPosition(
      () => {
        setLocating(false);
        setManualQuery('Bengaluru');
        setActiveLocation('Bengaluru');
        notify('Location detected. Showing clinics and doctors in Bengaluru.', 'success');
      },
      () => {
        setLocating(false);
        setError('Could not access browser location. Use manual search or pick a locality below.');
      },
      { timeout: 8000 }
    );
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    setError('');
    setActiveLocation(manualQuery.trim());
  };

  return (
    <Modal
      title="Search clinics & doctors by location"
      subtitle="Search manually by locality or city, or select a Bengaluru area below."
      size="lg"
      onClose={closeModal}
    >
      <div className="space-y-5">
        {/* Manual Location Search */}
        <form onSubmit={handleManualSubmit} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              type="text"
              value={manualQuery}
              onChange={(e) => setManualQuery(e.target.value)}
              placeholder="Enter locality, area, or city (e.g., Indiranagar, MG Road, Bengaluru)..."
              aria-label="Manual location search"
              className="sc-input h-11 pl-11 pr-10"
            />
            {manualQuery && (
              <button
                type="button"
                onClick={() => {
                  setManualQuery('');
                  setActiveLocation(null);
                }}
                aria-label="Clear location search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-[#6E8294] cursor-pointer hover:bg-brand-bg hover:text-brand-primary"
              >
                <X className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
              </button>
            )}
          </div>
          <button type="submit" className="sc-btn sc-btn-primary whitespace-nowrap">
            <Search className="h-4 w-4" />
            Search Location
          </button>
          <button
            type="button"
            onClick={handleUseGps}
            disabled={locating}
            className="sc-btn sc-btn-soft whitespace-nowrap"
          >
            {locating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <LocateFixed className="h-4 w-4" />
            )}
            {locating ? 'Locating...' : 'Use my location'}
          </button>
        </form>

        {error && (
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
            {error}
          </p>
        )}

        {/* Searchable Bengaluru Localities */}
        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#516678]">
            Bengaluru Localities ({filteredAreas.length})
          </h4>
          {filteredAreas.length > 0 ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
              {filteredAreas.map((loc) => {
                const selected = activeLocation?.toLowerCase() === loc.area.toLowerCase();
                return (
                  <button
                    key={loc.area}
                    type="button"
                    onClick={() => {
                      setError('');
                      setManualQuery(loc.area);
                      setActiveLocation(loc.area);
                    }}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer transition ${
                      selected
                        ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                        : 'border-[#DCE5EE] bg-white text-[#193247] hover:border-brand-accent hover:bg-brand-accent-soft/45'
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                    <span className="truncate">{loc.area}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="rounded-lg border border-dashed border-[#C6D4E1] bg-brand-bg px-3 py-3 text-xs text-[#516678]">
              No Bengaluru locality preset matches “{manualQuery}”. Submit the search above to check
              all clinics and doctors manually.
            </p>
          )}
        </div>

        {/* Matching Clinics & Doctors */}
        {activeLocation && (
          <div className="space-y-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5EE] pb-3">
              <div className="text-sm font-bold text-brand-primary">
                Results for “{activeLocation}”
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    navigate('clinics', { search: activeLocation, clearNearby: true });
                  }}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  Open in Find Clinics
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closeModal();
                    navigate('doctors', { search: activeLocation, specialty: 'All', clearNearby: true });
                  }}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  Open in Find Doctors
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {locationMatches.clinics.length === 0 && locationMatches.doctors.length === 0 ? (
              <div className="rounded-lg border border-dashed border-[#C6D4E1] bg-white px-4 py-6 text-center">
                <p className="text-sm font-semibold text-brand-primary">
                  No clinics or doctors matched “{activeLocation}”
                </p>
                <p className="mt-1 text-xs text-[#516678]">
                  Try another locality such as MG Road or Indiranagar, or view all Bengaluru listings.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setManualQuery('Bengaluru');
                    setActiveLocation('Bengaluru');
                  }}
                  className="sc-btn sc-btn-primary sc-btn-sm mt-3"
                >
                  Show Bengaluru clinics &amp; doctors
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {locationMatches.clinics.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#516678] tabular-nums">
                      <Building2 className="h-3.5 w-3.5 text-brand-accent" />
                      Matching Clinics ({locationMatches.clinics.length})
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2">
                      {locationMatches.clinics.map((c) => (
                        <div
                          key={c.id}
                          className="flex flex-col justify-between gap-2 rounded-lg border border-[#DCE5EE] bg-white p-3"
                        >
                          <div>
                            <div className="text-sm font-bold text-brand-primary">{c.name}</div>
                            <div className="text-xs text-[#516678]">
                              {c.area ? `${c.area}, ` : ''}
                              {c.city} · {c.address}
                            </div>
                          </div>
                          <div className="flex items-center gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                closeModal();
                                navigate('clinic-detail', { clinicId: c.id });
                              }}
                              className="sc-btn sc-btn-secondary sc-btn-sm flex-1"
                            >
                              View Clinic
                            </button>
                            <button
                              type="button"
                              onClick={() => openBooking({ clinicId: c.id })}
                              className="sc-btn sc-btn-primary sc-btn-sm flex-1"
                            >
                              Book Appointment
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {locationMatches.doctors.length > 0 && (
                  <div>
                    <div className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-[#516678] tabular-nums">
                      <Stethoscope className="h-3.5 w-3.5 text-brand-accent" />
                      Matching Doctors ({locationMatches.doctors.length})
                    </div>
                    <div className="grid max-h-56 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                      {locationMatches.doctors.map((d) => {
                        const cl = getClinic(d.clinicId);
                        return (
                          <div
                            key={d.id}
                            className="flex items-center justify-between gap-2.5 rounded-lg border border-[#DCE5EE] bg-white p-2.5"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <DoctorAvatar doctor={d} size="sm" />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-brand-primary">
                                  {d.name}
                                </div>
                                <div className="truncate text-[11px] text-[#516678]">
                                  {d.specialty} · {cl?.area || cl?.city || d.city}
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                closeModal();
                                navigate('doctor-detail', { doctorId: d.id });
                              }}
                              className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
                            >
                              Profile
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end border-t border-[#DCE5EE] pt-3">
          <button
            type="button"
            onClick={() => {
              setNearbyFilter(null, null);
              closeModal();
              navigate('clinics', { search: '', clearNearby: true });
            }}
            className="sc-btn sc-btn-secondary sc-btn-sm"
          >
            Browse all active clinics
          </button>
        </div>
      </div>
    </Modal>
  );
};
