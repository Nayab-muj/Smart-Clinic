import React, { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Plus, CheckCircle2 } from 'lucide-react';
import { Clinic } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { HospitalIcon, MedicalClipboardIcon, StethoscopeIcon } from './MedicalIcons';

interface LargeClinicWorkspaceCardsProps {
  clinic: Clinic;
  compact?: boolean;
}

export const LargeClinicWorkspaceCards: React.FC<LargeClinicWorkspaceCardsProps> = ({
  clinic,
  compact = false,
}) => {
  const { db, isAccountAvailable, loginAs } = useClinic();

  const clinicAccounts = useMemo(
    () => db.accounts.filter((a) => a.clinicId === clinic.id && isAccountAvailable(a)),
    [db.accounts, clinic.id, isAccountAvailable]
  );

  const headAccount = useMemo(
    () => clinicAccounts.find((a) => a.role === 'Hospital Admin'),
    [clinicAccounts]
  );

  const receptionAccount = useMemo(
    () => clinicAccounts.find((a) => a.role === 'Receptionist'),
    [clinicAccounts]
  );

  const clinicDoctors = useMemo(
    () => db.doctors.filter((d) => d.clinicId === clinic.id && d.active !== false),
    [db.doctors, clinic.id]
  );

  const doctorAccounts = useMemo(
    () => clinicAccounts.filter((a) => a.role === 'Doctor'),
    [clinicAccounts]
  );

  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(clinicDoctors[0]?.id || '');

  useEffect(() => {
    if (!clinicDoctors.some((d) => d.id === selectedDoctorId)) {
      setSelectedDoctorId(clinicDoctors[0]?.id || '');
    }
  }, [clinicDoctors, selectedDoctorId]);

  const selectedDoctorAccount = useMemo(
    () => doctorAccounts.find((a) => a.doctorId === selectedDoctorId) || doctorAccounts[0],
    [doctorAccounts, selectedDoctorId]
  );

  return (
    <div className={`grid gap-4 ${compact ? 'md:grid-cols-3' : 'lg:grid-cols-3'}`}>
      {/* 1. CLINIC HEAD DASHBOARD */}
      <div className="sc-card flex h-full flex-col border-[#DCE5EE] bg-brand-bg/70 p-5 transition hover:border-brand-accent hover:bg-white hover:shadow-[0_8px_22px_rgba(16,43,70,0.07)]">
        <div className="flex items-start justify-between gap-2">
          <span className="sc-icon-tile-navy h-11 w-11 shrink-0">
            <HospitalIcon className="h-5 w-5" />
          </span>
          <span className="rounded-md border border-[#DCE5EE] bg-white px-2 py-0.5 text-[11px] font-semibold text-brand-primary">
            Role 1 of 3
          </span>
        </div>

        <h4 className="mt-4 font-display text-base font-bold text-brand-primary">
          Clinic Head Dashboard
        </h4>
        <p className="mt-1 text-xs font-semibold text-brand-accent truncate">
          {headAccount?.name || `${clinic.name} Clinic Head`}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#516678]">
          Oversee clinic operations, add or archive doctors, update clinic details, and review all
          bookings.
        </p>

        <div className="mt-auto space-y-2 pt-5">
          <button
            type="button"
            disabled={!headAccount}
            onClick={() => headAccount && loginAs(headAccount.id, 'Overview')}
            className="sc-btn sc-btn-navy w-full disabled:opacity-50"
          >
            Open Clinic Head
            <ArrowRight className="h-4 w-4" />
          </button>
          {headAccount && (
            <button
              type="button"
              onClick={() => loginAs(headAccount.id, 'Doctors')}
              className="sc-btn sc-btn-secondary sc-btn-sm w-full"
            >
              <Plus className="h-3.5 w-3.5" />
              Add / manage doctors
            </button>
          )}
        </div>
      </div>

      {/* 2. RECEPTIONIST DASHBOARD (ALWAYS VISIBLE) */}
      <div className="sc-card flex h-full flex-col border-[#DCE5EE] bg-brand-bg/70 p-5 transition hover:border-brand-accent hover:bg-white hover:shadow-[0_8px_22px_rgba(16,43,70,0.07)]">
        <div className="flex items-start justify-between gap-2">
          <span className="sc-icon-tile h-11 w-11 shrink-0">
            <MedicalClipboardIcon className="h-5 w-5" />
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-brand-accent/30 bg-brand-accent-soft px-2 py-0.5 text-[11px] font-semibold text-brand-accent">
            <CheckCircle2 className="h-3 w-3" />
            Always Active
          </span>
        </div>

        <h4 className="mt-4 font-display text-base font-bold text-brand-primary">
          Receptionist Dashboard
        </h4>
        <p className="mt-1 text-xs font-semibold text-brand-accent truncate">
          {receptionAccount?.name || clinic.receptionistName || `${clinic.name} Front Desk`}
        </p>
        <p className="mt-2 text-xs leading-relaxed text-[#516678]">
          Handle incoming appointment requests, accept or decline bookings, register walk-in
          patients, and track daily desk queues.
        </p>

        <div className="mt-auto pt-5">
          <button
            type="button"
            disabled={!receptionAccount}
            onClick={() => receptionAccount && loginAs(receptionAccount.id, 'Overview')}
            className="sc-btn sc-btn-primary w-full disabled:opacity-50"
          >
            Open Receptionist Desk
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* 3. DOCTOR DASHBOARD (SELECT A DOCTOR BELONGING TO THE CLINIC) */}
      <div className="sc-card flex h-full flex-col border-[#DCE5EE] bg-brand-bg/70 p-5 transition hover:border-brand-accent hover:bg-white hover:shadow-[0_8px_22px_rgba(16,43,70,0.07)]">
        <div className="flex items-start justify-between gap-2">
          <span className="sc-icon-tile-navy h-11 w-11 shrink-0">
            <StethoscopeIcon className="h-5 w-5" />
          </span>
          <span className="rounded-md border border-[#DCE5EE] bg-white px-2 py-0.5 text-[11px] font-semibold text-[#516678] tabular-nums">
            {clinicDoctors.length} {clinicDoctors.length === 1 ? 'doctor' : 'doctors'}
          </span>
        </div>

        <h4 className="mt-4 font-display text-base font-bold text-brand-primary">
          Doctor Dashboard
        </h4>

        {clinicDoctors.length > 0 ? (
          <>
            <p className="mt-1 text-xs leading-relaxed text-[#516678]">
              Select a doctor belonging to {clinic.name} to open their consultation schedule.
            </p>
            <div className="mt-3">
              <label htmlFor={`workspace-doc-select-${clinic.id}`} className="sc-label">
                Select doctor
              </label>
              <select
                id={`workspace-doc-select-${clinic.id}`}
                value={selectedDoctorId}
                onChange={(e) => setSelectedDoctorId(e.target.value)}
                className="sc-select bg-white"
              >
                {clinicDoctors.map((doc) => (
                  <option key={doc.id} value={doc.id}>
                    {doc.name} — {doc.specialty}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-auto pt-4">
              <button
                type="button"
                disabled={!selectedDoctorAccount}
                onClick={() =>
                  selectedDoctorAccount && loginAs(selectedDoctorAccount.id, 'Overview')
                }
                className="sc-btn sc-btn-navy w-full disabled:opacity-50"
              >
                Open Doctor Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-xs leading-relaxed text-[#516678]">
              No doctors have been added to this clinic yet. Use the Clinic Head Dashboard to add
              your first doctor profile.
            </p>
            <div className="mt-auto pt-5">
              <button
                type="button"
                disabled={!headAccount}
                onClick={() => headAccount && loginAs(headAccount.id, 'Doctors')}
                className="sc-btn sc-btn-soft w-full disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add first doctor
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
