import React, { useMemo } from 'react';
import { ArrowRight, CheckCircle2, UserCheck } from 'lucide-react';
import { Clinic } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { DoctorAvatar } from './DoctorAvatar';
import { MedicalClipboardIcon, StethoscopeIcon } from './MedicalIcons';

interface SmallClinicWorkspaceCardsProps {
  clinic: Clinic;
  compact?: boolean;
}

/**
 * Small Clinic Workspace Cards:
 * - Contains exactly one doctor.
 * - If clinic.receptionist is true: shows Doctor Dashboard + Receptionist Dashboard.
 * - If clinic.receptionist is false: shows ONLY Doctor Dashboard.
 * - Never renders a Clinic Head Dashboard for a Small Clinic.
 */
export const SmallClinicWorkspaceCards: React.FC<SmallClinicWorkspaceCardsProps> = ({
  clinic,
  compact = false,
}) => {
  const { db, isAccountAvailable, loginAs } = useClinic();

  const clinicAccounts = useMemo(
    () => db.accounts.filter((a) => a.clinicId === clinic.id && isAccountAvailable(a)),
    [db.accounts, clinic.id, isAccountAvailable]
  );

  // Strictly one doctor profile for a Small Clinic
  const primaryDoctor = useMemo(
    () => db.doctors.find((d) => d.clinicId === clinic.id && d.active !== false),
    [db.doctors, clinic.id]
  );

  const doctorAccount = useMemo(
    () =>
      clinicAccounts.find((a) => a.role === 'Doctor' && a.doctorId === primaryDoctor?.id) ||
      clinicAccounts.find((a) => a.role === 'Doctor'),
    [clinicAccounts, primaryDoctor]
  );

  const receptionAccount = useMemo(
    () =>
      clinic.receptionist
        ? clinicAccounts.find((a) => a.role === 'Receptionist')
        : undefined,
    [clinic.receptionist, clinicAccounts]
  );

  const showReceptionist = Boolean(clinic.receptionist);

  return (
    <div
      className={`grid gap-4 ${
        showReceptionist
          ? compact
            ? 'sm:grid-cols-2'
            : 'md:grid-cols-2'
          : 'max-w-xl'
      }`}
    >
      {/* 1. DOCTOR DASHBOARD (ALWAYS PRESENT FOR SMALL CLINIC) */}
      <div className="sc-card flex h-full flex-col border-[#DCE5EE] bg-brand-bg/70 p-5 transition hover:border-brand-accent hover:bg-white hover:shadow-[0_8px_22px_rgba(16,43,70,0.07)]">
        <div className="flex items-start justify-between gap-2">
          {primaryDoctor ? (
            <DoctorAvatar doctor={primaryDoctor} size="md" />
          ) : (
            <span className="sc-icon-tile-navy h-11 w-11 shrink-0">
              <StethoscopeIcon className="h-5 w-5" />
            </span>
          )}
          <span className="inline-flex items-center gap-1 rounded-md border border-[#DCE5EE] bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
            <UserCheck className="h-3 w-3 text-brand-accent" />
            Single Doctor
          </span>
        </div>

        <h4 className="mt-4 font-display text-base font-bold text-brand-primary">
          Doctor Dashboard
        </h4>
        <p className="mt-1 truncate text-xs font-semibold text-brand-accent">
          {primaryDoctor?.name || doctorAccount?.name || `${clinic.name} Doctor`}
        </p>
        {primaryDoctor && (
          <p className="mt-0.5 text-xs font-medium text-[#516678]">
            {primaryDoctor.specialty} · {primaryDoctor.days} · {primaryDoctor.hours}
          </p>
        )}
        <p className="mt-2 text-xs leading-relaxed text-[#516678]">
          {showReceptionist
            ? 'View today’s accepted patients sent by your receptionist, manage upcoming visits, update your profile, and set availability.'
            : 'Manage incoming patient requests directly, mark consultations completed, update your profile, and control clinic hours.'}
        </p>

        <div className="mt-auto pt-5">
          <button
            type="button"
            disabled={!doctorAccount}
            onClick={() => doctorAccount && loginAs(doctorAccount.id, 'Overview')}
            className="sc-btn sc-btn-navy w-full disabled:opacity-50"
          >
            Open Doctor Dashboard
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 2. RECEPTIONIST DASHBOARD (ONLY WHEN clinic.receptionist === true) */}
      {showReceptionist && (
        <div className="sc-card flex h-full flex-col border-[#DCE5EE] bg-brand-bg/70 p-5 transition hover:border-brand-accent hover:bg-white hover:shadow-[0_8px_22px_rgba(16,43,70,0.07)]">
          <div className="flex items-start justify-between gap-2">
            <span className="sc-icon-tile h-11 w-11 shrink-0">
              <MedicalClipboardIcon className="h-5 w-5" />
            </span>
            <span className="inline-flex items-center gap-1 rounded-md border border-brand-accent/30 bg-brand-accent-soft px-2 py-0.5 text-[11px] font-semibold text-brand-accent">
              <CheckCircle2 className="h-3 w-3" />
              Receptionist Desk
            </span>
          </div>

          <h4 className="mt-4 font-display text-base font-bold text-brand-primary">
            Receptionist Dashboard
          </h4>
          <p className="mt-1 truncate text-xs font-semibold text-brand-accent">
            {receptionAccount?.name || clinic.receptionistName || `${clinic.name} Front Desk`}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-[#516678]">
            Accept or decline incoming appointment requests, register walk-in patients, and route
            confirmed visits straight to the doctor’s queue.
          </p>

          <div className="mt-auto pt-5">
            <button
              type="button"
              disabled={!receptionAccount}
              onClick={() => receptionAccount && loginAs(receptionAccount.id, 'Overview')}
              className="sc-btn sc-btn-primary w-full disabled:opacity-50"
            >
              Open Receptionist Dashboard
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
