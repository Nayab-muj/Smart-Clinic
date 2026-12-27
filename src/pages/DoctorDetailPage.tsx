import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarDays,
  Check,
  Clock,
  ExternalLink,
  Globe,
  GraduationCap,
  MapPin,
  Phone,
  ShieldCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { getDoctorPortrait } from '../data/seedData';
import {
  dayOffset,
  formatDateReadable,
  formatShortDate,
  formatSlot24To12,
  getRemainingSlotsForDate,
  slotList,
  todayKey,
  workingDay,
} from '../utils/storage';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { DoctorCard } from '../components/DoctorCard';
import { HospitalIcon } from '../components/MedicalIcons';

export const DoctorDetailPage: React.FC = () => {
  const {
    db,
    selectedDoctorId,
    getDoctor,
    getClinic,
    navigate,
    openBooking,
    openCreditsModal,
  } = useClinic();

  const doctor = getDoctor(selectedDoctorId || undefined);
  const today = todayKey();
  const [previewDate, setPreviewDate] = useState(today);
  const [previewSlot, setPreviewSlot] = useState('');

  const clinic = doctor ? getClinic(doctor.clinicId) : undefined;
  const portrait = doctor ? getDoctorPortrait(doctor) : null;

  const upcomingDays = useMemo(
    () => [0, 1, 2, 3, 4].map((offset) => dayOffset(offset)),
    []
  );

  const bookedSlots = useMemo(() => {
    if (!doctor || !previewDate) return new Set<string>();
    return new Set(
      db.appointments
        .filter(
          (a) =>
            a.doctorId === doctor.id &&
            a.date === previewDate &&
            a.status !== 'Cancelled'
        )
        .map((a) => a.time)
    );
  }, [db.appointments, doctor, previewDate]);

  const allSlots = useMemo(() => (doctor ? slotList(doctor.hours) : []), [doctor]);

  const isSlotPast = (slotHHMM: string) => {
    if (previewDate !== today) return false;
    const [hStr, mStr] = slotHHMM.split(':');
    const now = new Date();
    return (
      parseInt(hStr, 10) * 60 + parseInt(mStr, 10) <=
      now.getHours() * 60 + now.getMinutes()
    );
  };

  const isDayBookable = Boolean(
    doctor &&
      clinic?.active !== false &&
      clinic?.status !== 'Temporarily Closed' &&
      !(previewDate === today && doctor.today === false) &&
      workingDay(doctor.days, previewDate)
  );

  const remainingTodaySlots = useMemo(
    () => getRemainingSlotsForDate(doctor, clinic, db.appointments, today),
    [doctor, clinic, db.appointments, today]
  );

  const worksToday = Boolean(doctor && doctor.today !== false && workingDay(doctor.days, today));

  const remainingPreviewSlots = useMemo(
    () => (isDayBookable ? getRemainingSlotsForDate(doctor, clinic, db.appointments, previewDate) : []),
    [isDayBookable, doctor, clinic, db.appointments, previewDate]
  );

  const peerDoctors = useMemo(() => {
    if (!doctor || !clinic) return [];
    return db.doctors
      .filter((d) => d.clinicId === clinic.id && d.id !== doctor.id && d.active !== false)
      .slice(0, 3);
  }, [db.doctors, doctor, clinic]);

  if (!doctor || doctor.active === false) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center">
        <p className="text-[#516678]">Doctor profile not found.</p>
        <button
          type="button"
          onClick={() => navigate('doctors')}
          className="sc-btn sc-btn-primary mt-4"
        >
          Back to Find Doctors
        </button>
      </div>
    );
  }

  const effectiveSlot =
    isDayBookable &&
    previewSlot &&
    allSlots.includes(previewSlot) &&
    !bookedSlots.has(previewSlot) &&
    !isSlotPast(previewSlot)
      ? previewSlot
      : '';

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate('doctors')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#516678] cursor-pointer transition hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Find Doctors
      </button>

      {/* Main Responsive Two-Column Profile Grid */}
      <div className="mt-5 grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* Left Main Profile Column */}
        <div className="space-y-6 lg:col-span-8">
          {/* Identity & Biography Card */}
          <section className="sc-card p-6 sm:p-8">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="shrink-0">
                <DoctorAvatar doctor={doctor} size="xl" />
                {portrait?.isStock && (
                  <button
                    type="button"
                    onClick={openCreditsModal}
                    className="mt-2.5 inline-flex max-w-[148px] items-start gap-1 text-left text-[11px] leading-snug font-medium text-[#6E8294] cursor-pointer hover:text-brand-primary hover:underline"
                  >
                    <span>Illustrative demo portrait (not the listed doctor)</span>
                    <ExternalLink className="mt-0.5 h-3 w-3 shrink-0" />
                  </button>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h1
                      className="font-display text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl"
                      style={{ textWrap: 'balance' }}
                    >
                      {doctor.name}
                    </h1>
                    <p className="mt-1 text-base font-semibold theme-teal-text">
                      {doctor.specialty}
                    </p>
                    <p className="mt-1 text-sm text-[#516678]">{doctor.qualification}</p>
                  </div>
                  <div className="text-left sm:text-right">
                    <div className="text-xs font-medium text-[#6E8294]">Consultation Fee</div>
                    <div className="font-display text-2xl font-bold text-brand-primary tabular-nums">
                      {doctor.fee}
                    </div>
                  </div>
                </div>

                <p className="mt-4 text-sm leading-relaxed text-[#516678]">{doctor.intro}</p>

                <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#E9EFF5] pt-4 text-xs text-[#516678] tabular-nums">
                  <span>{doctor.experience} clinical experience</span>
                  <span aria-hidden="true">·</span>
                  <span>Reg {doctor.reg}</span>
                  {doctor.gender && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{doctor.gender}</span>
                    </>
                  )}
                  <span aria-hidden="true">·</span>
                  <span>{doctor.languages}</span>
                </div>
              </div>
            </div>
          </section>

          {/* Responsive Card Grid: Qualifications, Availability & Clinic Address */}
          <div className="grid gap-5 sm:grid-cols-2">
            {/* Card 1: Qualifications & Credentials */}
            <article className="sc-card p-5">
              <div className="flex items-center gap-2.5 border-b border-[#E9EFF5] pb-3">
                <span className="sc-icon-tile h-8 w-8 shrink-0">
                  <GraduationCap className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold text-brand-primary">
                  Qualifications &amp; Credentials
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-[#6E8294]">Degrees &amp; Training</dt>
                  <dd className="font-semibold text-brand-primary">{doctor.qualification}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E8294]">Experience</dt>
                  <dd className="font-medium text-[#193247] tabular-nums">{doctor.experience}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E8294]">Medical Registration</dt>
                  <dd className="font-mono text-xs font-semibold text-[#193247]">{doctor.reg}</dd>
                </div>
                <div className="flex items-center gap-2 text-xs text-[#516678]">
                  <Globe className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                  <span>Speaks {doctor.languages}</span>
                </div>
              </dl>
            </article>

            {/* Card 2: Availability & Hours */}
            <article className="sc-card p-5">
              <div className="flex items-center gap-2.5 border-b border-[#E9EFF5] pb-3">
                <span className="sc-icon-tile h-8 w-8 shrink-0">
                  <CalendarDays className="h-4 w-4" />
                </span>
                <h2 className="font-display text-base font-bold text-brand-primary">
                  Availability &amp; Hours
                </h2>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div>
                  <dt className="text-xs text-[#6E8294]">Available Days</dt>
                  <dd className="font-semibold text-brand-primary">{doctor.days}</dd>
                </div>
                <div>
                  <dt className="text-xs text-[#6E8294]">Consultation Timings</dt>
                  <dd className="flex items-center gap-1.5 font-medium text-[#193247] tabular-nums">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                    {doctor.hours}
                  </dd>
                </div>
                {db.settings.availability && (
                  <div>
                    <dt className="text-xs text-[#6E8294]">Today&apos;s Status</dt>
                    <dd
                      className={`font-semibold ${
                        clinic?.status === 'Temporarily Closed'
                          ? 'text-amber-700'
                          : remainingTodaySlots.length > 0
                            ? 'text-emerald-700'
                            : 'text-[#516678]'
                      }`}
                    >
                      {clinic?.status === 'Temporarily Closed'
                        ? 'Clinic temporarily closed'
                        : remainingTodaySlots.length > 0
                          ? `Available today (${remainingTodaySlots.length} slot${remainingTodaySlots.length === 1 ? '' : 's'} left)`
                          : worksToday
                            ? 'No slots left today'
                            : 'Next slot on regular consulting days'}
                    </dd>
                  </div>
                )}
              </dl>
            </article>

            {/* Card 3: Clinic Address & Location (Full Span in Grid) */}
            {clinic && (
              <article className="sc-card p-5 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E9EFF5] pb-3">
                  <div className="flex items-center gap-2.5">
                    <span className="sc-icon-tile-navy h-8 w-8 shrink-0">
                      <HospitalIcon className="h-4 w-4" />
                    </span>
                    <div>
                      <h2 className="font-display text-base font-bold text-brand-primary">
                        Clinic Address &amp; Practice Location
                      </h2>
                      <p className="text-xs text-[#516678]">
                        {clinic.name} · {clinic.type}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
                    className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
                  >
                    <Building2 className="h-3.5 w-3.5" />
                    View Clinic Page
                  </button>
                </div>

                <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6E8294]">Clinic Address</dt>
                    <dd className="mt-0.5 flex items-start gap-2 font-medium text-brand-primary">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                      <span>
                        {clinic.address}
                        {clinic.area ? ` (${clinic.area}, ${clinic.city})` : ''}
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-[#6E8294]">Clinic Hours &amp; Status</dt>
                    <dd className="mt-0.5 font-medium text-[#193247]">{clinic.timings}</dd>
                    <dd
                      className={`text-xs font-semibold ${
                        clinic.status === 'Open' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {clinic.status}
                    </dd>
                  </div>
                  {clinic.phone && (
                    <div>
                      <dt className="text-xs text-[#6E8294]">Clinic Contact</dt>
                      <dd className="mt-0.5 flex items-center gap-1.5 font-medium text-[#193247] tabular-nums">
                        <Phone className="h-3.5 w-3.5 text-brand-accent" />
                        {clinic.phone}
                      </dd>
                    </div>
                  )}
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-[#6E8294]">Appointment Approval Desk</dt>
                    <dd className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-[#516678]">
                      <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                      {clinic.receptionist
                        ? 'Requests reviewed by Clinic Receptionist Desk'
                        : 'Requests reviewed directly by the Doctor'}
                    </dd>
                  </div>
                </dl>
              </article>
            )}
          </div>
        </div>

        {/* Right Column: Fee & Interactive Appointment Booking Card */}
        <aside className="lg:col-span-4">
          <div className="sc-card-elevated p-5 sm:p-6">
            <div className="flex items-center justify-between border-b border-[#DCE5EE] pb-4">
              <div>
                <div className="text-xs font-medium text-[#6E8294]">Consultation Fee</div>
                <div className="font-display text-2xl font-bold text-brand-primary tabular-nums">
                  {doctor.fee}
                </div>
              </div>
              <span className="sc-icon-tile h-10 w-10 shrink-0">
                <BadgeCheck className="h-5 w-5" />
              </span>
            </div>

            <div className="mt-4">
              <div className="text-xs font-semibold text-brand-primary">Quick Slot Preview</div>
              <p className="mt-0.5 text-xs text-[#516678]">
                Pick a day to inspect live available timings, or proceed straight to booking.
              </p>

              {/* Next 5 days switcher */}
              <div className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-5">
                {upcomingDays.map((dayKey) => {
                  const selected = previewDate === dayKey;
                  const short = formatShortDate(dayKey);
                  return (
                    <button
                      key={dayKey}
                      type="button"
                      onClick={() => {
                        setPreviewDate(dayKey);
                        setPreviewSlot('');
                      }}
                      className={`rounded-lg border px-1.5 py-2 text-center text-[11px] font-semibold tabular-nums cursor-pointer transition ${
                        selected
                          ? 'border-brand-primary bg-brand-primary text-white'
                          : 'border-[#DCE5EE] bg-white text-[#193247] hover:border-brand-accent'
                      }`}
                    >
                      {dayKey === today ? 'Today' : short}
                    </button>
                  );
                })}
              </div>

              <div className="mt-3">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="font-medium text-[#516678]">
                    {formatDateReadable(previewDate)}
                  </span>
                  <span
                    className={`font-semibold ${
                      isDayBookable ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {clinic?.status === 'Temporarily Closed'
                      ? 'Clinic closed'
                      : previewDate === today && doctor.today === false
                        ? 'Unavailable today'
                        : workingDay(doctor.days, previewDate)
                          ? 'Consulting day'
                          : 'Off day'}
                  </span>
                </div>

                {isDayBookable ? (
                  remainingPreviewSlots.length > 0 ? (
                    <div className="grid max-h-[164px] grid-cols-2 gap-2 overflow-y-auto pr-0.5">
                      {allSlots.map((slot) => {
                        const taken = bookedSlots.has(slot);
                        const past = isSlotPast(slot);
                        const disabled = taken || past;
                        const chosen = effectiveSlot === slot && !disabled;
                        return (
                          <button
                            key={slot}
                            type="button"
                            disabled={disabled}
                            onClick={() => setPreviewSlot(slot)}
                            className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold tabular-nums transition ${
                              disabled
                                ? 'cursor-not-allowed border-[#DCE5EE] bg-brand-bg text-[#8FA1B0] line-through'
                                : chosen
                                  ? 'theme-teal-bg border-transparent text-white cursor-pointer'
                                  : 'border-[#DCE5EE] bg-white text-[#193247] cursor-pointer hover:border-brand-accent hover:bg-brand-accent-soft/50'
                            }`}
                          >
                            {chosen ? <Check className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                            {formatSlot24To12(slot)}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                      No available slots remain for this day. Please select another day above.
                    </div>
                  )
                ) : (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
                    {clinic?.status === 'Temporarily Closed'
                      ? `${clinic.name} is temporarily closed.`
                      : previewDate === today && doctor.today === false
                        ? `${doctor.name} is unavailable today. Select another day above.`
                        : `Regular consulting days: ${doctor.days}. Select an open day above.`}
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                openBooking({
                  clinicId: clinic?.id,
                  doctorId: doctor.id,
                  date: isDayBookable ? previewDate : undefined,
                  time: effectiveSlot || undefined,
                })
              }
              className="sc-btn sc-btn-primary sc-btn-lg mt-5 w-full whitespace-nowrap"
            >
              Book Appointment
            </button>

            <p className="mt-2.5 text-center text-[11px] text-[#6E8294]">
              Opens the booking workflow with {doctor.name} pre-selected.
            </p>
          </div>
        </aside>
      </div>

      {/* Other Specialists at the same clinic */}
      {peerDoctors.length > 0 && clinic && (
        <section className="mt-12 border-t border-[#DCE5EE] pt-8">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-bold text-brand-primary">
                More Specialists at {clinic.name}
              </h2>
              <p className="mt-1 text-sm text-[#516678]">
                Other active doctors practicing at {clinic.area || clinic.city}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
              className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
            >
              View all at clinic
            </button>
          </div>
          <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {peerDoctors.map((peer) => (
              <DoctorCard key={peer.id} doctor={peer} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
