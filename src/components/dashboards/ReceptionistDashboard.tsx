import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle,
  XCircle,
  Eye,
  Search,
  Save,
  UserPlus,
  CheckCircle2,
  CalendarCheck,
  Phone,
  ArrowRight,
  Clock,
  Hospital,
  Headset,
  Receipt,
} from 'lucide-react';
import { Appointment, DashboardTab } from '../../types/clinic';
import { useClinic } from '../../context/ClinicContext';
import {
  acceptedLastWeek,
  formatShortDate,
  formatSlot24To12,
  formatToken,
  hasAvailableSlotToday,
  previousWeek,
  todayKey,
} from '../../utils/storage';
import { formatRemainingDeadline, isDeadlineExpired } from '../../utils/payments';
import { AppointmentFilterBar } from '../AppointmentFilterBar';
import {
  AppointmentScopeFilter,
  filterAppointmentsByScope,
} from '../../utils/appointmentFilters';
import { AppointmentTable } from '../AppointmentTable';
import { DoctorAvatar } from '../DoctorAvatar';
import { StatusBadge } from '../StatusBadge';
import { PaymentStatusBadge } from '../PaymentStatusBadge';
import { WalkInModal } from '../WalkInModal';
import { Modal } from '../Modal';
import { StatCard } from './StatCard';
import { SmartCalendar } from '../SmartCalendar';

export const ReceptionistDashboard: React.FC<{ tab: DashboardTab }> = ({ tab }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    getActiveDoctors,
    getPaymentForAppointment,
    updateAppointmentStatus,
    saveClinic,
    openClinicWorkspace,
    openReceipt,
    navigate,
    notify,
  } = useClinic();

  const clinic = me?.clinicId ? getClinic(me.clinicId) : undefined;
  const clinicDoctors = useMemo(
    () => (clinic ? getActiveDoctors(clinic.id) : []),
    [clinic, getActiveDoctors]
  );

  const clinicAppointments = useMemo(
    () =>
      clinic
        ? db.appointments
            .filter((a) => a.clinicId === clinic.id)
            .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
        : [],
    [db.appointments, clinic]
  );

  const today = todayKey();
  const [prevStart, prevEnd] = previousWeek();

  // Calculated live counts
  const pending = useMemo(
    () => clinicAppointments.filter((a) => a.status === 'Pending'),
    [clinicAppointments]
  );
  const accepted = useMemo(
    () => clinicAppointments.filter((a) => a.status === 'Accepted'),
    [clinicAppointments]
  );
  const todaysAppointments = useMemo(
    () => clinicAppointments.filter((a) => a.date === today),
    [clinicAppointments, today]
  );
  const cancelled = useMemo(
    () => clinicAppointments.filter((a) => a.status === 'Cancelled'),
    [clinicAppointments]
  );
  const lastWeekAccepted = useMemo(
    () => clinicAppointments.filter((a) => acceptedLastWeek(a, prevStart, prevEnd)),
    [clinicAppointments, prevStart, prevEnd]
  );
  const historyRecords = useMemo(
    () => clinicAppointments.filter((a) => a.status === 'Completed' || a.status === 'Cancelled'),
    [clinicAppointments]
  );

  // Decline modal state (optional reason, sets status to Cancelled)
  const [declineTarget, setDeclineTarget] = useState<Appointment | null>(null);
  const [declineReason, setDeclineReason] = useState('');

  // Walk-in modal state
  const [walkInOpen, setWalkInOpen] = useState(false);

  // Unified Appointments / History filter state
  const [apptQuery, setApptQuery] = useState('');
  const [apptScope, setApptScope] = useState<AppointmentScopeFilter>('all');
  const [apptCustomStart, setApptCustomStart] = useState('');
  const [apptCustomEnd, setApptCustomEnd] = useState('');
  const [apptDoctorFilter, setApptDoctorFilter] = useState('All');
  const [patientQuery, setPatientQuery] = useState('');

  // Profile form state
  const [profName, setProfName] = useState(clinic?.receptionistName || me?.name || '');
  const [profPhone, setProfPhone] = useState(clinic?.receptionistPhone || me?.phone || '');

  useEffect(() => {
    setProfName(clinic?.receptionistName || me?.name || '');
    setProfPhone(clinic?.receptionistPhone || me?.phone || '');
  }, [clinic, me]);

  if (!clinic) {
    return (
      <div className="sc-card p-6 text-center">
        <p className="font-display text-base font-bold text-brand-primary">No clinic assigned</p>
        <p className="mt-1 text-sm text-[#516678]">
          This Receptionist account is not linked to an active clinic.
        </p>
      </div>
    );
  }

  const handleAccept = (appt: Appointment) => {
    const res = updateAppointmentStatus(
      appt.id,
      'Accepted',
      'Receptionist',
      `Accepted by ${me?.name || 'Receptionist'}`
    );
    if (res.ok) {
      const doc = getDoctor(appt.doctorId);
      notify(
        `Accepted ${appt.id} with Token ${formatToken(res.appointment.token)}. Synced to Patient, ${doc?.name || 'Doctor'}, and Clinic Head dashboards.`,
        'success'
      );
    } else {
      notify(res.error, 'error');
    }
  };

  const handleConfirmDecline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    const note = declineReason.trim() || 'Declined by Receptionist';
    const res = updateAppointmentStatus(declineTarget.id, 'Cancelled', 'Receptionist', note);
    if (res.ok) {
      setDeclineTarget(null);
      setDeclineReason('');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!profName.trim()) {
      notify('Receptionist name cannot be empty.', 'error');
      return;
    }
    saveClinic({
      ...clinic,
      receptionist: true,
      receptionistName: profName.trim(),
      receptionistPhone: profPhone.trim(),
    });
  };

  // Dedicated New Requests Table showing exact requested columns
  const renderNewRequestsTable = (items: Appointment[]) => {
    if (items.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center text-sm text-[#516678]">
          No pending appointment requests right now. New bookings appear here automatically.
        </div>
      );
    }

    return (
      <div className="space-y-3 md:space-y-0">
        {/* Mobile Cards (320px-767px) */}
        <div className="space-y-3 md:hidden">
          {items.map((a) => {
            const doc = getDoctor(a.doctorId);
            const payment = getPaymentForAppointment(a.id);
            const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
            const expired = isDeadlineExpired(a.confirmationDeadlineAt);
            return (
              <article key={`rec-mob-${a.id}`} className="sc-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF3F7] pb-2.5">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-brand-primary">{a.patientName}</div>
                    <div className="mt-0.5 text-[11px] font-mono text-[#6E8294] tabular-nums">
                      {a.id} · {a.token > 0 ? `Token ${formatToken(a.token)}` : 'Token pending'}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <StatusBadge status={a.status} />
                    <PaymentStatusBadge status={paymentStatus} />
                  </div>
                </div>

                <div className="mt-2.5 space-y-1 text-xs text-[#193247]">
                  <div className="font-medium text-brand-primary">
                    {doc?.name || 'Doctor'}
                    {doc?.specialty ? ` · ${doc.specialty}` : ''}
                  </div>
                  <div className="tabular-nums text-[#516678]">
                    {formatShortDate(a.date)} · {formatSlot24To12(a.time)} · {a.mobile}
                  </div>
                  {a.confirmationDeadlineAt && paymentStatus === 'Paid' && (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                      <Clock className="h-3 w-3" />
                      {formatRemainingDeadline(a.confirmationDeadlineAt)}
                    </div>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EEF3F7] pt-3">
                  <button
                    type="button"
                    disabled={expired}
                    onClick={() => handleAccept(a)}
                    className={`sc-btn sc-btn-sm ${
                      expired
                        ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                        : 'bg-emerald-600 text-white hover:bg-emerald-700'
                    }`}
                  >
                    <CheckCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                    Accept
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDeclineTarget(a);
                      setDeclineReason('');
                    }}
                    className="sc-btn sc-btn-danger sc-btn-sm"
                  >
                    <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                    Decline
                  </button>
                  <button
                    type="button"
                    onClick={() => openReceipt(a.id)}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    Receipt
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('appointment-detail', { appointmentId: a.id })}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Details
                  </button>
                </div>
              </article>
            );
          })}
        </div>

        {/* Desktop Table */}
        <div className="sc-card hidden overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Doctor Name</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Contact</th>
                  <th className="px-4 py-3">Status / Payment</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {items.map((a) => {
                  const doc = getDoctor(a.doctorId);
                  const payment = getPaymentForAppointment(a.id);
                  const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
                  const expired = isDeadlineExpired(a.confirmationDeadlineAt);
                  return (
                    <tr key={a.id} className="transition hover:bg-brand-bg/75">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-primary">{a.patientName}</div>
                        <div className="text-[11px] font-mono text-[#6E8294] tabular-nums">
                          {a.id} · {a.token > 0 ? `Token ${formatToken(a.token)}` : 'Token pending'}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-brand-primary">{doc?.name || 'Doctor'}</div>
                        <div className="text-[11px] text-[#516678]">{doc?.specialty || ''}</div>
                      </td>
                      <td className="px-4 py-3 text-[#193247] tabular-nums whitespace-nowrap">
                        <div>{formatShortDate(a.date)}</div>
                        <div className="text-xs text-[#516678]">{formatSlot24To12(a.time)}</div>
                      </td>
                      <td className="px-4 py-3 text-[#193247] tabular-nums whitespace-nowrap">
                        {a.mobile}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge status={a.status} />
                          <PaymentStatusBadge status={paymentStatus} />
                        </div>
                        {a.confirmationDeadlineAt && paymentStatus === 'Paid' && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                            <Clock className="h-3 w-3" />
                            {formatRemainingDeadline(a.confirmationDeadlineAt)}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            disabled={expired}
                            onClick={() => handleAccept(a)}
                            className={`sc-btn sc-btn-sm ${
                              expired
                                ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                            }`}
                          >
                            <CheckCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                            Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setDeclineTarget(a);
                              setDeclineReason('');
                            }}
                            className="sc-btn sc-btn-danger sc-btn-sm"
                          >
                            <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                            Decline
                          </button>
                          <button
                            type="button"
                            onClick={() => openReceipt(a.id)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            Receipt
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('appointment-detail', { appointmentId: a.id })}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Details
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const renderSharedModals = () => (
    <>
      {declineTarget && (
        <Modal
          title="Decline Appointment Request"
          subtitle={`Declining marks ${declineTarget.id} for ${declineTarget.patientName} as Cancelled.`}
          size="sm"
          onClose={() => {
            setDeclineTarget(null);
            setDeclineReason('');
          }}
        >
          <form onSubmit={handleConfirmDecline} className="space-y-4">
            <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5 text-xs text-[#193247]">
              <div className="font-bold text-brand-primary">{declineTarget.patientName}</div>
              <div className="mt-1 tabular-nums">
                {getDoctor(declineTarget.doctorId)?.name || 'Doctor'} ·{' '}
                {formatShortDate(declineTarget.date)} at {formatSlot24To12(declineTarget.time)}
              </div>
            </div>
            <div>
              <label htmlFor="decline-reason-input" className="sc-label">
                Reason for declining (optional)
              </label>
              <textarea
                id="decline-reason-input"
                rows={3}
                value={declineReason}
                onChange={(e) => setDeclineReason(e.target.value)}
                placeholder="e.g., Doctor unavailable in selected slot, please reschedule."
                className="sc-textarea"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeclineTarget(null);
                  setDeclineReason('');
                }}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Cancel
              </button>
              <button type="submit" className="sc-btn sc-btn-danger-solid sc-btn-sm">
                Confirm Decline
              </button>
            </div>
          </form>
        </Modal>
      )}

      {walkInOpen && (
        <WalkInModal
          clinic={clinic}
          doctors={clinicDoctors}
          actorName={me?.name || 'Receptionist'}
          onClose={() => setWalkInOpen(false)}
        />
      )}
    </>
  );

  if (tab === 'My Calendar' || tab === 'Clinic Calendar') {
    return (
      <>
        <SmartCalendar
          role="Receptionist"
          appointments={clinicAppointments}
          title="My Calendar"
          subtitle={`Requests and appointments for ${clinic.name}. Click any pending request to accept or decline.`}
          onAcceptAppointment={handleAccept}
          onDeclineAppointment={(appt) => {
            setDeclineTarget(appt);
            setDeclineReason('');
          }}
        />
        {renderSharedModals()}
      </>
    );
  }

  // TAB: APPOINTMENT REQUESTS (New pending queue)
  if (tab === 'Appointment Requests' || tab === 'New Requests') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Appointment Requests ({pending.length})
            </h2>
            <p className="text-xs text-[#516678]">
              Accepting a request assigns a token and sends it straight to the selected doctor&apos;s
              dashboard and calendar.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="sc-btn sc-btn-primary sc-btn-sm"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Walk-in
          </button>
        </div>
        {renderNewRequestsTable(pending)}
        {renderSharedModals()}
      </div>
    );
  }

  // TAB: APPOINTMENTS (Unified Today, Upcoming, Accepted, Completed, Cancelled, Previous Week, Custom Date Range)
  if (
    tab === 'Appointments' ||
    tab === "Today's Appointments" ||
    tab === 'Accepted Appointments' ||
    tab === 'History'
  ) {
    const q = apptQuery.trim().toLowerCase();
    const scoped = filterAppointmentsByScope(
      clinicAppointments,
      apptScope,
      apptCustomStart,
      apptCustomEnd,
      today
    );
    const filteredAppointments = scoped.filter((a) => {
      if (apptDoctorFilter !== 'All' && a.doctorId !== apptDoctorFilter) return false;
      if (!q) return true;
      const doc = getDoctor(a.doctorId);
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.mobile.includes(q) ||
        a.id.toLowerCase().includes(q) ||
        String(a.token).includes(q) ||
        (doc?.name.toLowerCase().includes(q) ?? false)
      );
    });

    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Appointments &amp; History ({filteredAppointments.length})
            </h2>
            <p className="text-xs text-[#516678]">
              Manage active visits and filter historical records without duplicates.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setWalkInOpen(true)}
            className="sc-btn sc-btn-primary sc-btn-sm"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Register Walk-in
          </button>
        </div>

        <AppointmentFilterBar
          query={apptQuery}
          onQueryChange={setApptQuery}
          queryPlaceholder="Search patient, mobile, doctor, or token..."
          scope={apptScope}
          onScopeChange={setApptScope}
          customStart={apptCustomStart}
          customEnd={apptCustomEnd}
          onCustomStartChange={setApptCustomStart}
          onCustomEndChange={setApptCustomEnd}
          extraActiveCount={apptDoctorFilter !== 'All' ? 1 : 0}
          onClearAll={() => setApptDoctorFilter('All')}
          resultCount={filteredAppointments.length}
          extraFilters={
            clinicDoctors.length > 1 ? (
              <select
                value={apptDoctorFilter}
                onChange={(e) => setApptDoctorFilter(e.target.value)}
                aria-label="Filter by doctor"
                className="sc-select w-full sm:w-auto"
              >
                <option value="All">All Doctors</option>
                {clinicDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        />

        <AppointmentTable
          appointments={filteredAppointments}
          role="Receptionist"
          emptyMessage="No clinic appointments match your selected filters."
        />
        {renderSharedModals()}
      </div>
    );
  }

  // TAB: PATIENT SEARCH
  if (tab === 'Patient Search') {
    const q = patientQuery.trim().toLowerCase();
    const patientGroups = Array.from(
      clinicAppointments.reduce<
        Map<
          string,
          {
            key: string;
            name: string;
            mobile: string;
            age: string;
            gender: string;
            visits: Appointment[];
          }
        >
      >((map, a) => {
        const key = `${a.patientName.toLowerCase()}-${a.mobile}`;
        const existing = map.get(key);
        if (existing) {
          existing.visits.push(a);
        } else {
          map.set(key, {
            key,
            name: a.patientName,
            mobile: a.mobile,
            age: a.age,
            gender: a.gender,
            visits: [a],
          });
        }
        return map;
      }, new Map()).values()
    ).filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.mobile.toLowerCase().includes(q) ||
        p.visits.some(
          (v) =>
            String(v.token).includes(q) ||
            (getDoctor(v.doctorId)?.name.toLowerCase().includes(q) ?? false)
        )
      );
    });

    return (
      <div className="space-y-5">
        <div className="sc-card p-5">
          <h2 className="font-display text-base font-bold text-brand-primary">Patient Search</h2>
          <p className="mt-0.5 text-xs text-[#516678]">
            Find patients across {clinic.name} by name, mobile number, token, or doctor.
          </p>
          <div className="relative mt-4 max-w-lg">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              type="text"
              value={patientQuery}
              onChange={(e) => setPatientQuery(e.target.value)}
              placeholder="Search patient name, phone number, or token..."
              className="sc-input pl-11 pr-3"
            />
          </div>
        </div>

        {patientGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center text-sm text-[#516678]">
            No patients found matching “{patientQuery}”.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {patientGroups.map((p) => {
              const latest = p.visits[0];
              const latestDoc = getDoctor(latest.doctorId);
              return (
                <div key={p.key} className="sc-card p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-brand-primary">{p.name}</h3>
                      <p className="mt-0.5 text-xs text-[#516678] tabular-nums">
                        {p.age}y · {p.gender} ·{' '}
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3 w-3 text-brand-accent" />
                          {p.mobile}
                        </span>
                      </p>
                    </div>
                    <span className="rounded-md border border-[#DCE5EE] bg-brand-bg px-2 py-0.5 text-xs font-semibold text-brand-primary tabular-nums">
                      {p.visits.length} {p.visits.length === 1 ? 'visit' : 'visits'}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE5EE] pt-3 text-xs">
                    <div>
                      <div className="font-semibold text-brand-primary">
                        Latest: {formatShortDate(latest.date)} · {formatSlot24To12(latest.time)}
                      </div>
                      <div className="text-[#516678]">
                        {latestDoc?.name || 'Doctor'} ·{' '}
                        {latest.token > 0 ? `Token ${formatToken(latest.token)}` : latest.id}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={latest.status} />
                      <button
                        type="button"
                        onClick={() => navigate('appointment-detail', { appointmentId: latest.id })}
                        className="sc-btn sc-btn-secondary sc-btn-sm"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {renderSharedModals()}
      </div>
    );
  }

  // TAB: DOCTOR AVAILABILITY
  if (tab === 'Doctor Availability') {
    return (
      <div className="space-y-4">
        <div>
          <h2 className="font-display text-lg font-bold text-brand-primary">
            Doctor Availability — {clinic.name}
          </h2>
          <p className="text-xs text-[#516678]">
            Live consultation schedule and today&apos;s queue count for active doctors.
          </p>
        </div>

        {clinicDoctors.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center text-sm text-[#516678]">
            No active doctors assigned to this clinic yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {clinicDoctors.map((doc) => {
              const docTodayCount = todaysAppointments.filter(
                (a) => a.doctorId === doc.id && a.status !== 'Cancelled'
              ).length;
              return (
                <div key={doc.id} className="sc-card p-5">
                  <div className="flex items-start gap-3">
                    <DoctorAvatar doctor={doc} size="md" />
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-display text-sm font-bold text-brand-primary">
                        {doc.name}
                      </h3>
                      <p className="text-xs font-semibold theme-teal-text">{doc.specialty}</p>
                      <span
                        className={`mt-1.5 inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          doc.today
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : 'border-[#DCE5EE] bg-brand-bg text-[#516678]'
                        }`}
                      >
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            doc.today ? 'bg-emerald-600' : 'bg-[#8596A6]'
                          }`}
                        />
                        {doc.today ? 'Available Today' : 'Off Today'}
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 space-y-1.5 border-t border-[#DCE5EE] pt-3 text-xs text-[#193247]">
                    <div className="flex items-center gap-2">
                      <Clock className="h-3.5 w-3.5 text-brand-accent" />
                      <span>
                        {doc.days} · {doc.hours}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-[#516678]">Fee: {doc.fee}</span>
                      <span className="font-semibold text-brand-primary tabular-nums">
                        {docTodayCount} {docTodayCount === 1 ? 'patient' : 'patients'} today
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        {renderSharedModals()}
      </div>
    );
  }

  // TAB: PROFILE
  if (tab === 'Profile') {
    return (
      <div className="grid max-w-4xl gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <form onSubmit={handleSaveProfile} className="sc-card space-y-4 p-6">
            <div className="flex items-center justify-between gap-2 border-b border-[#DCE5EE] pb-4">
              <div className="flex items-center gap-3">
                <span className="sc-icon-tile h-10 w-10">
                  <Headset className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div>
                  <h2 className="font-display text-base font-bold text-brand-primary">
                    Receptionist Profile
                  </h2>
                  <p className="text-xs text-[#516678]">{clinic.name}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-brand-accent/30 bg-brand-accent-soft px-2 py-0.5 text-[11px] font-semibold text-brand-accent">
                <CheckCircle2 className="h-3 w-3" />
                {clinic.type === 'Large Hospital' ? 'Compulsory Role' : 'Receptionist Desk'}
              </span>
            </div>

            <div>
              <label htmlFor="rec-prof-name" className="sc-label">
                Receptionist name *
              </label>
              <input
                id="rec-prof-name"
                type="text"
                required
                value={profName}
                onChange={(e) => setProfName(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="rec-prof-phone" className="sc-label">
                Desk phone (demo)
              </label>
              <input
                id="rec-prof-phone"
                type="tel"
                value={profPhone}
                onChange={(e) => setProfPhone(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Assigned Clinic</label>
              <input
                type="text"
                readOnly
                value={`${clinic.name} (${clinic.type})`}
                className="sc-input bg-brand-bg font-semibold text-brand-primary"
              />
            </div>
            <button type="submit" className="sc-btn sc-btn-primary">
              <Save className="h-4 w-4" />
              Save Profile
            </button>
          </form>
        </div>

        <div className="lg:col-span-5">
          <div className="sc-card p-6">
            <h3 className="font-display text-sm font-bold text-brand-primary">Assigned Workspace</h3>
            <div className="mt-3 flex items-start gap-3">
              <span className="sc-icon-tile-navy h-10 w-10 shrink-0">
                <Hospital className="h-5 w-5" strokeWidth={1.9} />
              </span>
              <div>
                <div className="font-semibold text-brand-primary">{clinic.name}</div>
                <div className="text-xs text-[#516678]">{clinic.address}</div>
                <div className="mt-1 text-xs text-[#516678]">{clinic.timings}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => openClinicWorkspace(clinic.id)}
              className="sc-btn sc-btn-soft mt-5 w-full"
            >
              Open Clinic Workspace
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
        {renderSharedModals()}
      </div>
    );
  }

  // TAB: OVERVIEW (concise: 4 KPI cards + quick actions, no repeated full lists)
  const newRequestsToday = pending.filter((a) => a.date >= today).length;

  return (
    <div className="space-y-6">
      {/* Desk summary header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5EE] bg-white p-5 shadow-[0_2px_10px_rgba(16,43,70,0.04)]">
        <div className="flex items-center gap-3.5">
          <span className="sc-icon-tile h-11 w-11 shrink-0">
            <Headset className="h-5 w-5" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-brand-primary">
              {clinic.receptionistName || me?.name} — Front Desk
            </h2>
            <p className="text-xs text-[#516678]">
              {clinic.name} ·{' '}
              {clinic.type === 'Large Hospital'
                ? 'Large Clinic receptionist desk'
                : 'Small Clinic receptionist desk'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setWalkInOpen(true)}
          className="sc-btn sc-btn-primary sc-btn-sm"
        >
          <UserPlus className="h-3.5 w-3.5" />
          Register Walk-in
        </button>
      </div>

      {/* 4 EXACT REQUESTED OVERVIEW CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="New Requests"
          value={newRequestsToday}
          tone="amber"
          hint="Incoming today & upcoming"
        />
        <StatCard
          label="Today's Appointments"
          value={todaysAppointments.length}
          tone="sky"
          hint={formatShortDate(today)}
        />
        <StatCard
          label="Accepted Requests"
          value={accepted.length}
          tone="emerald"
          hint="Synced to doctor calendars"
        />
        <StatCard
          label="Pending Requests"
          value={pending.length}
          tone="teal"
          hint="Total awaiting review"
        />
      </div>

      {/* Concise Quick Actions & Weekly Snapshot */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="sc-card p-5">
          <h3 className="font-display text-base font-bold text-brand-primary">Quick Actions</h3>
          <p className="mt-0.5 text-xs text-[#6E8294]">
            Jump straight into your front-desk queues and schedule.
          </p>
          <div className="mt-4 grid gap-2.5">
            <button
              type="button"
              onClick={() => navigate('dashboard', { tab: 'Appointment Requests' })}
              className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
            >
              <span>Review Requests ({pending.length})</span>
              <ArrowRight className="h-4 w-4 text-brand-accent" />
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard', { tab: 'Appointments' })}
              className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
            >
              <span>All Appointments</span>
              <ArrowRight className="h-4 w-4 text-brand-accent" />
            </button>
            <button
              type="button"
              onClick={() => navigate('dashboard', { tab: 'My Calendar' })}
              className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
            >
              <span>Open My Calendar</span>
              <ArrowRight className="h-4 w-4 text-brand-accent" />
            </button>
          </div>
        </div>

        <div className="sc-card p-5">
          <h3 className="font-display text-base font-bold text-brand-primary">Desk Snapshot</h3>
          <p className="mt-0.5 text-xs text-[#6E8294]">
            Live status summary for {clinic.name}.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-brand-bg p-3">
              <div className="font-display text-xl font-bold text-brand-primary tabular-nums">
                {clinicDoctors.filter((d) => hasAvailableSlotToday(d, clinic, db.appointments)).length}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Doctors On</div>
            </div>
            <div className="rounded-xl bg-brand-accent-soft p-3">
              <div className="font-display text-xl font-bold text-brand-accent tabular-nums">
                {lastWeekAccepted.length}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Prev Week</div>
            </div>
            <div className="rounded-xl bg-rose-50 p-3">
              <div className="font-display text-xl font-bold text-rose-700 tabular-nums">
                {cancelled.length}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Cancelled</div>
            </div>
          </div>
          <p className="mt-3 text-xs text-[#6E8294] tabular-nums">
            Previous Week: {formatShortDate(prevStart)} – {formatShortDate(prevEnd)} · Completed &amp;
            cancelled records stay accessible inside Appointments.
          </p>
        </div>
      </div>

      {renderSharedModals()}
    </div>
  );
};
