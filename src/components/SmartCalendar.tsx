import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Search,
  ExternalLink,
  Clock,
  Building2,
  Stethoscope,
  Printer,
  CheckCircle,
  XCircle,
  ClipboardCheck,
  CalendarRange,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { Appointment, AppointmentStatus, Role } from '../types/clinic';
import {
  formatDateReadable,
  formatShortDate,
  formatSlot24To12,
  formatToken,
  previousWeek,
  todayKey,
} from '../utils/storage';
import { CALENDAR_STATUS_STYLES } from '../utils/appointmentFilters';
import { StatusBadge } from './StatusBadge';
import { Modal } from './Modal';

type CalendarViewMode = 'day' | 'week' | 'month';
type CalendarDateScope = 'all' | 'today' | 'upcoming' | 'prevWeek' | 'custom';

interface SmartCalendarProps {
  appointments: Appointment[];
  role?: Role;
  title?: string;
  subtitle?: string;
  allowDoctorActions?: boolean;
  onAcceptAppointment?: (appt: Appointment) => void;
  onDeclineAppointment?: (appt: Appointment) => void;
  onCompleteAppointment?: (appt: Appointment) => void;
}

function shiftDateString(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function getMonthHeading(isoDate: string): string {
  const [y, m] = isoDate.split('-').map(Number);
  const dt = new Date(y || new Date().getFullYear(), (m || 1) - 1, 1);
  return dt.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

function getWeekDays(anchorIso: string): string[] {
  const [y, m, d] = anchorIso.split('-').map(Number);
  const dt = new Date(y || 2026, (m || 1) - 1, d || 1);
  const dayOfWeek = dt.getDay();
  const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  dt.setDate(dt.getDate() + mondayOffset);

  const week: string[] = [];
  for (let i = 0; i < 7; i++) {
    week.push(
      `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
    );
    dt.setDate(dt.getDate() + 1);
  }
  return week;
}

function getMonthDays(anchorIso: string): Array<{ date: string; inMonth: boolean }> {
  const [y, m] = anchorIso.split('-').map(Number);
  const year = y || new Date().getFullYear();
  const month = (m || 1) - 1;
  const firstDay = new Date(year, month, 1);
  const startDayOfWeek = firstDay.getDay();
  const mondayStartOffset = startDayOfWeek === 0 ? 6 : startDayOfWeek - 1;

  const grid: Array<{ date: string; inMonth: boolean }> = [];
  const curr = new Date(year, month, 1 - mondayStartOffset);

  for (let i = 0; i < 42; i++) {
    const iso = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
    grid.push({
      date: iso,
      inMonth: curr.getMonth() === month,
    });
    curr.setDate(curr.getDate() + 1);
  }
  return grid;
}

interface AdminClinicDaySummary {
  clinicId: string;
  clinicName: string;
  date: string;
  total: number;
  pending: number;
  accepted: number;
  completed: number;
  cancelled: number;
  dominantStatus: AppointmentStatus;
  items: Appointment[];
}

export const SmartCalendar: React.FC<SmartCalendarProps> = ({
  appointments,
  role,
  title = 'My Calendar',
  subtitle = 'Interactive Day, Week, and Month schedule powered by live Smart Clinic appointment records.',
  allowDoctorActions = false,
  onAcceptAppointment,
  onDeclineAppointment,
  onCompleteAppointment,
}) => {
  const { db, getClinic, getDoctor, navigate, openSlip, updateAppointmentStatus } = useClinic();
  const today = todayKey();
  const [prevStart, prevEnd] = useMemo(() => previousWeek(), []);

  const [viewMode, setViewMode] = useState<CalendarViewMode>('week');
  const [selectedDate, setSelectedDate] = useState<string>(() => today);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | AppointmentStatus>('All');
  const [dateScope, setDateScope] = useState<CalendarDateScope>('all');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedDoctorFilter, setSelectedDoctorFilter] = useState<string>('All');
  const [selectedClinicFilter, setSelectedClinicFilter] = useState<string>('All');

  const [activeEventId, setActiveEventId] = useState<string | null>(null);
  const [adminSummaryTarget, setAdminSummaryTarget] = useState<AdminClinicDaySummary | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [showDeclineBox, setShowDeclineBox] = useState(false);

  const isAdmin = role === 'Admin';
  const isPatient = role === 'Patient';
  const isReceptionist = role === 'Receptionist';
  const isDoctor = role === 'Doctor';
  const isClinicHead = role === 'Hospital Admin';

  // Always read fresh appointment data from live records
  const activeEvent = useMemo(
    () => (activeEventId ? appointments.find((a) => a.id === activeEventId) || null : null),
    [appointments, activeEventId]
  );

  const handlePrev = () => {
    if (viewMode === 'day') {
      setSelectedDate(shiftDateString(selectedDate, -1));
    } else if (viewMode === 'week') {
      setSelectedDate(shiftDateString(selectedDate, -7));
    } else {
      const [y, m] = selectedDate.split('-').map(Number);
      const dt = new Date(y, (m || 1) - 2, 1);
      setSelectedDate(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const handleNext = () => {
    if (viewMode === 'day') {
      setSelectedDate(shiftDateString(selectedDate, 1));
    } else if (viewMode === 'week') {
      setSelectedDate(shiftDateString(selectedDate, 7));
    } else {
      const [y, m] = selectedDate.split('-').map(Number);
      const dt = new Date(y, m || 1, 1);
      setSelectedDate(
        `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-01`
      );
    }
  };

  const handleDatePickerChange = (nextIso: string) => {
    if (!nextIso) return;
    setSelectedDate(nextIso);
    if (dateScope !== 'all' && dateScope !== 'custom') {
      setDateScope('all');
    }
  };

  const filteredAppointments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return appointments.filter((a) => {
      if (statusFilter !== 'All' && a.status !== statusFilter) return false;
      if (selectedDoctorFilter !== 'All' && a.doctorId !== selectedDoctorFilter) return false;
      if (selectedClinicFilter !== 'All' && a.clinicId !== selectedClinicFilter) return false;

      if (dateScope === 'today' && a.date !== today) return false;
      if (
        dateScope === 'upcoming' &&
        (a.date < today || (a.status !== 'Pending' && a.status !== 'Accepted'))
      ) {
        return false;
      }
      if (dateScope === 'prevWeek' && (a.date < prevStart || a.date > prevEnd)) return false;
      if (dateScope === 'custom') {
        if (customStart && a.date < customStart) return false;
        if (customEnd && a.date > customEnd) return false;
      }

      if (!q) return true;
      const doc = getDoctor(a.doctorId);
      const cl = getClinic(a.clinicId);
      const haystack = isAdmin
        ? `${a.id} ${doc?.name || ''} ${cl?.name || ''} ${a.visitType || ''} ${a.status}`
        : `${a.patientName} ${a.id} ${a.token} ${doc?.name || ''} ${cl?.name || ''} ${a.visitType || ''}`;
      return haystack.toLowerCase().includes(q);
    });
  }, [
    appointments,
    searchQuery,
    statusFilter,
    selectedDoctorFilter,
    selectedClinicFilter,
    dateScope,
    customStart,
    customEnd,
    prevStart,
    prevEnd,
    today,
    getDoctor,
    getClinic,
    isAdmin,
  ]);

  const weekDays = useMemo(() => getWeekDays(selectedDate), [selectedDate]);
  const monthGrid = useMemo(() => getMonthDays(selectedDate), [selectedDate]);

  const uniqueDoctors = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of appointments) {
      const d = getDoctor(a.doctorId);
      if (d) map.set(d.id, d.name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [appointments, getDoctor]);

  const uniqueClinics = useMemo(() => {
    const map = new Map<string, string>();
    for (const a of appointments) {
      const c = getClinic(a.clinicId);
      if (c) map.set(c.id, c.name);
    }
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [appointments, getClinic]);

  const buildAdminSummariesForDate = (dateIso: string): AdminClinicDaySummary[] => {
    const dayItems = filteredAppointments.filter((a) => a.date === dateIso);
    const grouped = new Map<string, Appointment[]>();
    for (const item of dayItems) {
      const list = grouped.get(item.clinicId) || [];
      list.push(item);
      grouped.set(item.clinicId, list);
    }
    return Array.from(grouped.entries()).map(([clinicId, items]) => {
      const pending = items.filter((i) => i.status === 'Pending').length;
      const accepted = items.filter((i) => i.status === 'Accepted').length;
      const completed = items.filter((i) => i.status === 'Completed').length;
      const cancelled = items.filter((i) => i.status === 'Cancelled').length;
      let dominantStatus: AppointmentStatus = 'Accepted';
      if (pending > 0 && pending >= accepted) dominantStatus = 'Pending';
      else if (accepted > 0) dominantStatus = 'Accepted';
      else if (completed > 0) dominantStatus = 'Completed';
      else if (cancelled > 0) dominantStatus = 'Cancelled';
      return {
        clinicId,
        clinicName: getClinic(clinicId)?.name || 'Clinic',
        date: dateIso,
        total: items.length,
        pending,
        accepted,
        completed,
        cancelled,
        dominantStatus,
        items,
      };
    });
  };

  const handleAccept = (appt: Appointment) => {
    if (onAcceptAppointment) {
      onAcceptAppointment(appt);
      return;
    }
    updateAppointmentStatus(
      appt.id,
      'Accepted',
      isDoctor ? 'Doctor' : 'Receptionist',
      `Accepted from My Calendar`
    );
  };

  const handleDecline = (appt: Appointment) => {
    if (onDeclineAppointment) {
      onDeclineAppointment(appt);
      setActiveEventId(null);
      setShowDeclineBox(false);
      setDeclineReason('');
      return;
    }
    const res = updateAppointmentStatus(
      appt.id,
      'Cancelled',
      isDoctor ? 'Doctor' : 'Receptionist',
      declineReason.trim() || `Declined from My Calendar`
    );
    if (res.ok) {
      setShowDeclineBox(false);
      setDeclineReason('');
    }
  };

  const handleComplete = (appt: Appointment) => {
    if (onCompleteAppointment) {
      onCompleteAppointment(appt);
      return;
    }
    updateAppointmentStatus(
      appt.id,
      'Completed',
      'Doctor',
      'Consultation marked completed from My Calendar'
    );
  };

  const closeEventModal = () => {
    setActiveEventId(null);
    setShowDeclineBox(false);
    setDeclineReason('');
  };

  const applyScopeQuick = (scope: CalendarDateScope) => {
    setDateScope(scope);
    if (scope === 'today') {
      setSelectedDate(today);
      setViewMode('day');
    } else if (scope === 'prevWeek') {
      setSelectedDate(prevStart);
      setViewMode('week');
    } else if (scope === 'upcoming') {
      setSelectedDate(today);
    }
  };

  const dayList = useMemo(
    () =>
      filteredAppointments
        .filter((a) => a.date === selectedDate)
        .sort((a, b) => a.time.localeCompare(b.time)),
    [filteredAppointments, selectedDate]
  );

  const dayStatusCounts = useMemo(() => {
    const scopeList =
      dateScope === 'custom' || dateScope === 'prevWeek' || dateScope === 'upcoming'
        ? filteredAppointments
        : dayList;
    return {
      total: scopeList.length,
      pending: scopeList.filter((a) => a.status === 'Pending').length,
      accepted: scopeList.filter((a) => a.status === 'Accepted').length,
      completed: scopeList.filter((a) => a.status === 'Completed').length,
      cancelled: scopeList.filter((a) => a.status === 'Cancelled').length,
    };
  }, [dateScope, filteredAppointments, dayList]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar (Google Calendar inspired) */}
      <div className="sc-card p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">{title}</h2>
            <p className="mt-0.5 text-xs text-[#516678]">{subtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setSelectedDate(today);
                setDateScope('all');
              }}
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              Today
            </button>

            <input
              type="date"
              aria-label="Jump to date"
              value={selectedDate}
              onChange={(e) => handleDatePickerChange(e.target.value)}
              className="sc-input h-8 w-auto py-1 text-xs tabular-nums"
            />

            <div className="inline-flex rounded-lg border border-[#DCE5EE] bg-white p-0.5">
              {(['day', 'week', 'month'] as CalendarViewMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setViewMode(mode)}
                  className={`rounded-md px-3 py-1 text-xs font-semibold capitalize transition cursor-pointer ${
                    viewMode === mode
                      ? 'theme-navy-bg text-white shadow-xs'
                      : 'text-[#516678] hover:text-brand-primary'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Date Navigation & Search / Filters */}
        <div className="mt-4 flex flex-col gap-3 border-t border-[#DCE5EE] pt-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous period"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-[#193247] cursor-pointer hover:bg-brand-bg"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="font-display text-sm font-bold text-brand-primary tabular-nums">
              {viewMode === 'day'
                ? formatDateReadable(selectedDate)
                : viewMode === 'week'
                  ? `${formatShortDate(weekDays[0])} – ${formatShortDate(weekDays[6])}`
                  : getMonthHeading(selectedDate)}
            </span>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next period"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-[#193247] cursor-pointer hover:bg-brand-bg"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center xl:w-auto">
            <div className="relative w-full sm:w-48">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={isAdmin ? 'Search clinic, doctor, ID...' : 'Search appointments...'}
                className="sc-input h-9 w-full pl-10 pr-3 text-xs"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'All' | AppointmentStatus)}
              aria-label="Filter by status"
              className="sc-select h-9 w-full text-xs sm:w-auto"
            >
              <option value="All">All statuses</option>
              <option value="Pending">Pending (Amber)</option>
              <option value="Accepted">Accepted (Green)</option>
              <option value="Completed">Completed (Blue)</option>
              <option value="Cancelled">Cancelled (Red)</option>
            </select>

            {(isClinicHead || (!isDoctor && !isAdmin && uniqueDoctors.length > 1)) && (
              <select
                value={selectedDoctorFilter}
                onChange={(e) => setSelectedDoctorFilter(e.target.value)}
                aria-label="Filter by doctor"
                className="sc-select h-9 w-full text-xs sm:w-auto"
              >
                <option value="All">All Doctors</option>
                {uniqueDoctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            )}

            {(isAdmin || (isPatient && uniqueClinics.length > 1)) && (
              <select
                value={selectedClinicFilter}
                onChange={(e) => setSelectedClinicFilter(e.target.value)}
                aria-label="Filter by clinic"
                className="sc-select h-9 w-full text-xs sm:w-auto"
              >
                <option value="All">All Clinics</option>
                {uniqueClinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('All');
                setSelectedDoctorFilter('All');
                setSelectedClinicFilter('All');
                setDateScope('all');
                setCustomStart('');
                setCustomEnd('');
              }}
              disabled={
                !searchQuery.trim() &&
                statusFilter === 'All' &&
                selectedDoctorFilter === 'All' &&
                selectedClinicFilter === 'All' &&
                dateScope === 'all' &&
                !customStart &&
                !customEnd
              }
              className="sc-btn sc-btn-secondary sc-btn-sm h-9 shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Clear Filters
            </button>
          </div>
        </div>

        {/* History / Scope Pills */}
        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: 'All Dates' },
              { id: 'today', label: 'Today' },
              { id: 'upcoming', label: 'Upcoming' },
              { id: 'prevWeek', label: 'Previous Week' },
              { id: 'custom', label: 'Custom Date Range' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => applyScopeQuick(item.id)}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition ${
                dateScope === item.id
                  ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                  : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent/60'
              }`}
            >
              {item.id === 'custom' && <CalendarRange className="h-3 w-3" />}
              {item.label}
            </button>
          ))}
        </div>

        {dateScope === 'custom' && (
          <div className="mt-3 flex flex-col gap-2 rounded-xl border border-[#DCE5EE] bg-brand-bg/60 p-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label className="sc-label text-[11px]">From Date</label>
              <input
                type="date"
                value={customStart}
                onChange={(e) => {
                  setCustomStart(e.target.value);
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
                className="sc-input h-9 text-xs tabular-nums"
              />
            </div>
            <div className="flex-1">
              <label className="sc-label text-[11px]">To Date</label>
              <input
                type="date"
                value={customEnd}
                min={customStart || undefined}
                onChange={(e) => setCustomEnd(e.target.value)}
                className="sc-input h-9 text-xs tabular-nums"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setCustomStart('');
                setCustomEnd('');
                setDateScope('all');
              }}
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              Reset
            </button>
          </div>
        )}

        {/* Status Color Legend */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF3F7] pt-3 text-xs text-[#516678]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-semibold text-[#193247]">Status:</span>
            {(Object.keys(CALENDAR_STATUS_STYLES) as AppointmentStatus[]).map((st) => {
              const meta = CALENDAR_STATUS_STYLES[st];
              return (
                <span key={st} className="inline-flex items-center gap-1.5">
                  <span className={`h-2.5 w-2.5 rounded-full ${meta.dot}`} />
                  <span>
                    {meta.label} ({meta.colorName})
                  </span>
                </span>
              );
            })}
          </div>
          {isAdmin && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-primary">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-accent" />
              Booking summary view (patient privacy protected)
            </span>
          )}
        </div>
      </div>

      {/* VIEW: DAY VIEW */}
      {viewMode === 'day' && (
        <div className="sc-card p-4 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-3">
            <div>
              <h3 className="font-display text-base font-bold text-brand-primary">
                {formatDateReadable(selectedDate)}
                {selectedDate === today && (
                  <span className="ml-2 rounded-md bg-brand-accent-soft px-2 py-0.5 text-[11px] font-bold text-brand-accent">
                    Today
                  </span>
                )}
              </h3>
              <p className="text-xs text-[#516678] tabular-nums">
                {dayStatusCounts.total} booking{dayStatusCounts.total === 1 ? '' : 's'} ·{' '}
                {dayStatusCounts.pending} Pending · {dayStatusCounts.accepted} Accepted ·{' '}
                {dayStatusCounts.completed} Completed · {dayStatusCounts.cancelled} Cancelled
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {isAdmin ? (
              (() => {
                const summaries = buildAdminSummariesForDate(selectedDate);
                if (summaries.length === 0) {
                  return (
                    <div className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg/50 px-6 py-10 text-center text-sm text-[#516678]">
                      No platform bookings recorded for {formatDateReadable(selectedDate)}.
                    </div>
                  );
                }
                return summaries.map((sum) => {
                  const stMeta = CALENDAR_STATUS_STYLES[sum.dominantStatus];
                  return (
                    <div
                      key={`${sum.clinicId}-${sum.date}`}
                      onClick={() => setAdminSummaryTarget(sum)}
                      className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 cursor-pointer transition hover:shadow-sm ${stMeta.bg} ${stMeta.border}`}
                    >
                      <div className="flex items-start gap-3">
                        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white text-brand-primary shadow-xs">
                          <Building2 className="h-5 w-5" strokeWidth={1.9} />
                        </span>
                        <div>
                          <div className="font-display text-sm font-bold text-brand-primary">
                            {sum.clinicName}
                          </div>
                          <div className="mt-1 flex flex-wrap gap-2 text-xs text-[#516678] tabular-nums">
                            <span className="font-semibold text-amber-800">{sum.pending} Pending</span>
                            <span className="font-semibold text-emerald-800">{sum.accepted} Accepted</span>
                            <span className="font-semibold text-blue-800">{sum.completed} Completed</span>
                            <span className="font-semibold text-rose-800">{sum.cancelled} Cancelled</span>
                          </div>
                        </div>
                      </div>
                      <span className="rounded-lg bg-white px-3 py-1.5 text-xs font-bold text-brand-primary shadow-xs tabular-nums">
                        {sum.total} {sum.total === 1 ? 'booking' : 'bookings'}
                      </span>
                    </div>
                  );
                });
              })()
            ) : dayList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg/50 px-6 py-10 text-center text-sm text-[#516678]">
                No appointments found for {formatDateReadable(selectedDate)}.
              </div>
            ) : (
              dayList.map((appt) => {
                const doc = getDoctor(appt.doctorId);
                const cl = getClinic(appt.clinicId);
                const stMeta = CALENDAR_STATUS_STYLES[appt.status];
                return (
                  <div
                    key={appt.id}
                    onClick={() => setActiveEventId(appt.id)}
                    className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 transition cursor-pointer hover:shadow-sm ${stMeta.bg} ${stMeta.border}`}
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex h-12 w-20 shrink-0 flex-col items-center justify-center rounded-lg bg-white font-mono text-xs font-bold text-brand-primary shadow-xs tabular-nums">
                        <span>{formatSlot24To12(appt.time)}</span>
                        <span className="text-[10px] text-[#6E8294]">
                          {appt.token > 0 ? `Token ${formatToken(appt.token)}` : 'Pending'}
                        </span>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-brand-primary">
                            {isPatient ? doc?.name || 'Doctor' : appt.patientName}
                          </span>
                          <StatusBadge status={appt.status} />
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#516678]">
                          <span className="font-medium text-[#193247]">
                            {isPatient
                              ? `${doc?.specialty || 'Consultation'} · ${cl?.name || 'Clinic'}`
                              : `${doc?.name || 'Doctor'} · ${appt.visitType || 'Consultation'}`}
                          </span>
                          <span className="font-mono text-[11px]">{appt.id}</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveEventId(appt.id);
                      }}
                      className="sc-btn sc-btn-secondary sc-btn-sm"
                    >
                      Details
                      <ExternalLink className="h-3 w-3" />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* VIEW: WEEK VIEW */}
      {viewMode === 'week' && (
        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-7">
          {weekDays.map((dateIso) => {
            const isToday = dateIso === today;
            const [y, m, d] = dateIso.split('-').map(Number);
            const dt = new Date(y, m - 1, d);
            const dayName = dt.toLocaleDateString('en-IN', { weekday: 'short' });
            const monthShort = dt.toLocaleDateString('en-IN', { month: 'short' });

            const dayAppts = filteredAppointments
              .filter((a) => a.date === dateIso)
              .sort((a, b) => a.time.localeCompare(b.time));
            const adminSummaries = isAdmin ? buildAdminSummariesForDate(dateIso) : [];

            return (
              <div
                key={dateIso}
                className={`sc-card flex flex-col p-3 ${
                  isToday ? 'border-brand-accent ring-1 ring-brand-accent/40' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedDate(dateIso);
                    setViewMode('day');
                  }}
                  className="flex w-full items-center justify-between border-b border-[#DCE5EE] pb-2 text-left cursor-pointer"
                >
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#6E8294]">
                      {dayName}
                    </div>
                    <div
                      className={`font-display text-sm font-bold tabular-nums ${
                        isToday ? 'text-brand-accent' : 'text-brand-primary'
                      }`}
                    >
                      {d} {monthShort}
                    </div>
                  </div>
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                      isToday
                        ? 'bg-brand-accent text-white'
                        : 'bg-brand-bg text-brand-primary'
                    }`}
                  >
                    {dayAppts.length}
                  </span>
                </button>

                <div className="mt-2.5 max-h-[380px] flex-1 space-y-2 overflow-y-auto pr-0.5">
                  {isAdmin ? (
                    adminSummaries.length === 0 ? (
                      <div className="py-5 text-center text-xs text-[#8FA1B0]">No bookings</div>
                    ) : (
                      adminSummaries.map((sum) => {
                        const stMeta = CALENDAR_STATUS_STYLES[sum.dominantStatus];
                        return (
                          <button
                            key={`${sum.clinicId}-${sum.date}`}
                            type="button"
                            onClick={() => setAdminSummaryTarget(sum)}
                            className={`w-full rounded-lg border p-2 text-left transition cursor-pointer hover:shadow-xs ${stMeta.bg} ${stMeta.border}`}
                          >
                            <div className="flex items-center justify-between gap-1 text-[11px]">
                              <span className="truncate font-bold text-brand-primary">
                                {sum.clinicName}
                              </span>
                              <span className={`h-2 w-2 shrink-0 rounded-full ${stMeta.dot}`} />
                            </div>
                            <div className="mt-1 text-[11px] font-semibold text-[#193247] tabular-nums">
                              {sum.total} {sum.total === 1 ? 'booking' : 'bookings'}
                            </div>
                            <div className="mt-0.5 text-[10px] leading-tight text-[#516678] tabular-nums">
                              {sum.pending} Pending · {sum.accepted} Accepted · {sum.completed} Done
                            </div>
                          </button>
                        );
                      })
                    )
                  ) : dayAppts.length === 0 ? (
                    <div className="py-5 text-center text-xs text-[#8FA1B0]">No visits</div>
                  ) : (
                    dayAppts.map((appt) => {
                      const doc = getDoctor(appt.doctorId);
                      const stMeta = CALENDAR_STATUS_STYLES[appt.status];
                      return (
                        <button
                          key={appt.id}
                          type="button"
                          onClick={() => setActiveEventId(appt.id)}
                          className={`w-full rounded-lg border p-2 text-left transition cursor-pointer hover:shadow-xs ${stMeta.bg} ${stMeta.border}`}
                        >
                          <div className="flex items-center justify-between gap-1 text-[10px]">
                            <span className="font-mono font-bold text-brand-primary tabular-nums">
                              {formatSlot24To12(appt.time)}
                            </span>
                            <span className={`font-semibold ${stMeta.text}`}>{appt.status}</span>
                          </div>
                          <div className="mt-1 truncate text-xs font-semibold text-brand-primary">
                            {isPatient ? doc?.name || 'Doctor' : appt.patientName}
                          </div>
                          <div className="mt-0.5 truncate text-[10px] text-[#516678]">
                            {isPatient
                              ? appt.token > 0
                                ? `Token ${formatToken(appt.token)}`
                                : 'Token pending'
                              : doc?.name || appt.visitType || 'Consultation'}
                          </div>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* VIEW: MONTH VIEW */}
      {viewMode === 'month' && (
        <div className="sc-card overflow-hidden p-3 sm:p-5">
          <div className="overflow-x-auto">
            <div className="min-w-[600px]">
              <div className="grid grid-cols-7 gap-2 pb-2 text-center text-xs font-bold uppercase tracking-wider text-[#6E8294]">
                {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                  <div key={d}>{d}</div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-2">
                {monthGrid.map(({ date: dateIso, inMonth }, idx) => {
                  const dayAppts = filteredAppointments
                    .filter((a) => a.date === dateIso)
                    .sort((a, b) => a.time.localeCompare(b.time));
                  const adminSummaries = isAdmin ? buildAdminSummariesForDate(dateIso) : [];
                  const isToday = dateIso === today;
                  const [, , d] = dateIso.split('-');

                  return (
                    <div
                      key={idx}
                      onClick={() => {
                        setSelectedDate(dateIso);
                        setViewMode('day');
                      }}
                      className={`min-h-[104px] rounded-xl border p-2 cursor-pointer transition hover:border-brand-accent/60 ${
                        isToday
                          ? 'border-brand-accent bg-brand-accent-soft/30'
                          : inMonth
                            ? 'border-[#DCE5EE] bg-white'
                            : 'border-[#E9EFF5] bg-brand-bg/50 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`font-mono text-xs font-bold tabular-nums ${
                            isToday
                              ? 'flex h-6 w-6 items-center justify-center rounded-full bg-brand-accent text-white'
                              : 'text-brand-primary'
                          }`}
                        >
                          {Number(d)}
                        </span>
                        {dayAppts.length > 0 && (
                          <span className="rounded-md bg-brand-primary px-1.5 py-0.5 font-mono text-[10px] font-bold text-white tabular-nums">
                            {dayAppts.length}
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 max-h-[68px] space-y-1 overflow-y-auto pr-0.5">
                        {isAdmin
                          ? adminSummaries.slice(0, 2).map((sum) => {
                              const stMeta = CALENDAR_STATUS_STYLES[sum.dominantStatus];
                              return (
                                <div
                                  key={`${sum.clinicId}-${sum.date}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setAdminSummaryTarget(sum);
                                  }}
                                  className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:opacity-85 ${stMeta.bg} ${stMeta.text} ${stMeta.border}`}
                                >
                                  {sum.clinicName}: {sum.total}
                                </div>
                              );
                            })
                          : dayAppts.slice(0, 3).map((appt) => {
                              const doc = getDoctor(appt.doctorId);
                              const stMeta = CALENDAR_STATUS_STYLES[appt.status];
                              return (
                                <div
                                  key={appt.id}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setActiveEventId(appt.id);
                                  }}
                                  className={`truncate rounded-md border px-1.5 py-0.5 text-[10px] font-semibold transition hover:opacity-85 ${stMeta.bg} ${stMeta.text} ${stMeta.border}`}
                                  title={`${formatSlot24To12(appt.time)} — ${appt.status}`}
                                >
                                  <span className={`mr-1 inline-block h-1.5 w-1.5 rounded-full ${stMeta.dot}`} />
                                  {isPatient ? doc?.name || 'Doctor' : appt.patientName}
                                </div>
                              );
                            })}
                        {!isAdmin && dayAppts.length > 3 && (
                          <div className="text-[10px] font-medium text-[#6E8294]">
                            +{dayAppts.length - 3} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EVENT DETAILS MODAL (Role-Scoped) */}
      {activeEvent && !isAdmin && (() => {
        const doc = getDoctor(activeEvent.doctorId);
        const cl = getClinic(activeEvent.clinicId);
        const canAcceptOrDecline =
          activeEvent.status === 'Pending' &&
          (isReceptionist || (isDoctor && allowDoctorActions));
        const canMarkComplete = activeEvent.status === 'Accepted' && isDoctor;

        return (
          <Modal
            title={
              isPatient
                ? `Appointment ${activeEvent.id}`
                : `${activeEvent.patientName} — ${activeEvent.id}`
            }
            subtitle={`${formatDateReadable(activeEvent.date)} at ${formatSlot24To12(activeEvent.time)}`}
            size="md"
            onClose={closeEventModal}
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
                <StatusBadge status={activeEvent.status} />
                <div className="font-mono text-xs font-bold text-brand-primary tabular-nums">
                  {activeEvent.token > 0
                    ? `Token ${formatToken(activeEvent.token)}`
                    : 'Token assigned on acceptance'}
                </div>
              </div>

              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl border border-[#E9EFF5] p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-[#6E8294]">
                    <Stethoscope className="h-3.5 w-3.5 text-brand-accent" />
                    Doctor
                  </dt>
                  <dd className="mt-1 font-semibold text-brand-primary">{doc?.name || 'Doctor'}</dd>
                  <dd className="text-xs text-[#516678]">{doc?.specialty}</dd>
                </div>

                <div className="rounded-xl border border-[#E9EFF5] p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-[#6E8294]">
                    <Building2 className="h-3.5 w-3.5 text-brand-accent" />
                    Clinic
                  </dt>
                  <dd className="mt-1 font-semibold text-brand-primary">{cl?.name || 'Clinic'}</dd>
                  <dd className="text-xs text-[#516678]">{cl?.area || cl?.city}</dd>
                </div>

                <div className="rounded-xl border border-[#E9EFF5] p-3">
                  <dt className="flex items-center gap-1.5 text-xs text-[#6E8294]">
                    <Clock className="h-3.5 w-3.5 text-brand-accent" />
                    Date &amp; Time
                  </dt>
                  <dd className="mt-1 font-semibold text-brand-primary tabular-nums">
                    {formatDateReadable(activeEvent.date)}
                  </dd>
                  <dd className="text-xs text-[#516678] tabular-nums">
                    {formatSlot24To12(activeEvent.time)} · {activeEvent.visitType || 'Consultation'}
                  </dd>
                </div>

                {!isPatient && (
                  <div className="rounded-xl border border-[#E9EFF5] p-3">
                    <dt className="text-xs text-[#6E8294]">Patient Details</dt>
                    <dd className="mt-1 font-semibold text-brand-primary">
                      {activeEvent.patientName}
                    </dd>
                    <dd className="text-xs text-[#516678] tabular-nums">
                      {activeEvent.age}y · {activeEvent.gender} · {activeEvent.mobile}
                    </dd>
                  </div>
                )}
              </dl>

              {activeEvent.status === 'Cancelled' && activeEvent.cancellationReason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-900">
                  <strong>Cancellation note:</strong> {activeEvent.cancellationReason}
                </div>
              )}

              {showDeclineBox && canAcceptOrDecline && (
                <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50/70 p-3">
                  <label className="sc-label text-xs text-rose-900">
                    Reason for declining (optional)
                  </label>
                  <textarea
                    rows={2}
                    value={declineReason}
                    onChange={(e) => setDeclineReason(e.target.value)}
                    placeholder="e.g., Slot unavailable, please choose another time."
                    className="sc-textarea bg-white text-xs"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setShowDeclineBox(false)}
                      className="sc-btn sc-btn-secondary sc-btn-sm"
                    >
                      Keep Pending
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDecline(activeEvent)}
                      className="sc-btn sc-btn-danger-solid sc-btn-sm"
                    >
                      Confirm Decline
                    </button>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE5EE] pt-4">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeEvent.id;
                      closeEventModal();
                      openSlip(id);
                    }}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Appointment Slip
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const id = activeEvent.id;
                      closeEventModal();
                      navigate('appointment-detail', { appointmentId: id });
                    }}
                    className="sc-btn sc-btn-soft sc-btn-sm"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Full Details
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canAcceptOrDecline && !showDeclineBox && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAccept(activeEvent)}
                        className="sc-btn sc-btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        <CheckCircle className="h-3.5 w-3.5" />
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowDeclineBox(true)}
                        className="sc-btn sc-btn-danger sc-btn-sm"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Decline
                      </button>
                    </>
                  )}
                  {canMarkComplete && (
                    <button
                      type="button"
                      onClick={() => handleComplete(activeEvent)}
                      className="sc-btn sc-btn-sm bg-brand-accent text-white hover:bg-[#0B837A]"
                    >
                      <ClipboardCheck className="h-3.5 w-3.5" />
                      Mark Completed
                    </button>
                  )}
                </div>
              </div>
            </div>
          </Modal>
        );
      })()}

      {/* ADMIN BOOKING SUMMARY MODAL (No private patient details) */}
      {isAdmin && adminSummaryTarget && (
        <Modal
          title={`${adminSummaryTarget.clinicName} — Booking Summary`}
          subtitle={formatDateReadable(adminSummaryTarget.date)}
          size="md"
          onClose={() => setAdminSummaryTarget(null)}
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-amber-900 tabular-nums">
                  {adminSummaryTarget.pending}
                </div>
                <div className="text-[11px] font-semibold text-amber-800">Pending</div>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-emerald-900 tabular-nums">
                  {adminSummaryTarget.accepted}
                </div>
                <div className="text-[11px] font-semibold text-emerald-800">Accepted</div>
              </div>
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-blue-900 tabular-nums">
                  {adminSummaryTarget.completed}
                </div>
                <div className="text-[11px] font-semibold text-blue-800">Completed</div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-center">
                <div className="font-display text-xl font-bold text-rose-900 tabular-nums">
                  {adminSummaryTarget.cancelled}
                </div>
                <div className="text-[11px] font-semibold text-rose-800">Cancelled</div>
              </div>
            </div>

            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {adminSummaryTarget.items
                .slice()
                .sort((a, b) => a.time.localeCompare(b.time))
                .map((item) => {
                  const doc = getDoctor(item.doctorId);
                  return (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg/50 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-mono font-bold text-brand-primary tabular-nums">
                          {formatSlot24To12(item.time)} · {item.id}
                        </div>
                        <div className="text-[#516678]">
                          {doc?.name || 'Doctor'} ({doc?.specialty || 'General'}) ·{' '}
                          {item.visitType || 'Consultation'}
                        </div>
                      </div>
                      <StatusBadge status={item.status} />
                    </div>
                  );
                })}
            </div>

            <p className="text-[11px] text-[#6E8294]">
              Personal patient contact details are omitted from the platform calendar summary. Total
              bookings on platform: {db.appointments.length}.
            </p>

            <button
              type="button"
              onClick={() => setAdminSummaryTarget(null)}
              className="sc-btn sc-btn-navy w-full"
            >
              Close Summary
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
};

export const HistoryTimelineModal: React.FC<{ appointmentId: string }> = ({ appointmentId }) => {
  const { db, closeModal } = useClinic();
  const logs = useMemo(() => {
    return (db.auditLogs || [])
      .filter((l) => l.appointmentId === appointmentId)
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  }, [db.auditLogs, appointmentId]);

  const appt = db.appointments.find((a) => a.id === appointmentId);

  return (
    <Modal
      title={`Appointment Audit History (${appointmentId})`}
      subtitle={appt ? `Patient: ${appt.patientName} · Current Status: ${appt.status}` : 'Audit trail'}
      size="md"
      onClose={closeModal}
    >
      <div className="space-y-4">
        <div className="max-h-[420px] space-y-3 overflow-y-auto pr-1">
          {logs.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#516678]">
              No automated history logs found for this appointment yet.
            </p>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-[#DCE5EE] bg-white p-4 text-xs shadow-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9EFF5] pb-2">
                  <div className="flex items-center gap-2">
                    <span className="rounded-md border border-brand-accent/35 bg-brand-accent-soft px-2 py-0.5 font-bold text-brand-primary">
                      {log.eventType}
                    </span>
                    <span className="text-[#516678]">
                      by <strong className="text-[#193247]">{log.performedBy}</strong>
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#6E8294] tabular-nums">
                    {log.timestamp.slice(0, 16).replace('T', ' ')}
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#516678]">
                  <div>
                    Transition:{' '}
                    <strong className="text-brand-primary">
                      {log.previousStatus || 'None'} → {log.newStatus}
                    </strong>
                  </div>
                  <div>
                    Scheduled Slot:{' '}
                    <span className="font-mono font-medium text-[#193247] tabular-nums">
                      {formatDateReadable(log.appointmentDate)} at {formatSlot24To12(log.appointmentTime)}
                    </span>
                  </div>
                  {log.details && (
                    <div className="col-span-2 text-xs text-[#193247]">
                      Note / Detail: {log.details}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
        <button type="button" onClick={closeModal} className="sc-btn sc-btn-navy w-full">
          Close History
        </button>
      </div>
    </Modal>
  );
};
