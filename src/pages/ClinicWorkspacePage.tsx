import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Clock,
  Mail,
  MapPin,
  Phone,
  Plus,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { LargeClinicWorkspaceCards } from '../components/LargeClinicWorkspaceCards';
import { SmallClinicWorkspaceCards } from '../components/SmallClinicWorkspaceCards';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { HospitalIcon, StethoscopeIcon } from '../components/MedicalIcons';
import { OceanWaves } from '../components/OceanWaves';

export const ClinicWorkspacePage: React.FC = () => {
  const {
    db,
    me,
    selectedWorkspaceClinicId,
    getClinic,
    navigate,
    loginAs,
    isAccountAvailable,
  } = useClinic();

  const clinic =
    getClinic(selectedWorkspaceClinicId || undefined) ||
    getClinic(me?.clinicId) ||
    db.clinics.find((c) => c.active !== false);

  const clinicDoctors = useMemo(
    () => (clinic ? db.doctors.filter((d) => d.clinicId === clinic.id && d.active !== false) : []),
    [db.doctors, clinic]
  );

  const isLarge = clinic?.type === 'Large Hospital';
  const primaryDoctor = clinicDoctors[0];

  const headAccount = useMemo(
    () =>
      clinic && isLarge
        ? db.accounts.find(
            (a) => a.clinicId === clinic.id && a.role === 'Hospital Admin' && isAccountAvailable(a)
          )
        : undefined,
    [db.accounts, clinic, isLarge, isAccountAvailable]
  );

  if (!clinic) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-brand-primary">
          Clinic Workspace not found
        </h1>
        <p className="mt-2 text-sm text-[#516678]">
          Register a Large Hospital or Small Clinic or select an active facility from the Sign In page.
        </p>
        <button type="button" onClick={() => navigate('home')} className="sc-btn sc-btn-primary mt-5">
          Return Home
        </button>
      </div>
    );
  }

  const specialtiesList =
    clinic.specialties && clinic.specialties.length > 0 ? clinic.specialties : [clinic.specialty];

  return (
    <div className="bg-transparent">
      {/* Workspace Banner */}
      <section className="theme-hero-gradient relative overflow-hidden pb-8 text-white sm:pb-10">
        <div className="relative z-10 mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C7D7E5] cursor-pointer transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-[#9EEAE4]">
              {isLarge ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Receptionist Desk Enabled (Required)
                </>
              ) : clinic.receptionist ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Doctor + Receptionist Dashboards
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Direct Doctor Management (No Receptionist)
                </>
              )}
            </span>
          </div>

          <div className="mt-6 flex flex-wrap items-start justify-between gap-6">
            <div className="flex items-start gap-4">
              <span className="flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-[#9EEAE4]">
                {isLarge ? (
                  <HospitalIcon className="h-7 w-7" />
                ) : (
                  <StethoscopeIcon className="h-7 w-7" />
                )}
              </span>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9EEAE4]">
                  {isLarge
                    ? `Large Clinic Workspace · ${clinic.type}`
                    : 'Small Clinic Workspace · Single-Doctor Practice'}
                </p>
                <h1 className="mt-1 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {clinic.name}
                </h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#D8E5F0]">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-[#9EEAE4]" />
                    {clinic.address}
                    {clinic.area ? `, ${clinic.area}` : ''}
                    {clinic.city ? `, ${clinic.city}` : ''}
                  </span>
                  {clinic.phone && (
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Phone className="h-3.5 w-3.5 text-[#9EEAE4]" />
                      {clinic.phone}
                    </span>
                  )}
                  {clinic.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 text-[#9EEAE4]" />
                      {clinic.email}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#9EEAE4]" />
                    {clinic.timings}
                  </span>
                </div>
              </div>
            </div>

            {isLarge && headAccount && (
              <button
                type="button"
                onClick={() => loginAs(headAccount.id, 'Doctors')}
                className="sc-btn sc-btn-primary shrink-0"
              >
                <Plus className="h-4 w-4" />
                Add Doctor (Clinic Head)
              </button>
            )}
          </div>
        </div>
        <OceanWaves variant="hero-bottom" className="h-9 sm:h-12" />
      </section>

      {/* Main Dashboard Cards */}
      <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] theme-teal-text">
              Workspace Dashboards
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-brand-primary">
              {isLarge
                ? 'Choose a role dashboard to enter'
                : clinic.receptionist
                  ? 'Your two clinic dashboards are ready'
                  : 'Your Doctor Dashboard is ready'}
            </h2>
            <p className="mt-1 text-sm text-[#516678]">
              {isLarge
                ? 'Every Large Clinic workspace provides exactly three dashboard types: Clinic Head, Receptionist, and Doctor.'
                : clinic.receptionist
                  ? 'This Small Clinic includes one doctor and a receptionist, so Doctor Dashboard and Receptionist Dashboard are created. No Clinic Head Dashboard is used for Small Clinics.'
                  : 'This Small Clinic includes one doctor with no receptionist, so only the Doctor Dashboard is created. No Clinic Head Dashboard is used for Small Clinics.'}
            </p>
          </div>
          <div className="text-right text-xs text-[#516678] tabular-nums">
            {isLarge ? (
              <>
                <strong className="font-bold text-brand-primary">{clinicDoctors.length}</strong> active{' '}
                {clinicDoctors.length === 1 ? 'doctor' : 'doctors'} ·{' '}
                <strong className="font-bold text-brand-primary">{specialtiesList.length}</strong>{' '}
                {specialtiesList.length === 1 ? 'specialty' : 'specialties'}
              </>
            ) : (
              <>
                <strong className="font-bold text-brand-primary">1</strong> doctor ·{' '}
                <strong className="font-bold text-brand-primary">
                  {clinic.receptionist ? '2' : '1'}
                </strong>{' '}
                {clinic.receptionist ? 'dashboards' : 'dashboard'}
              </>
            )}
          </div>
        </div>

        {isLarge ? (
          <LargeClinicWorkspaceCards clinic={clinic} />
        ) : (
          <SmallClinicWorkspaceCards clinic={clinic} />
        )}

        {/* Bottom Summary Strip */}
        {isLarge ? (
          <div className="sc-card mt-8 p-6">
            <h3 className="font-display text-sm font-bold text-brand-primary">
              Registered Medical Specialties
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {specialtiesList.map((sp) => (
                <span
                  key={sp}
                  className="rounded-lg border border-[#DCE5EE] bg-brand-accent-soft/65 px-3 py-1 text-xs font-semibold text-brand-primary"
                >
                  {sp}
                </span>
              ))}
            </div>
          </div>
        ) : (
          primaryDoctor && (
            <div className="sc-card mt-8 flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="flex items-center gap-4">
                <DoctorAvatar doctor={primaryDoctor} size="lg" />
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wide text-brand-accent">
                    Registered Clinic Doctor
                  </div>
                  <h3 className="font-display text-base font-bold text-brand-primary">
                    {primaryDoctor.name}
                  </h3>
                  <p className="text-xs text-[#516678]">
                    {primaryDoctor.specialty} · {primaryDoctor.qualification} · {primaryDoctor.fee}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('doctor-detail', { doctorId: primaryDoctor.id })}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                View Public Profile
              </button>
            </div>
          )
        )}
      </section>
    </div>
  );
};
