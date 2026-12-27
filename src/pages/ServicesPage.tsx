import React, { useMemo, useState } from 'react';
import { ArrowRight, Search } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { MEDICAL_SERVICES } from '../data/seedData';
import { getSpecialtyIcon } from '../components/MedicalIcons';

export const ServicesPage: React.FC = () => {
  const { db, getClinic, navigate, openBooking } = useClinic();
  const [query, setQuery] = useState('');

  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => d.active !== false && getClinic(d.clinicId)?.active !== false),
    [db.doctors, getClinic]
  );

  const servicesWithCounts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return MEDICAL_SERVICES.map((svc) => ({
      ...svc,
      doctors: activeDoctors.filter((d) => d.specialty === svc.specialty),
    })).filter(
      (svc) => !q || `${svc.name} ${svc.desc}`.toLowerCase().includes(q)
    );
  }, [activeDoctors, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-brand-primary">
            Medical Services
          </h1>
          <p className="mt-1 text-sm text-[#516678]">
            Explore {MEDICAL_SERVICES.length} specialist departments and book directly with
            available doctors.
          </p>
        </div>
        <div className="relative w-full sm:w-72">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
            strokeWidth={1.9}
            aria-hidden="true"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter services..."
            aria-label="Filter medical services"
            className="sc-input h-11 pl-11 pr-4"
          />
        </div>
      </div>

      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {servicesWithCounts.map((svc) => {
          const Icon = getSpecialtyIcon(svc.specialty);
          const firstDoc = svc.doctors[0];
          return (
            <article key={svc.name} className="sc-card sc-card-hover group flex h-full flex-col p-6">
              <div className="flex items-start justify-between gap-3">
                <span className="sc-icon-tile h-12 w-12 shrink-0 group-hover:bg-brand-accent group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </span>
                <span className="pt-1 text-xs font-semibold text-[#516678] tabular-nums whitespace-nowrap">
                  {svc.doctors.length} doctor{svc.doctors.length === 1 ? '' : 's'}
                </span>
              </div>

              <h2 className="mt-4 font-display text-lg font-bold text-brand-primary">{svc.name}</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#516678]">{svc.desc}</p>

              <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-5">
                <button
                  type="button"
                  onClick={() =>
                    navigate('doctors', { specialty: svc.specialty, search: '', clearNearby: true })
                  }
                  className="sc-btn sc-btn-secondary h-10 min-w-[126px] flex-1 whitespace-nowrap"
                >
                  View Doctors
                  <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
                </button>
                {firstDoc && (
                  <button
                    type="button"
                    onClick={() => openBooking({ doctorId: firstDoc.id })}
                    className="sc-btn sc-btn-primary h-10 min-w-[112px] flex-1 whitespace-nowrap"
                  >
                    Book Visit
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      {servicesWithCounts.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-12 text-center">
          <p className="text-sm text-[#516678]">No medical services match “{query}”.</p>
          <button
            type="button"
            onClick={() => setQuery('')}
            className="sc-btn sc-btn-primary mt-4"
          >
            Show all services
          </button>
        </div>
      )}
    </div>
  );
};
