import React, { useMemo } from 'react';
import { Bell, Building2, CalendarCheck2, MapPin, ShieldCheck, UserRound, Waypoints } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { MEDICAL_SERVICES } from '../data/seedData';
import { HospitalIcon, MedicalClipboardIcon, StethoscopeIcon } from '../components/MedicalIcons';

export const AboutPage: React.FC = () => {
  const { db, getClinic, openAuth, navigate, openEmergencyModal } = useClinic();
  const brandName = db.settings.name || 'Smart Clinic';

  const activeClinics = useMemo(
    () => db.clinics.filter((c) => c.active !== false),
    [db.clinics]
  );
  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => d.active !== false && getClinic(d.clinicId)?.active !== false),
    [db.doctors, getClinic]
  );

  const workflowSteps = [
    {
      step: '01',
      icon: MapPin,
      title: 'Discover Local Clinics & Specialists',
      desc: 'Patients search by Bengaluru locality, medical specialty, clinic size, consultation fee, or doctor gender—seeing transparent timings without inflated distance claims.',
    },
    {
      step: '02',
      icon: CalendarCheck2,
      title: 'Request a Real Consultation Slot',
      desc: 'Patients choose an available 30-minute time slot from the doctor’s live schedule. Duplicate slot bookings are prevented automatically, and optional WhatsApp links pre-fill details only when a clinic configures a real contact.',
    },
    {
      step: '03',
      icon: Waypoints,
      title: 'Automatic Clinic Routing & Token Issuance',
      desc: 'Large Clinics route requests to their Receptionist Desk while Small Clinics without a receptionist route directly to the Doctor. Accepting a booking issues a unique daily Token Number for that doctor and date.',
    },
    {
      step: '04',
      icon: Bell,
      title: 'Shared Live Sync Across Every Role',
      desc: 'Patient, Doctor, Receptionist, and Clinic Head views update from one shared record—triggering unread notifications for bookings, acceptances, completions, cancellations, and profile updates.',
    },
  ];

  const roles = [
    {
      icon: UserRound,
      title: 'Patients',
      desc: 'Discover clinics and doctors, book time slots without duplicates, print visit slips, receive status notifications, and review visit history.',
    },
    {
      icon: MedicalClipboardIcon,
      title: 'Receptionists',
      desc: 'Accept or decline incoming booking requests, register walk-in visits immediately, assign daily tokens, and manage front-desk schedules.',
    },
    {
      icon: StethoscopeIcon,
      title: 'Doctors',
      desc: 'Manage daily accepted queues, mark consultations completed, update availability and portraits, and review requests directly in small clinics.',
    },
    {
      icon: HospitalIcon,
      title: 'Clinic Heads',
      desc: 'Oversee Large Clinic operations, add or remove clinic doctors (updating public clinic pages immediately), configure front-desk details, and monitor schedules.',
    },
    {
      icon: ShieldCheck,
      title: 'Website Admins',
      desc: 'Configure platform branding, theme palettes, featured listings, clinic/staff records, appointment oversight, and issue logs.',
    },
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] theme-teal-text">
          Purpose &amp; Connected Care
        </p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-brand-primary sm:text-4xl">
          About {brandName}
        </h1>
        <p className="mt-4 text-base leading-relaxed text-[#516678]">
          {brandName} exists to replace fragmented phone calls, paper registers, and uncertain
          walk-in waits with one shared appointment workflow connecting neighbourhood small clinics
          and multispeciality hospitals directly with patients.
        </p>
      </div>

      {/* Platform Snapshot */}
      <section className="mt-8 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
        <div className="sc-card p-4">
          <Building2 className="h-4 w-4 text-brand-accent" />
          <div className="mt-2 font-display text-2xl font-bold text-brand-primary tabular-nums">
            {activeClinics.length}
          </div>
          <div className="text-xs text-[#516678]">Active clinics</div>
        </div>
        <div className="sc-card p-4">
          <StethoscopeIcon className="h-4 w-4 text-brand-accent" />
          <div className="mt-2 font-display text-2xl font-bold text-brand-primary tabular-nums">
            {activeDoctors.length}
          </div>
          <div className="text-xs text-[#516678]">Specialist doctors</div>
        </div>
        <div className="sc-card p-4">
          <MedicalClipboardIcon className="h-4 w-4 text-brand-accent" />
          <div className="mt-2 font-display text-2xl font-bold text-brand-primary tabular-nums">
            {MEDICAL_SERVICES.length}
          </div>
          <div className="text-xs text-[#516678]">Medical services</div>
        </div>
        <div className="sc-card p-4">
          <ShieldCheck className="h-4 w-4 text-brand-accent" />
          <div className="mt-2 font-display text-2xl font-bold text-brand-primary tabular-nums">
            5
          </div>
          <div className="text-xs text-[#516678]">Connected role views</div>
        </div>
      </section>

      {/* How Patients & Clinics Connect */}
      <section className="mt-10">
        <h2 className="font-display text-xl font-bold text-brand-primary">
          How Patients and Clinics Connect
        </h2>
        <p className="mt-1 text-sm text-[#516678]">
          Every consultation follows a transparent lifecycle shared across patient and clinic staff
          dashboards.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {workflowSteps.map(({ step, icon: Icon, title, desc }) => (
            <div key={step} className="sc-card p-6">
              <div className="flex items-center justify-between gap-3">
                <span className="sc-icon-tile h-10 w-10">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="font-mono text-xs font-bold tracking-wider text-[#6E8294] tabular-nums">
                  STEP {step}
                </span>
              </div>
              <h3 className="mt-4 font-display text-base font-bold text-brand-primary">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#516678]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Connected Roles */}
      <section className="mt-12">
        <h2 className="font-display text-xl font-bold text-brand-primary">
          Built Around Real Clinic Workflows
        </h2>
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {roles.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="sc-card sc-card-hover p-6">
              <span className="sc-icon-tile h-10 w-10">
                <Icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-brand-primary">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#516678]">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Demo & Safety Notice */}
      <div className="sc-card mt-10 p-6 sm:p-8">
        <h2 className="font-display text-lg font-bold text-brand-primary">
          Demo data, local storage &amp; emergency guidance
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#516678]">
          This demonstration platform uses fictional clinics (such as CityCare and LittleCare),
          fictional doctors, and illustrative stock portraits persisted locally in your browser.
          No real patient health records are transmitted, and routine appointment requests are never
          a substitute for emergency medical services.
        </p>
        <div className="mt-5 flex flex-wrap gap-3">
          <button type="button" onClick={() => openAuth()} className="sc-btn sc-btn-primary">
            Explore role dashboards
          </button>
          <button type="button" onClick={() => navigate('doctors')} className="sc-btn sc-btn-secondary">
            Browse doctors
          </button>
          <button type="button" onClick={openEmergencyModal} className="sc-btn sc-btn-danger">
            Emergency Information
          </button>
        </div>
      </div>
    </div>
  );
};
