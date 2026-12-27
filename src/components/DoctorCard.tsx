import React from 'react';
import { CalendarDays, MapPin, Wallet } from 'lucide-react';
import { Doctor } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { DoctorAvatar } from './DoctorAvatar';
import { getDoctorPortrait } from '../data/seedData';
import { HospitalIcon } from './MedicalIcons';
import { getRemainingSlotsForDate, todayKey, workingDay } from '../utils/storage';

interface DoctorCardProps {
  doctor: Doctor;
  compact?: boolean;
}

export const DoctorCard: React.FC<DoctorCardProps> = ({ doctor, compact = false }) => {
  const { db, getClinic, navigate, openBooking } = useClinic();
  const clinic = getClinic(doctor.clinicId);
  const portrait = getDoctorPortrait(doctor);
  const locationLabel = clinic
    ? [clinic.area, clinic.city].filter(Boolean).join(', ')
    : doctor.city;
  const today = todayKey();
  const remainingTodaySlots = getRemainingSlotsForDate(doctor, clinic, db.appointments, today);
  const worksToday = doctor.today !== false && workingDay(doctor.days, today);

  if (compact) {
    return (
      <article className="group flex h-full flex-col rounded-[18px] border border-[#CFE0EB] bg-white p-5 shadow-[0_4px_16px_-2px_rgba(16,43,70,0.06),0_1px_4px_rgba(13,155,145,0.05),inset_0_1px_0_rgba(255,255,255,0.9)] transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-accent/45 hover:shadow-[0_16px_34px_-8px_rgba(16,43,70,0.12),0_6px_14px_-4px_rgba(13,155,145,0.10)] motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:p-6">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
            aria-label={`View profile for ${doctor.name}`}
            className="shrink-0 cursor-pointer rounded-xl transition-opacity hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
          >
            <DoctorAvatar doctor={doctor} size="lg" />
          </button>
          <div className="min-w-0 flex-1">
            <h3 className="truncate font-display text-base font-bold leading-snug tracking-tight text-brand-primary">
              <button
                type="button"
                onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
                className="max-w-full truncate rounded-sm text-left cursor-pointer transition-colors hover:text-brand-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
              >
                {doctor.name}
              </button>
            </h3>
            <p className="mt-0.5 truncate text-sm font-semibold leading-snug theme-teal-text">
              {doctor.specialty}
            </p>
            <p className="mt-2 flex items-center gap-1.5 truncate text-xs font-medium text-[#516678] tabular-nums">
              <Wallet className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
              <span>Fee</span>
              <span className="font-semibold text-brand-primary">{doctor.fee}</span>
            </p>
          </div>
        </div>

        <div className="mt-4 border-t border-[#E6EDF4] pt-3.5 text-[13px] text-[#516678]">
          <p className="flex items-center gap-2 truncate">
            <HospitalIcon className="h-4 w-4 shrink-0 text-brand-accent" />
            <span className="truncate font-medium text-brand-primary">
              {clinic?.name || locationLabel || 'Smart Clinic Partner'}
            </span>
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-5">
          <button
            type="button"
            onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
            className="sc-btn sc-btn-secondary h-10 min-w-[118px] flex-1 px-3 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
          >
            View Profile
          </button>
          <button
            type="button"
            onClick={() => openBooking({ clinicId: clinic?.id, doctorId: doctor.id })}
            className="sc-btn sc-btn-primary h-10 min-w-[138px] flex-1 px-3 text-[13px] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-accent"
          >
            Book Appointment
          </button>
        </div>
      </article>
    );
  }

  return (
    <article className="sc-card sc-card-hover group flex h-full flex-col p-5">
      <div className="flex items-start gap-4">
        <button
          type="button"
          onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
          aria-label={`View profile for ${doctor.name}`}
          className="shrink-0 cursor-pointer rounded-xl transition hover:opacity-90"
        >
          <DoctorAvatar doctor={doctor} size="lg" />
        </button>
        <div className="min-w-0 flex-1">
          <h3 className="truncate font-display text-base font-bold tracking-tight text-brand-primary">
            <button
              type="button"
              onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
              className="max-w-full truncate text-left cursor-pointer transition hover:text-brand-accent"
            >
              {doctor.name}
            </button>
          </h3>
          <p className="mt-0.5 text-sm font-semibold theme-teal-text">{doctor.specialty}</p>
          <p className="mt-1 truncate text-xs text-[#516678]">{doctor.qualification}</p>
          <p className="mt-1 text-xs font-medium text-[#193247] tabular-nums">
            {doctor.experience} exp · Fee {doctor.fee}
          </p>
        </div>
      </div>

      {portrait?.isStock && (
        <p className="mt-2.5 text-[11px] text-[#6E8294]" title="Stock model portrait for demo display only">
          Illustrative demo portrait (stock model)
        </p>
      )}

      <div className="mt-3.5 space-y-2 border-t border-[#DCE5EE] pt-3.5 text-xs text-[#193247]">
        {clinic && (
          <p className="flex items-center gap-2 truncate">
            <HospitalIcon className="h-4 w-4 shrink-0 text-brand-accent" />
            <span className="truncate font-medium text-brand-primary">{clinic.name}</span>
          </p>
        )}
        {locationLabel && (
          <p className="flex items-center gap-2 truncate text-[#516678]">
            <MapPin className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
            <span className="truncate">{locationLabel}</span>
          </p>
        )}
        <p className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
          <span className="truncate tabular-nums">
            {doctor.days} · {doctor.hours}
          </span>
        </p>
        <p className="flex items-center gap-2 text-[#516678] tabular-nums">
          <Wallet className="h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
          <span>
            Fee <span className="font-semibold text-brand-primary">{doctor.fee}</span>
          </span>
        </p>
        {db.settings.availability && (
          <p
            className={`text-xs font-semibold ${
              clinic?.status === 'Temporarily Closed'
                ? 'text-amber-700'
                : remainingTodaySlots.length > 0
                  ? 'text-emerald-700'
                  : 'text-[#6E8294]'
            }`}
          >
            {clinic?.status === 'Temporarily Closed'
              ? 'Clinic temporarily closed'
              : remainingTodaySlots.length > 0
                ? `Available today (${remainingTodaySlots.length} slot${remainingTodaySlots.length === 1 ? '' : 's'} left)`
                : worksToday
                  ? 'No slots left today'
                  : 'Check next working day'}
          </p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center gap-2.5 pt-5">
        <button
          type="button"
          onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
          className="sc-btn sc-btn-secondary h-10 flex-1 whitespace-nowrap"
        >
          View Profile
        </button>
        <button
          type="button"
          onClick={() => openBooking({ clinicId: clinic?.id, doctorId: doctor.id })}
          className="sc-btn sc-btn-primary h-10 flex-1 whitespace-nowrap"
        >
          Book Appointment
        </button>
      </div>
    </article>
  );
};
