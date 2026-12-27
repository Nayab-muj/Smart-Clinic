import React, { useMemo, useState } from 'react';
import { Calendar, Check, Clock, ArrowRight } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { formatSlot24To12, slotList, todayKey, workingDay } from '../utils/storage';
import { DoctorAvatar } from './DoctorAvatar';
import { HospitalIcon } from './MedicalIcons';

export const VISIT_TYPES = [
  'In-clinic Consultation',
  'Follow-up Visit',
  'Routine Check-up',
  'Second Opinion',
] as const;

function isSlotInPast(dateKey: string, slotHHMM: string): boolean {
  if (dateKey !== todayKey()) return false;
  const [hStr, mStr] = slotHHMM.split(':');
  const slotHour = parseInt(hStr, 10);
  const slotMin = parseInt(mStr, 10);
  if (Number.isNaN(slotHour) || Number.isNaN(slotMin)) return false;
  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  return slotHour * 60 + slotMin <= nowMinutes;
}

export const AppointmentPreviewCard: React.FC = () => {
  const { db, getClinic, openBooking } = useClinic();

  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => d.active !== false && getClinic(d.clinicId)?.active !== false),
    [db.doctors, getClinic]
  );

  const today = todayKey();
  const [doctorId, setDoctorId] = useState(activeDoctors[0]?.id || 'cc1');
  const [visitType, setVisitType] = useState<string>(VISIT_TYPES[0]);
  const [date, setDate] = useState(today);
  const [selectedTime, setSelectedTime] = useState('');

  const doctor = activeDoctors.find((d) => d.id === doctorId) || activeDoctors[0];
  const clinic = doctor ? getClinic(doctor.clinicId) : undefined;

  const isPastDate = Boolean(date && date < today);
  const isClinicClosed = clinic?.status === 'Temporarily Closed';
  const isDoctorOffToday = Boolean(doctor && date === today && doctor.today === false);
  const isWorking =
    doctor && date && !isPastDate && !isClinicClosed && !isDoctorOffToday
      ? workingDay(doctor.days, date)
      : false;

  const allSlots = useMemo(() => (doctor ? slotList(doctor.hours) : []), [doctor]);

  const bookedSlots = useMemo(() => {
    if (!doctor || !date) return new Set<string>();
    return new Set(
      db.appointments
        .filter((a) => a.doctorId === doctor.id && a.date === date && a.status !== 'Cancelled')
        .map((a) => a.time)
    );
  }, [db.appointments, doctor, date]);

  const slotStates = useMemo(
    () =>
      allSlots.map((slot) => {
        const booked = bookedSlots.has(slot);
        const past = isSlotInPast(date, slot);
        return { slot, booked, past, unavailable: booked || past };
      }),
    [allSlots, bookedSlots, date]
  );

  const availableSlots = slotStates.filter((s) => !s.unavailable);
  const effectiveTime =
    selectedTime && availableSlots.some((s) => s.slot === selectedTime)
      ? selectedTime
      : availableSlots[0]?.slot || '';

  const handleDoctorChange = (nextId: string) => {
    setDoctorId(nextId);
    setSelectedTime('');
  };

  const handleDateChange = (nextDate: string) => {
    setDate(nextDate);
    setSelectedTime('');
  };

  const canContinue = Boolean(doctor && date && !isPastDate && isWorking && effectiveTime);

  return (
    <div className="sc-card-elevated p-5 text-[#193247] sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-[#DCE5EE] pb-3.5">
        <div>
          <h2 className="font-display text-base font-bold text-brand-primary">
            Appointment Preview
          </h2>
          <p className="text-xs text-[#516678]">Choose doctor, visit type, date & time slot</p>
        </div>
        <span className="sc-icon-tile h-9 w-9 shrink-0">
          <Calendar className="h-4 w-4" />
        </span>
      </div>

      {doctor ? (
        <div className="mt-4 space-y-4">
          {/* Doctor summary card with realistic photo */}
          <div className="sc-card-soft flex items-center gap-3.5 p-3">
            <DoctorAvatar doctor={doctor} size="lg" className="h-16 w-16 rounded-xl" />
            <div className="min-w-0 flex-1">
              <div className="truncate font-display text-sm font-bold text-brand-primary">
                {doctor.name}
              </div>
              <div className="truncate text-xs font-semibold theme-teal-text">
                {doctor.specialty}
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-[#516678]">
                <HospitalIcon className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                <span className="truncate">{clinic?.name || 'Smart Clinic'}</span>
              </div>
              <div className="mt-1 text-[11px] font-medium text-[#6E8294] tabular-nums">
                Fee {doctor.fee} · {doctor.days}
              </div>
            </div>
          </div>

          {/* Doctor dropdown */}
          <div>
            <label htmlFor="preview-doctor" className="sc-label">
              Doctor
            </label>
            <select
              id="preview-doctor"
              value={doctor.id}
              onChange={(e) => handleDoctorChange(e.target.value)}
              className="sc-select text-xs font-medium"
            >
              {activeDoctors.map((d) => {
                const docClinic = getClinic(d.clinicId);
                return (
                  <option key={d.id} value={d.id}>
                    {d.name} — {d.specialty} ({docClinic?.area || docClinic?.city || 'Clinic'})
                  </option>
                );
              })}
            </select>
          </div>

          {/* Visit type & Date picker */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="preview-visit-type" className="sc-label">
                Visit type
              </label>
              <select
                id="preview-visit-type"
                value={visitType}
                onChange={(e) => setVisitType(e.target.value)}
                className="sc-select text-xs font-medium"
              >
                {VISIT_TYPES.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="preview-date" className="sc-label">
                Date
              </label>
              <input
                id="preview-date"
                type="date"
                min={today}
                value={date}
                onChange={(e) => handleDateChange(e.target.value)}
                className="sc-input text-xs font-medium tabular-nums"
              />
            </div>
          </div>

          {/* Available time slots */}
          <div>
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-brand-primary">Available time slots</span>
              {isPastDate ? (
                <span className="font-semibold text-rose-700">Past date disabled</span>
              ) : isClinicClosed ? (
                <span className="font-semibold text-rose-700">Clinic temporarily closed</span>
              ) : isDoctorOffToday ? (
                <span className="font-medium text-amber-700">Unavailable today</span>
              ) : isWorking ? (
                <span className="font-medium text-emerald-700 tabular-nums">
                  {availableSlots.length} open · {doctor.hours}
                </span>
              ) : (
                <span className="font-medium text-amber-700">Closed ({doctor.days})</span>
              )}
            </div>

            {isPastDate ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                Past dates cannot be booked. Please select today or an upcoming date.
              </p>
            ) : isClinicClosed ? (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800">
                {clinic?.name} is currently temporarily closed for bookings.
              </p>
            ) : isDoctorOffToday ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                {doctor.name} is unavailable today. Select an upcoming date ({doctor.days}).
              </p>
            ) : !isWorking ? (
              <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
                {doctor.name} does not consult on this day. Regular days: {doctor.days}.
              </p>
            ) : (
              <div className="grid max-h-[132px] grid-cols-3 gap-2 overflow-y-auto pr-0.5 sm:grid-cols-3">
                {slotStates.map(({ slot, booked, past, unavailable }) => {
                  const selected = effectiveTime === slot && !unavailable;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={unavailable}
                      onClick={() => setSelectedTime(slot)}
                      title={
                        booked
                          ? 'Already booked'
                          : past
                            ? 'Time has already passed today'
                            : `Select ${formatSlot24To12(slot)}`
                      }
                      className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-[11px] font-semibold tabular-nums transition ${
                        unavailable
                          ? 'cursor-not-allowed border-[#DCE5EE] bg-brand-bg text-[#8FA1B0] line-through'
                          : selected
                            ? 'theme-teal-bg border-transparent text-white shadow-[0_3px_10px_rgba(13,155,145,0.34)] cursor-pointer'
                            : 'border-[#DCE5EE] bg-white text-[#193247] cursor-pointer hover:border-brand-accent hover:bg-brand-accent-soft/55'
                      }`}
                    >
                      {selected ? <Check className="h-3 w-3" strokeWidth={2.5} /> : <Clock className="h-3 w-3" />}
                      {formatSlot24To12(slot)}
                    </button>
                  );
                })}
              </div>
            )}

            {!isPastDate && isWorking && availableSlots.length === 0 && (
              <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                No remaining slots on this date. Please pick another day.
              </p>
            )}
          </div>

          {/* Continue CTA */}
          <button
            type="button"
            disabled={!canContinue}
            onClick={() =>
              openBooking({
                doctorId: doctor.id,
                visitType,
                date,
                time: effectiveTime,
              })
            }
            className="sc-btn sc-btn-navy sc-btn-lg w-full"
          >
            Continue to Booking
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <p className="mt-4 text-sm text-[#516678]">No active doctors are available right now.</p>
      )}
    </div>
  );
};
