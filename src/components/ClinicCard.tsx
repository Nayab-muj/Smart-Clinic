import React from 'react';
import { ArrowRight, Clock, MapPin } from 'lucide-react';
import { Clinic } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { HospitalIcon, StethoscopeIcon } from './MedicalIcons';

interface ClinicCardProps {
  clinic: Clinic;
  distanceLabel?: string;
  compact?: boolean;
}

export const ClinicCard: React.FC<ClinicCardProps> = ({ clinic, distanceLabel, compact = false }) => {
  const { getActiveDoctors, navigate, openBooking } = useClinic();
  const docs = getActiveDoctors(clinic.id);
  const firstDoc = docs[0];
  const clinicTypeLabel = clinic.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic';
  const locationLabel = [clinic.area, clinic.city].filter(Boolean).join(', ') || clinic.address;

  const specialtiesList = Array.from(
    new Set([
      ...(clinic.specialties || []),
      ...docs.map((d) => d.specialty),
      ...(clinic.specialty && clinic.specialty !== 'Multispeciality' ? [clinic.specialty] : []),
    ].filter(Boolean))
  );
  const specialtiesDisplay =
    specialtiesList.length === 0
      ? clinic.specialty
      : specialtiesList.length <= 3
        ? specialtiesList.join(' · ')
        : `${specialtiesList.slice(0, 3).join(' · ')} +${specialtiesList.length - 3} more`;

  const canBook = clinic.status === 'Open' && docs.length > 0;

  if (compact) {
    return (
      <article className="sc-card sc-card-hover group flex h-full flex-col p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <div className="sc-icon-tile h-12 w-12 shrink-0 group-hover:bg-brand-accent group-hover:text-white">
            <HospitalIcon className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-lg font-bold tracking-tight text-brand-primary">
              <button
                type="button"
                onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
                className="max-w-full truncate text-left cursor-pointer transition hover:text-brand-accent"
              >
                {clinic.name}
              </button>
            </h3>
            <p className="mt-1 flex items-center gap-2 truncate text-xs text-[#516678]">
              <MapPin className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
              <span className="truncate">{locationLabel}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-[#DCE5EE] pt-3.5 text-xs text-[#516678]">
          <p className="flex items-start gap-2">
            <StethoscopeIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <span>{specialtiesDisplay}</span>
          </p>
        </div>

        <div className="mt-auto pt-5">
          <button
            type="button"
            onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
            className="sc-btn sc-btn-secondary h-10 w-full whitespace-nowrap sm:w-auto"
          >
            View Clinic
            <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="sc-card sc-card-hover group flex h-full flex-col p-6">
      <div className="flex items-start justify-between gap-3">
        <div className="sc-icon-tile h-12 w-12 shrink-0 group-hover:bg-brand-accent group-hover:text-white">
          <HospitalIcon className="h-6 w-6" />
        </div>
        <div className="text-right">
          <span
            className={`text-xs font-semibold ${
              clinic.status === 'Open' ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {clinic.status}
          </span>
          {distanceLabel && (
            <p className="mt-0.5 text-xs text-[#6E8294] tabular-nums">{distanceLabel}</p>
          )}
        </div>
      </div>

      <h3 className="mt-4 font-display text-lg font-bold tracking-tight text-brand-primary">
        <button
          type="button"
          onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
          className="text-left cursor-pointer transition hover:text-brand-accent"
        >
          {clinic.name}
        </button>
      </h3>
      <p className="mt-1 text-xs font-medium text-[#516678]">
        {clinicTypeLabel} · {clinic.receptionist ? 'Receptionist Desk' : 'Direct Doctor Care'}
      </p>

      <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-[#516678]">{clinic.desc}</p>

      <div className="mt-4 space-y-2 border-t border-[#DCE5EE] pt-4 text-xs text-[#193247]">
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
          <span className="line-clamp-2">{clinic.address}</span>
        </p>
        <p className="flex items-center gap-2">
          <Clock className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
          <span className="truncate">{clinic.timings}</span>
        </p>
        <p className="flex items-start gap-2">
          <StethoscopeIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
          <span>
            <strong className="font-semibold text-brand-primary tabular-nums">
              {docs.length} {docs.length === 1 ? 'Doctor' : 'Doctors'}
            </strong>
            <span className="mx-1.5 text-[#8FA1B0]">·</span>
            <span className="text-[#516678]">{specialtiesDisplay}</span>
          </span>
        </p>
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-5">
        <button
          type="button"
          onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
          className="sc-btn sc-btn-secondary h-10 flex-1 whitespace-nowrap"
        >
          View Clinic
          <ArrowRight className="h-4 w-4 shrink-0" strokeWidth={1.9} aria-hidden="true" />
        </button>
        <button
          type="button"
          disabled={!canBook}
          onClick={() => openBooking({ clinicId: clinic.id, doctorId: firstDoc?.id })}
          title={
            clinic.status !== 'Open'
              ? 'Clinic is temporarily closed'
              : docs.length === 0
                ? 'No active doctors assigned yet'
                : `Book an appointment at ${clinic.name}`
          }
          className={`sc-btn sc-btn-primary h-10 flex-1 whitespace-nowrap ${
            !canBook ? 'cursor-not-allowed opacity-50' : ''
          }`}
        >
          Book Appointment
        </button>
      </div>
    </article>
  );
};
