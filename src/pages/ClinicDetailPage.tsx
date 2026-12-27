import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  Clock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
  Stethoscope,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { buildWhatsAppLink, getClinicWhatsAppContact } from '../utils/storage';
import { DoctorCard } from '../components/DoctorCard';
import { HospitalIcon } from '../components/MedicalIcons';

export const ClinicDetailPage: React.FC = () => {
  const { selectedClinicId, getClinic, getActiveDoctors, navigate, openBooking } = useClinic();
  const clinic = getClinic(selectedClinicId || undefined);
  const [specialtyFilter, setSpecialtyFilter] = useState('All');

  // Reads directly from db.doctors via ClinicContext so Clinic Head additions/removals reflect live
  const doctors = clinic ? getActiveDoctors(clinic.id) : [];

  const clinicSpecialties = useMemo(() => {
    if (!clinic) return [];
    return Array.from(
      new Set(
        [
          ...(clinic.specialties || []),
          ...doctors.map((d) => d.specialty),
          ...(clinic.specialty && clinic.specialty !== 'Multispeciality'
            ? [clinic.specialty]
            : []),
        ].filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b));
  }, [clinic, doctors]);

  if (!clinic || clinic.active === false) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center">
        <p className="text-[#516678]">Clinic profile not found.</p>
        <button
          type="button"
          onClick={() => navigate('clinics')}
          className="sc-btn sc-btn-primary mt-4"
        >
          Back to Find Clinics
        </button>
      </div>
    );
  }

  const clinicTypeLabel = clinic.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic';
  const waContact = getClinicWhatsAppContact(clinic);
  const waClinicMessage = `Hello ${clinic.name}, I would like to inquire about booking an outpatient appointment at your ${clinic.area || clinic.city} clinic.`;
  const waClinicLink = waContact ? buildWhatsAppLink(waContact, waClinicMessage) : null;
  const filteredDoctors =
    specialtyFilter === 'All'
      ? doctors
      : doctors.filter((d) => d.specialty === specialtyFilter);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('clinics')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#516678] cursor-pointer transition hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Find Clinics
      </button>

      {/* Clinic Header Overview Card */}
      <section className="sc-card mt-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="sc-icon-tile h-14 w-14 shrink-0 rounded-2xl">
              <HospitalIcon className="h-7 w-7" />
            </div>
            <div>
              <h1
                className="font-display text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl"
                style={{ textWrap: 'balance' }}
              >
                {clinic.name}
              </h1>
              <p className="mt-1 text-sm font-medium text-[#516678]">
                {clinicTypeLabel} · {clinic.specialty} ·{' '}
                {clinic.receptionist ? 'Receptionist desk routing' : 'Direct doctor management'} ·{' '}
                <span
                  className={`font-semibold ${
                    clinic.status === 'Open' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {clinic.status}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {waClinicLink ? (
              <a
                href={waClinicLink}
                target="_blank"
                rel="noopener noreferrer"
                title={`Opens WhatsApp chat with ${waContact} using a prepared message (not sent automatically)`}
                className="sc-btn sc-btn-soft sc-btn-lg whitespace-nowrap"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Booking
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="No WhatsApp contact configured for this clinic"
                className="sc-btn sc-btn-secondary sc-btn-lg cursor-not-allowed whitespace-nowrap opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Not Configured
              </button>
            )}
            <button
              type="button"
              disabled={clinic.status !== 'Open' || doctors.length === 0}
              onClick={() => openBooking({ clinicId: clinic.id, doctorId: doctors[0]?.id })}
              className={`sc-btn sc-btn-primary sc-btn-lg whitespace-nowrap ${
                clinic.status !== 'Open' || doctors.length === 0
                  ? 'cursor-not-allowed opacity-50'
                  : ''
              }`}
            >
              Book Appointment
            </button>
          </div>
        </div>

        <p className="mt-5 max-w-3xl text-sm leading-relaxed text-[#516678]">{clinic.desc}</p>
      </section>

      {/* Structured 3-Card Grid: Clinic Information, Specialties & Contact Details */}
      <div className="mt-6 grid gap-5 md:grid-cols-3">
        {/* 1. Clinic Information & Hours */}
        <article className="sc-card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#E9EFF5] pb-3">
            <span className="sc-icon-tile h-8 w-8 shrink-0">
              <Building2 className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-brand-primary">
              Clinic Information
            </h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic Type &amp; Category</dt>
              <dd className="font-semibold text-brand-primary">
                {clinicTypeLabel} ({clinic.specialty})
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Address &amp; Locality</dt>
              <dd className="mt-0.5 flex items-start gap-2 text-[#193247]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                <span>
                  {clinic.address}
                  {clinic.area ? ` — ${clinic.area}, ${clinic.city}` : `, ${clinic.city}`}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Opening Hours</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium text-[#193247] tabular-nums">
                <Clock className="h-4 w-4 shrink-0 text-brand-accent" />
                <span>{clinic.timings}</span>
              </dd>
            </div>
          </dl>
        </article>

        {/* 2. Available Specialties (Live from clinic + active doctors) */}
        <article className="sc-card p-5">
          <div className="flex items-center justify-between gap-2 border-b border-[#E9EFF5] pb-3">
            <div className="flex items-center gap-2.5">
              <span className="sc-icon-tile h-8 w-8 shrink-0">
                <Stethoscope className="h-4 w-4" />
              </span>
              <h2 className="font-display text-base font-bold text-brand-primary">
                Available Specialties
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#6E8294] tabular-nums">
              {clinicSpecialties.length}
            </span>
          </div>

          {clinicSpecialties.length === 0 ? (
            <p className="mt-4 text-sm text-[#516678]">
              {clinic.specialty} care available.
            </p>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              {clinicSpecialties.map((sp) => {
                const count = doctors.filter((d) => d.specialty === sp).length;
                const active = specialtyFilter === sp;
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => setSpecialtyFilter(active ? 'All' : sp)}
                    className={`rounded-lg border px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                      active
                        ? 'border-brand-primary bg-brand-primary text-white'
                        : 'border-[#DCE5EE] bg-brand-bg text-[#193247] hover:border-brand-accent'
                    }`}
                  >
                    {sp}
                    {count > 0 ? ` (${count})` : ''}
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-4 text-xs text-[#6E8294]">
            Click a specialty above to filter available doctors below.
          </p>
        </article>

        {/* 3. Contact Details */}
        <article className="sc-card p-5">
          <div className="flex items-center gap-2.5 border-b border-[#E9EFF5] pb-3">
            <span className="sc-icon-tile-navy h-8 w-8 shrink-0">
              <Phone className="h-4 w-4" />
            </span>
            <h2 className="font-display text-base font-bold text-brand-primary">
              Contact Details
            </h2>
          </div>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic Phone (Demo)</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium text-brand-primary tabular-nums">
                <Phone className="h-4 w-4 shrink-0 text-brand-accent" />
                <span>{clinic.phone || 'Not provided'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic Email</dt>
              <dd className="mt-0.5 flex items-center gap-2 font-medium text-[#193247]">
                <Mail className="h-4 w-4 shrink-0 text-brand-accent" />
                <span className="truncate">{clinic.email || 'Not provided'}</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">WhatsApp Booking Contact</dt>
              <dd className="mt-0.5 flex items-start gap-2 text-xs text-[#516678]">
                <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                <span>
                  {waContact
                    ? `${waContact} (opens WhatsApp with a prepared message; never sends automatically)`
                    : 'Not configured — WhatsApp booking disabled for this clinic'}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Booking Desk &amp; Reception</dt>
              <dd className="mt-0.5 flex items-start gap-2 text-xs text-[#516678]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                <span>
                  {clinic.receptionist
                    ? `${clinic.receptionistName || 'Front Desk Receptionist'}${clinic.receptionistPhone ? ` · ${clinic.receptionistPhone}` : ''}`
                    : 'No receptionist — requests reviewed directly by the clinic doctor'}
                </span>
              </dd>
            </div>
          </dl>
        </article>
      </div>

      {/* Live Available Doctors Grid */}
      <section className="mt-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-brand-primary tabular-nums">
              Available Doctors at {clinic.name} ({filteredDoctors.length})
            </h2>
            <p className="mt-0.5 text-xs text-[#516678]">
              Reflects live additions or removals managed by {clinic.name}.
            </p>
          </div>
          {specialtyFilter !== 'All' && (
            <button
              type="button"
              onClick={() => setSpecialtyFilter('All')}
              className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
            >
              Show all doctors ({doctors.length})
            </button>
          )}
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDoctors.map((doc) => (
            <DoctorCard key={doc.id} doctor={doc} />
          ))}
        </div>

        {filteredDoctors.length === 0 && (
          <p className="mt-4 rounded-xl border border-dashed border-[#C6D4E1] bg-white p-8 text-center text-sm text-[#516678]">
            {doctors.length === 0
              ? 'No active doctors are currently listed for this clinic.'
              : `No active doctors currently listed under ${specialtyFilter}.`}
          </p>
        )}
      </section>
    </div>
  );
};
