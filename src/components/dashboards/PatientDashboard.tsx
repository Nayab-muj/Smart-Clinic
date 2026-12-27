import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  ArrowRight,
  Save,
  CheckCircle2,
  MapPin,
  UserRound,
  ExternalLink,
  Hospital,
  Stethoscope,
} from 'lucide-react';
import { DashboardTab } from '../../types/clinic';
import { useClinic } from '../../context/ClinicContext';
import { todayKey } from '../../utils/storage';
import {
  AppointmentScopeFilter,
  filterAppointmentsByScope,
} from '../../utils/appointmentFilters';
import { AppointmentFilterBar } from '../AppointmentFilterBar';
import { AppointmentTable } from '../AppointmentTable';
import { DoctorAvatar } from '../DoctorAvatar';
import { StatCard } from './StatCard';
import { SmartCalendar } from '../SmartCalendar';

export const PatientDashboard: React.FC<{ tab: DashboardTab }> = ({ tab }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    openBooking,
    updatePatientProfile,
    setActiveTab,
    navigate,
    notify,
  } = useClinic();
  const today = todayKey();

  // Strictly scoped to this patient's actual appointment records
  const mine = useMemo(
    () =>
      db.appointments
        .filter((a) => a.patientId === me?.id)
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [db.appointments, me?.id]
  );

  // Calculated Overview counts
  const upcomingAppointments = useMemo(
    () =>
      mine.filter(
        (a) => (a.status === 'Pending' || a.status === 'Accepted') && a.date >= today
      ),
    [mine, today]
  );
  const pendingAppointments = useMemo(
    () => mine.filter((a) => a.status === 'Pending'),
    [mine]
  );
  const completedAppointments = useMemo(
    () => mine.filter((a) => a.status === 'Completed'),
    [mine]
  );

  // Previously booked doctors with visit count
  const prevDoctors = useMemo(() => {
    const counts = new Map<string, number>();
    mine.forEach((a) => {
      counts.set(a.doctorId, (counts.get(a.doctorId) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([id, visits]) => {
        const doctor = getDoctor(id);
        return doctor ? { doctor, visits } : null;
      })
      .filter(
        (x): x is { doctor: NonNullable<ReturnType<typeof getDoctor>>; visits: number } =>
          Boolean(x)
      );
  }, [mine, getDoctor]);

  // Previously booked clinics with visit count
  const prevClinics = useMemo(() => {
    const counts = new Map<string, number>();
    mine.forEach((a) => {
      counts.set(a.clinicId, (counts.get(a.clinicId) || 0) + 1);
    });
    return Array.from(counts.entries())
      .map(([id, visits]) => {
        const clinic = getClinic(id);
        return clinic ? { clinic, visits } : null;
      })
      .filter(
        (x): x is { clinic: NonNullable<ReturnType<typeof getClinic>>; visits: number } =>
          Boolean(x)
      );
  }, [mine, getClinic]);

  // Unified My Appointments / History filters
  const [apptQuery, setApptQuery] = useState('');
  const [apptScope, setApptScope] = useState<AppointmentScopeFilter>('all');
  const [apptCustomStart, setApptCustomStart] = useState('');
  const [apptCustomEnd, setApptCustomEnd] = useState('');

  // My Profile editable form state
  const [pName, setPName] = useState(me?.name || '');
  const [pAge, setPAge] = useState(me?.age || '');
  const [pGender, setPGender] = useState(me?.gender || 'Female');
  const [pPhone, setPPhone] = useState(me?.phone || '');
  const [pEmail, setPEmail] = useState(me?.email || '');
  const [pError, setPError] = useState('');
  const [pSavedAt, setPSavedAt] = useState<string | null>(null);

  const filteredAppointments = useMemo(() => {
    const q = apptQuery.trim().toLowerCase();
    const scoped = filterAppointmentsByScope(
      mine,
      apptScope,
      apptCustomStart,
      apptCustomEnd,
      today
    );
    return scoped.filter((a) => {
      if (!q) return true;
      const doc = getDoctor(a.doctorId);
      const clinic = getClinic(a.clinicId);
      return (
        a.id.toLowerCase().includes(q) ||
        String(a.token).includes(q) ||
        (doc?.name.toLowerCase().includes(q) ?? false) ||
        (clinic?.name.toLowerCase().includes(q) ?? false) ||
        (a.visitType?.toLowerCase().includes(q) ?? false) ||
        a.date.includes(q)
      );
    });
  }, [mine, apptScope, apptCustomStart, apptCustomEnd, apptQuery, today, getDoctor, getClinic]);

  if (!me) return null;

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim()) {
      setPError('Full name is required.');
      return;
    }
    const ageNum = Number(pAge);
    if (pAge.trim() && (Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120)) {
      setPError('Please enter a valid age between 0 and 120.');
      return;
    }
    if (!/^\d{8,15}$/.test(pPhone.replace(/\D/g, ''))) {
      setPError('Please enter a valid contact number (8–15 digits).');
      return;
    }
    if (pEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(pEmail.trim())) {
      setPError('Please enter a valid email address.');
      return;
    }
    setPError('');
    updatePatientProfile(me.id, {
      name: pName,
      age: pAge.trim() ? String(Math.round(ageNum)) : '',
      gender: pGender,
      phone: pPhone,
      email: pEmail,
    });
    setPSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    notify('Your profile changes will pre-fill future bookings.', 'info');
  };

  if (tab === 'My Calendar') {
    return (
      <SmartCalendar
        role="Patient"
        appointments={mine}
        title="My Calendar"
        subtitle="Your appointments with doctor, clinic, date, time, token number, and printable appointment slip."
      />
    );
  }

  // TAB: MY APPOINTMENTS (Unified active + historical records with filters)
  if (tab === 'My Appointments' || tab === 'Appointments' || tab === 'History') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">My Appointments</h2>
            <p className="text-xs text-[#516678]">
              View today&apos;s, upcoming, completed, cancelled, and past appointments in one place.
            </p>
          </div>
          <button type="button" onClick={() => openBooking()} className="sc-btn sc-btn-primary">
            <CalendarPlus className="h-4 w-4" />
            Book Appointment
          </button>
        </div>

        <AppointmentFilterBar
          query={apptQuery}
          onQueryChange={setApptQuery}
          queryPlaceholder="Search doctor, clinic, ID, or token..."
          scope={apptScope}
          onScopeChange={setApptScope}
          customStart={apptCustomStart}
          customEnd={apptCustomEnd}
          onCustomStartChange={setApptCustomStart}
          onCustomEndChange={setApptCustomEnd}
          resultCount={filteredAppointments.length}
        />

        <AppointmentTable
          appointments={filteredAppointments}
          role="Patient"
          emptyMessage="No appointments match your selected filters."
          emptyActionLabel="Find a Doctor"
          onEmptyAction={() => navigate('doctors')}
        />
      </div>
    );
  }

  // TAB: MY PROFILE
  if (tab === 'My Profile' || tab === 'My profile') {
    return (
      <form onSubmit={handleSaveProfile} noValidate className="max-w-2xl space-y-5">
        <div className="sc-card p-6">
          <div className="flex items-center gap-3 border-b border-[#DCE5EE] pb-4">
            <span className="sc-icon-tile h-11 w-11 shrink-0">
              <UserRound className="h-6 w-6" strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">My Profile</h2>
              <p className="text-xs text-[#516678]">
                Saved details automatically pre-fill future appointment bookings.
              </p>
            </div>
          </div>

          {pError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
            >
              {pError}
            </div>
          )}

          {pSavedAt && !pError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-4 py-2.5 text-xs font-semibold text-brand-accent">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Profile saved at {pSavedAt}.
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="patient-prof-name" className="sc-label">
                Full name *
              </label>
              <input
                id="patient-prof-name"
                type="text"
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="patient-prof-age" className="sc-label">
                Age
              </label>
              <input
                id="patient-prof-age"
                type="number"
                min={0}
                max={120}
                value={pAge}
                onChange={(e) => setPAge(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="patient-prof-gender" className="sc-label">
                Gender
              </label>
              <select
                id="patient-prof-gender"
                value={pGender}
                onChange={(e) => setPGender(e.target.value)}
                className="sc-select"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="patient-prof-phone" className="sc-label">
                Contact number *
              </label>
              <input
                id="patient-prof-phone"
                type="tel"
                value={pPhone}
                onChange={(e) => setPPhone(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="patient-prof-email" className="sc-label">
                Email
              </label>
              <input
                id="patient-prof-email"
                type="email"
                value={pEmail}
                onChange={(e) => setPEmail(e.target.value)}
                className="sc-input"
              />
            </div>
          </div>
        </div>

        <button type="submit" className="sc-btn sc-btn-primary">
          <Save className="h-4 w-4" />
          Save Profile
        </button>
      </form>
    );
  }

  // TAB: OVERVIEW (concise: 4 KPI cards + quick actions + previously visited cards)
  return (
    <div className="space-y-6">
      {/* Welcome bar & Quick Actions */}
      <div className="sc-card flex flex-wrap items-center justify-between gap-4 p-5">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-primary">Welcome, {me.name}</h2>
          <p className="mt-0.5 text-xs text-[#516678]">
            {me.age ? `${me.age} yrs · ` : ''}
            {me.gender ? `${me.gender} · ` : ''}
            {me.phone || 'Local patient profile'}
            {me.email ? ` · ${me.email}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('doctors')}
            className="sc-btn sc-btn-secondary sc-btn-sm"
          >
            <Stethoscope className="h-4 w-4 text-brand-accent" strokeWidth={1.9} />
            Find Doctors
          </button>
          <button
            type="button"
            onClick={() => openBooking()}
            className="sc-btn sc-btn-primary sc-btn-sm"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            Book Appointment
          </button>
        </div>
      </div>

      {/* 4 EXACT REQUESTED OVERVIEW CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Appointments" value={mine.length} hint="All recorded bookings" />
        <StatCard
          label="Upcoming Appointments"
          value={upcomingAppointments.length}
          tone="teal"
          hint="Today & future active"
        />
        <StatCard
          label="Pending Requests"
          value={pendingAppointments.length}
          tone="amber"
          hint="Awaiting confirmation"
        />
        <StatCard
          label="Completed Appointments"
          value={completedAppointments.length}
          tone="emerald"
          hint="Finished visits"
        />
      </div>

      {/* Quick Navigation Links */}
      <div className="grid gap-4 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => setActiveTab('My Appointments')}
          className="sc-card flex items-center justify-between p-4 text-left cursor-pointer transition hover:border-brand-accent"
        >
          <div>
            <div className="font-display text-sm font-bold text-brand-primary">
              My Appointments &amp; History
            </div>
            <p className="mt-0.5 text-xs text-[#516678]">
              Filter by Today, Upcoming, Pending, Accepted, Completed, Cancelled, Previous Week, or
              Date Range.
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand-accent" />
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('My Calendar')}
          className="sc-card flex items-center justify-between p-4 text-left cursor-pointer transition hover:border-brand-accent"
        >
          <div>
            <div className="font-display text-sm font-bold text-brand-primary">
              Open My Calendar
            </div>
            <p className="mt-0.5 text-xs text-[#516678]">
              View your Day, Week, and Month schedule with tokens and printable slips.
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-brand-accent" />
        </button>
      </div>

      {/* Previously Booked Doctors */}
      {prevDoctors.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-brand-primary">
              Previously Booked Doctors
            </h2>
            <button
              type="button"
              onClick={() => navigate('doctors')}
              className="text-xs font-semibold theme-teal-text cursor-pointer hover:underline"
            >
              Browse more doctors
            </button>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {prevDoctors.map(({ doctor: doc, visits }) => {
              const clinic = getClinic(doc.clinicId);
              return (
                <div
                  key={doc.id}
                  className="sc-card sc-card-hover flex items-center justify-between gap-3 p-4"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <DoctorAvatar doctor={doc} size="sm" />
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate('doctor-detail', { doctorId: doc.id })}
                        className="truncate text-left text-sm font-bold text-brand-primary cursor-pointer hover:text-brand-accent"
                      >
                        {doc.name}
                      </button>
                      <div className="truncate text-xs text-[#516678]">
                        {doc.specialty} · {clinic?.name}
                      </div>
                      <div className="text-[11px] text-[#6E8294] tabular-nums">
                        {visits} {visits === 1 ? 'visit' : 'visits'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => openBooking({ doctorId: doc.id })}
                    className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
                  >
                    Rebook
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Previously Booked Clinics */}
      {prevClinics.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-brand-primary">
              Previously Booked Clinics
            </h2>
            <button
              type="button"
              onClick={() => navigate('clinics')}
              className="text-xs font-semibold theme-teal-text cursor-pointer hover:underline"
            >
              Explore clinics
            </button>
          </div>
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {prevClinics.map(({ clinic, visits }) => (
              <div
                key={clinic.id}
                className="sc-card sc-card-hover flex items-center justify-between gap-3 p-4"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="sc-icon-tile-navy h-10 w-10 shrink-0">
                    <Hospital className="h-5 w-5" strokeWidth={1.9} />
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-brand-primary">{clinic.name}</div>
                    <div className="flex items-center gap-1 truncate text-xs text-[#516678]">
                      <MapPin className="h-3 w-3 shrink-0 text-brand-accent" />
                      <span className="truncate">{clinic.area || clinic.city}</span>
                    </div>
                    <div className="text-[11px] text-[#6E8294] tabular-nums">
                      {visits} {visits === 1 ? 'booking' : 'bookings'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
                  className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
                >
                  <ExternalLink className="h-3 w-3" />
                  View
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
