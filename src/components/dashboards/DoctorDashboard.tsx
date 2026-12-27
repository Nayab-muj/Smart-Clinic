import React, { useMemo, useState } from 'react';
import {
  Upload,
  Trash2,
  Save,
  Eye,
  CheckCircle2,
  Search,
  Calendar,
  Clock,
  CheckCircle,
  XCircle,
  X,
  Hospital,
  Stethoscope,
  Printer,
  ShieldCheck,
  UserRound,
  Clipboard,
  ClipboardCheck,
  AlertCircle,
  ExternalLink,
  RotateCcw,
  Receipt,
  UserPlus,
} from 'lucide-react';
import { Appointment, DashboardTab } from '../../types/clinic';
import {
  BENGALURU_AREAS,
  SPECIALTIES,
  getDoctorPortrait,
  hasStockPortrait,
} from '../../data/seedData';
import { useClinic } from '../../context/ClinicContext';
import {
  formatShortDate,
  formatSlot24To12,
  formatToken,
  parseClock,
  previousWeek,
  resizeImageToDataUrl,
  slotList,
  todayKey,
} from '../../utils/storage';
import { AppointmentFilterBar } from '../AppointmentFilterBar';
import {
  AppointmentScopeFilter,
  filterAppointmentsByScope,
} from '../../utils/appointmentFilters';
import { formatRemainingDeadline, isDeadlineExpired } from '../../utils/payments';
import { DoctorAvatar } from '../DoctorAvatar';
import { StatusBadge } from '../StatusBadge';
import { PaymentStatusBadge } from '../PaymentStatusBadge';
import { WalkInModal } from '../WalkInModal';
import { Modal } from '../Modal';
import { StatCard } from './StatCard';
import { SmartCalendar } from '../SmartCalendar';

const WEEK_DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
const HOUR_OPTIONS = [
  '7:00 AM',
  '7:30 AM',
  '8:00 AM',
  '8:30 AM',
  '9:00 AM',
  '9:30 AM',
  '10:00 AM',
  '10:30 AM',
  '11:00 AM',
  '11:30 AM',
  '12:00 PM',
  '12:30 PM',
  '1:00 PM',
  '1:30 PM',
  '2:00 PM',
  '2:30 PM',
  '3:00 PM',
  '3:30 PM',
  '4:00 PM',
  '4:30 PM',
  '5:00 PM',
  '5:30 PM',
  '6:00 PM',
  '6:30 PM',
  '7:00 PM',
  '7:30 PM',
  '8:00 PM',
  '8:30 PM',
  '9:00 PM',
];

function parseDaysToSet(daysText: string): Set<string> {
  const normalized = (daysText || 'Mon–Sat').replace(/-/g, '–');
  const set = new Set<string>();
  if (/daily|every day/i.test(normalized)) {
    WEEK_DAYS.forEach((d) => set.add(d));
    return set;
  }
  const rangeMatch = normalized.match(
    /(Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*–\s*(Mon|Tue|Wed|Thu|Fri|Sat|Sun)/i
  );
  if (rangeMatch) {
    const startIdx = WEEK_DAYS.findIndex((d) => d.toLowerCase() === rangeMatch[1].toLowerCase());
    const endIdx = WEEK_DAYS.findIndex((d) => d.toLowerCase() === rangeMatch[2].toLowerCase());
    if (startIdx !== -1 && endIdx !== -1) {
      if (startIdx <= endIdx) {
        for (let i = startIdx; i <= endIdx; i++) set.add(WEEK_DAYS[i]);
      } else {
        for (let i = startIdx; i < WEEK_DAYS.length; i++) set.add(WEEK_DAYS[i]);
        for (let i = 0; i <= endIdx; i++) set.add(WEEK_DAYS[i]);
      }
      return set;
    }
  }
  WEEK_DAYS.forEach((d) => {
    if (normalized.toLowerCase().includes(d.toLowerCase())) set.add(d);
  });
  return set.size > 0 ? set : new Set(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']);
}

function formatDaySet(selected: Set<string>): string {
  const ordered = WEEK_DAYS.filter((d) => selected.has(d));
  if (ordered.length === 7) return 'Daily';
  if (ordered.length === 0) return 'Mon–Sat';
  if (
    ordered.length === 6 &&
    ordered[0] === 'Mon' &&
    ordered[ordered.length - 1] === 'Sat'
  ) {
    return 'Mon–Sat';
  }
  if (
    ordered.length === 5 &&
    ordered[0] === 'Mon' &&
    ordered[ordered.length - 1] === 'Fri'
  ) {
    return 'Mon–Fri';
  }
  return ordered.join(', ');
}

function splitHoursRange(hoursText: string): [string, string] {
  const parts = (hoursText || '9:00 AM–1:00 PM').replace(/-/g, '–').split('–');
  const start = parts[0]?.trim() || '9:00 AM';
  const end = parts[1]?.trim() || '1:00 PM';
  return [
    HOUR_OPTIONS.includes(start) ? start : '9:00 AM',
    HOUR_OPTIONS.includes(end) ? end : '1:00 PM',
  ];
}

export const DoctorDashboard: React.FC<{ tab: DashboardTab }> = ({ tab }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    getPaymentForAppointment,
    saveDoctor,
    saveClinic,
    updateAppointmentStatus,
    navigate,
    openSlip,
    openReceipt,
    setActiveTab,
    notify,
  } = useClinic();

  const doctor = getDoctor(me?.doctorId);
  const clinic = getClinic(me?.clinicId || doctor?.clinicId);

  const hasReceptionist = Boolean(clinic?.receptionist);
  const today = todayKey();
  const [prevWeekStart, prevWeekEnd] = useMemo(() => previousWeek(), []);

  // Strictly scoped to this doctor's own assigned appointments.
  const allDoctorAppointments = useMemo(() => {
    if (!doctor) return [];
    return db.appointments.filter((a) => a.doctorId === doctor.id);
  }, [db.appointments, doctor]);

  // When a receptionist exists, working lists show only Accepted appointments.
  const todayWorkingList = useMemo(
    () =>
      allDoctorAppointments
        .filter((a) => a.date === today && a.status === 'Accepted')
        .sort((a, b) => a.time.localeCompare(b.time) || a.token - b.token),
    [allDoctorAppointments, today]
  );

  const upcomingAccepted = useMemo(
    () =>
      allDoctorAppointments
        .filter((a) => a.date > today && a.status === 'Accepted')
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`) || a.token - b.token),
    [allDoctorAppointments, today]
  );

  const completedAppointments = useMemo(
    () =>
      allDoctorAppointments
        .filter((a) => a.status === 'Completed')
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [allDoctorAppointments]
  );

  const historyAppointments = useMemo(
    () =>
      allDoctorAppointments
        .filter((a) =>
          hasReceptionist
            ? a.status === 'Completed'
            : a.status === 'Completed' || a.status === 'Cancelled'
        )
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [allDoctorAppointments, hasReceptionist]
  );

  // Only surfaced when clinic has NO receptionist
  const pendingToday = useMemo(
    () =>
      hasReceptionist
        ? []
        : allDoctorAppointments
            .filter((a) => a.date === today && a.status === 'Pending')
            .sort((a, b) => a.time.localeCompare(b.time)),
    [allDoctorAppointments, today, hasReceptionist]
  );

  const pendingUpcoming = useMemo(
    () =>
      hasReceptionist
        ? []
        : allDoctorAppointments
            .filter((a) => a.date > today && a.status === 'Pending')
            .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [allDoctorAppointments, today, hasReceptionist]
  );

  const allPendingRequests = useMemo(
    () =>
      hasReceptionist
        ? []
        : allDoctorAppointments
            .filter((a) => a.status === 'Pending')
            .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)),
    [allDoctorAppointments, hasReceptionist]
  );

  // Previous Week Summary (previous Monday through Sunday)
  const previousWeekStats = useMemo(() => {
    const prevRecords = allDoctorAppointments.filter(
      (a) =>
        a.date >= prevWeekStart &&
        a.date <= prevWeekEnd &&
        (a.status === 'Accepted' || a.status === 'Completed')
    );
    const completed = prevRecords.filter((a) => a.status === 'Completed').length;
    const accepted = prevRecords.filter((a) => a.status === 'Accepted').length;
    return {
      total: prevRecords.length,
      completed,
      accepted,
    };
  }, [allDoctorAppointments, prevWeekStart, prevWeekEnd]);

  // Unified Today's Patients / History filter state
  const [patientQuery, setPatientQuery] = useState('');
  const [patientScope, setPatientScope] = useState<AppointmentScopeFilter>('today');
  const [patientCustomStart, setPatientCustomStart] = useState('');
  const [patientCustomEnd, setPatientCustomEnd] = useState('');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');

  // Decline & walk-in modal state (direct doctor review when no receptionist exists)
  const [declineTarget, setDeclineTarget] = useState<Appointment | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [walkInOpen, setWalkInOpen] = useState(false);

  // Profile form state
  const [fullName, setFullName] = useState(doctor?.name || '');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other'>(doctor?.gender || 'Female');
  const [specialty, setSpecialty] = useState(doctor?.specialty || SPECIALTIES[0]);
  const [qualification, setQualification] = useState(doctor?.qualification || '');
  const [experience, setExperience] = useState(doctor?.experience || '');
  const [fee, setFee] = useState(doctor?.fee || '');
  const [profileDays, setProfileDays] = useState(doctor?.days || 'Mon–Sat');
  const [profileHours, setProfileHours] = useState(doctor?.hours || '9:00 AM–1:00 PM');
  const [languages, setLanguages] = useState(doctor?.languages || '');
  const [intro, setIntro] = useState(doctor?.intro || '');
  const [photoConsent, setPhotoConsent] = useState(Boolean(doctor?.photoConsent));
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileSavedAt, setProfileSavedAt] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string>('');

  // Small clinic editable fields
  const [clinicName, setClinicName] = useState(clinic?.name || '');
  const [clinicAddress, setClinicAddress] = useState(clinic?.address || '');
  const [clinicCity, setClinicCity] = useState(clinic?.city || 'Bengaluru');
  const [clinicArea, setClinicArea] = useState(clinic?.area || '');
  const [clinicTimings, setClinicTimings] = useState(clinic?.timings || '');
  const [clinicPhone, setClinicPhone] = useState(clinic?.phone || '');
  const [clinicWhatsapp, setClinicWhatsapp] = useState(clinic?.whatsappPhone || '');
  const [clinicEmail, setClinicEmail] = useState(clinic?.email || '');
  const [clinicStatus, setClinicStatus] = useState<'Open' | 'Temporarily Closed'>(
    clinic?.status || 'Open'
  );
  const [clinicDesc, setClinicDesc] = useState(clinic?.desc || '');
  const [clinicError, setClinicError] = useState('');
  const [clinicSavedAt, setClinicSavedAt] = useState<string | null>(null);

  // Availability form state
  const [availableToday, setAvailableToday] = useState(Boolean(doctor?.today));
  const [selectedDays, setSelectedDays] = useState<Set<string>>(() => parseDaysToSet(doctor?.days || 'Mon–Sat'));
  const [daysInput, setDaysInput] = useState(doctor?.days || 'Mon–Sat');
  const [initialStart, initialEnd] = splitHoursRange(doctor?.hours || '9:00 AM–1:00 PM');
  const [startHour, setStartHour] = useState(initialStart);
  const [endHour, setEndHour] = useState(initialEnd);
  const [hoursInput, setHoursInput] = useState(doctor?.hours || '9:00 AM–1:00 PM');

  const doctorCalendarAppointments = useMemo(
    () =>
      allDoctorAppointments.filter((a) =>
        hasReceptionist
          ? a.status === 'Accepted' || a.status === 'Completed'
          : a.status === 'Accepted' || a.status === 'Completed' || a.status === 'Pending'
      ),
    [allDoctorAppointments, hasReceptionist]
  );

  const doctorManagedAppointments = useMemo(
    () =>
      hasReceptionist
        ? allDoctorAppointments.filter((a) => a.status !== 'Pending')
        : allDoctorAppointments,
    [allDoctorAppointments, hasReceptionist]
  );

  const completedTodayCount = useMemo(
    () => allDoctorAppointments.filter((a) => a.date === today && a.status === 'Completed').length,
    [allDoctorAppointments, today]
  );

  const nextAppointment = useMemo(() => {
    const futureAccepted = allDoctorAppointments
      .filter((a) => a.status === 'Accepted' && a.date >= today)
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
    return futureAccepted[0] || null;
  }, [allDoctorAppointments, today]);

  const filteredManagedAppointments = useMemo(() => {
    const scoped = filterAppointmentsByScope(
      doctorManagedAppointments,
      patientScope,
      patientCustomStart,
      patientCustomEnd,
      today
    );
    const q = patientQuery.trim().toLowerCase();
    return scoped
      .filter((a) => {
        const visit = a.visitType || 'In-clinic Consultation';
        if (visitTypeFilter !== 'All' && visit !== visitTypeFilter) return false;
        if (!q) return true;
        return (
          a.patientName.toLowerCase().includes(q) ||
          a.id.toLowerCase().includes(q) ||
          String(a.token).includes(q) ||
          visit.toLowerCase().includes(q) ||
          a.date.includes(q)
        );
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [
    doctorManagedAppointments,
    patientScope,
    patientCustomStart,
    patientCustomEnd,
    patientQuery,
    visitTypeFilter,
    today,
  ]);

  if (!doctor || !clinic) {
    return (
      <div className="sc-card p-6 text-sm text-[#516678]">
        Doctor profile is unavailable. Please select a valid doctor from your clinic workspace.
      </div>
    );
  }

  const visitTypeOptions = Array.from(
    new Set(
      doctorManagedAppointments
        .map((a) => a.visitType || 'In-clinic Consultation')
        .filter(Boolean)
    )
  );
  const remainingTodayCount = todayWorkingList.length;
  const totalTodayCount = remainingTodayCount + completedTodayCount;

  const handleMarkCompleted = (appointment: Appointment) => {
    updateAppointmentStatus(
      appointment.id,
      'Completed',
      'Doctor',
      `Consultation completed by ${doctor.name}`
    );
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoError('');

    if (!file.type.startsWith('image/')) {
      const msg = 'Please select a valid image file (JPEG, PNG, or WebP).';
      setPhotoError(msg);
      notify(msg, 'error');
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      const msg = 'Image file is too large. Please choose a photo under 10 MB.';
      setPhotoError(msg);
      notify(msg, 'error');
      e.target.value = '';
      return;
    }
    if (!photoConsent) {
      const msg = 'Please check the display consent box before uploading or replacing a photo.';
      setPhotoError(msg);
      notify(msg, 'error');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 400);
      saveDoctor({
        ...doctor,
        photoDataUrl: dataUrl,
        photoRemoved: false,
        photoConsent: true,
      });
      setProfileSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to process image.';
      setPhotoError(msg);
      notify(msg, 'error');
    }
    e.target.value = '';
  };

  const handleRemovePhoto = () => {
    setPhotoError('');
    saveDoctor({
      ...doctor,
      photoDataUrl: undefined,
      photoRemoved: true,
    });
    setProfileSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const handleRestoreDemoPhoto = () => {
    setPhotoError('');
    saveDoctor({
      ...doctor,
      photoDataUrl: undefined,
      photoRemoved: false,
    });
    setProfileSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    const cleanName = fullName.trim();
    if (!cleanName || cleanName.length < 2) {
      errs.fullName = 'Please enter the doctor’s full name (at least 2 characters).';
    }
    if (!specialty.trim()) {
      errs.specialty = 'Please select a medical specialty.';
    }
    if (!qualification.trim()) {
      errs.qualification = 'Qualification is required (e.g., MBBS, MD).';
    }
    if (!experience.trim()) {
      errs.experience = 'Experience is required (e.g., 8 years).';
    }
    const feeDigits = fee.replace(/[^0-9.]/g, '');
    const feeValue = Number(feeDigits);
    if (!fee.trim() || !feeDigits || Number.isNaN(feeValue) || feeValue <= 0) {
      errs.fee = 'Enter a valid consultation fee greater than 0 (e.g., ₹600).';
    }
    const cleanDays = profileDays.trim();
    if (!cleanDays) {
      errs.days = 'Available days are required (e.g., Mon–Sat).';
    }
    const cleanHours = profileHours.trim().replace(/-/g, '–');
    const hourParts = cleanHours.split('–').map((p) => p.trim());
    const timeRegex = /^\d{1,2}:\d{2}\s*(AM|PM)$/i;
    if (
      !cleanHours ||
      hourParts.length !== 2 ||
      !timeRegex.test(hourParts[0]) ||
      !timeRegex.test(hourParts[1])
    ) {
      errs.hours = 'Use a valid range like 9:00 AM–1:00 PM.';
    } else if (parseClock(hourParts[1]) <= parseClock(hourParts[0])) {
      errs.hours = 'End time must be later than start time.';
    }

    if (clinic.type === 'Small Clinic' && !clinicName.trim()) {
      errs.clinicName = 'Clinic name is required.';
    }

    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) {
      notify('Please fix the highlighted profile fields before saving.', 'error');
      return;
    }

    const normalizedFee = fee.trim().startsWith('₹') ? fee.trim() : `₹${fee.trim()}`;

    saveDoctor({
      ...doctor,
      name: cleanName,
      gender,
      specialty: specialty.trim(),
      qualification: qualification.trim(),
      experience: experience.trim(),
      fee: normalizedFee,
      today: availableToday,
      days: cleanDays,
      hours: `${hourParts[0].toUpperCase()}–${hourParts[1].toUpperCase()}`,
      languages: languages.trim() || doctor.languages,
      intro: intro.trim(),
    });

    // Keep Availability tab controls synced immediately with saved My Profile schedule
    setSelectedDays(parseDaysToSet(cleanDays));
    setDaysInput(cleanDays);
    const [nextS, nextE] = splitHoursRange(`${hourParts[0].toUpperCase()}–${hourParts[1].toUpperCase()}`);
    setStartHour(nextS);
    setEndHour(nextE);
    setHoursInput(`${hourParts[0].toUpperCase()}–${hourParts[1].toUpperCase()}`);
    setFee(normalizedFee);
    setProfileHours(`${hourParts[0].toUpperCase()}–${hourParts[1].toUpperCase()}`);

    if (clinic.type === 'Small Clinic') {
      saveClinic({
        ...clinic,
        name: clinicName.trim() || clinic.name,
        address: clinicAddress.trim() || clinic.address,
        timings: clinicTimings.trim() || clinic.timings,
        phone: clinicPhone.trim(),
        whatsappPhone: clinicWhatsapp.trim() || undefined,
        desc: clinicDesc.trim(),
      });
    }

    setProfileSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const toggleDay = (day: string) => {
    const next = new Set(selectedDays);
    if (next.has(day)) {
      if (next.size === 1) return;
      next.delete(day);
    } else {
      next.add(day);
    }
    setSelectedDays(next);
    setDaysInput(formatDaySet(next));
  };

  const applyPresetDays = (preset: 'Mon–Sat' | 'Mon–Fri' | 'Daily') => {
    const next = parseDaysToSet(preset);
    setSelectedDays(next);
    setDaysInput(preset);
  };

  const handleHoursDropdownChange = (nextStart: string, nextEnd: string) => {
    setStartHour(nextStart);
    setEndHour(nextEnd);
    setHoursInput(`${nextStart}–${nextEnd}`);
  };

  const handleSaveAvailability = (e: React.FormEvent) => {
    e.preventDefault();
    const nextDays = daysInput.trim() || 'Mon–Sat';
    const nextHours = hoursInput.trim() || '9:00 AM–1:00 PM';
    saveDoctor({
      ...doctor,
      today: availableToday,
      days: nextDays,
      hours: nextHours,
    });
    setProfileDays(nextDays);
    setProfileHours(nextHours);
  };

  const previewSlots = slotList(hoursInput);

  // Reusable "Patients to See Today" table matching exact requested fields & actions
  const renderPatientsTable = (
    rows: Appointment[],
    options: { showDate?: boolean; showComplete?: boolean; emptyMessage: string }
  ) => {
    if (rows.length === 0) {
      return (
        <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center">
          <p className="text-sm text-[#516678]">{options.emptyMessage}</p>
        </div>
      );
    }

    return (
      <div className="space-y-3 md:space-y-0">
        {/* Mobile Card View */}
        <div className="space-y-3 md:hidden">
          {rows.map((a) => (
            <article key={`doc-mob-${a.id}`} className="sc-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF3F7] pb-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-primary tabular-nums">
                      {formatToken(a.token)}
                    </span>
                    <span className="font-mono text-[11px] text-[#6E8294]">{a.id}</span>
                    {a.walkIn && (
                      <span className="rounded bg-brand-accent-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-accent">
                        Walk-in
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-bold text-brand-primary">{a.patientName}</div>
                  <div className="text-xs text-[#6E8294] tabular-nums">
                    {a.age} yrs · {a.gender}
                  </div>
                </div>
                <StatusBadge status={a.status} />
              </div>

              <div className="mt-2.5 space-y-1 text-xs text-[#193247]">
                <div className="font-medium tabular-nums">
                  {options.showDate ? `${formatShortDate(a.date)} · ` : ''}
                  {formatSlot24To12(a.time)}
                </div>
                <div className="text-[#516678]">{a.visitType || 'In-clinic Consultation'}</div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#EEF3F7] pt-3">
                <button
                  type="button"
                  onClick={() => navigate('appointment-detail', { appointmentId: a.id })}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  <Eye className="h-3.5 w-3.5" />
                  View Details
                </button>
                {options.showComplete && a.status === 'Accepted' && (
                  <button
                    type="button"
                    onClick={() => handleMarkCompleted(a)}
                    className="sc-btn sc-btn-sm bg-brand-accent text-white hover:bg-[#0B837A]"
                  >
                    <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                    Mark Completed
                  </button>
                )}
                {a.status === 'Completed' && (
                  <button
                    type="button"
                    onClick={() => openSlip(a.id)}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Slip
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="sc-card hidden overflow-hidden md:block">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                  <th className="px-4 py-3">Token Number</th>
                  <th className="px-4 py-3">Patient Name</th>
                  <th className="px-4 py-3">Age</th>
                  {options.showDate && <th className="px-4 py-3">Date</th>}
                  <th className="px-4 py-3">Appointment Time</th>
                  <th className="px-4 py-3">Visit Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {rows.map((a) => (
                  <tr key={a.id} className="transition hover:bg-brand-bg/75">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-brand-primary tabular-nums">
                      <div>{formatToken(a.token)}</div>
                      <div className="mt-0.5 font-mono text-[10px] font-medium text-[#6E8294]">{a.id}</div>
                      {a.walkIn && (
                        <div className="mt-0.5 font-sans text-[11px] font-semibold text-brand-accent">
                          Walk-in
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-primary">{a.patientName}</div>
                      <div className="text-xs text-[#6E8294] tabular-nums">{a.gender}</div>
                    </td>
                    <td className="px-4 py-3 text-[#193247] tabular-nums">{a.age} yrs</td>
                    {options.showDate && (
                      <td className="px-4 py-3 font-medium text-[#193247] tabular-nums">
                        {formatShortDate(a.date)}
                      </td>
                    )}
                    <td className="px-4 py-3 font-medium text-[#193247] tabular-nums">
                      {formatSlot24To12(a.time)}
                    </td>
                    <td className="px-4 py-3 text-[#193247]">
                      {a.visitType || 'In-clinic Consultation'}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={a.status} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => navigate('appointment-detail', { appointmentId: a.id })}
                          className="sc-btn sc-btn-secondary sc-btn-sm"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          View Details
                        </button>
                        {options.showComplete && a.status === 'Accepted' && (
                          <button
                            type="button"
                            onClick={() => handleMarkCompleted(a)}
                            className="sc-btn sc-btn-sm bg-brand-accent text-white hover:bg-[#0B837A]"
                          >
                            <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                            Mark Completed
                          </button>
                        )}
                        {a.status === 'Completed' && (
                          <button
                            type="button"
                            onClick={() => openSlip(a.id)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            Slip
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  };

  const handleAcceptRequest = (appointment: Appointment) => {
    const res = updateAppointmentStatus(
      appointment.id,
      'Accepted',
      'Doctor',
      `Accepted directly by ${doctor.name}`
    );
    if (res.ok) {
      const dest =
        appointment.date === today ? "Today's Appointments" : 'Upcoming Appointments';
      notify(
        `${appointment.patientName} accepted with Token ${formatToken(res.appointment.token)} — moved to ${dest} and synced with the Patient Dashboard.`,
        'info'
      );
    } else {
      notify(res.error, 'error');
    }
  };

  const handleConfirmDecline = (e: React.FormEvent) => {
    e.preventDefault();
    if (!declineTarget) return;
    const reasonText = declineReason.trim() || `Declined directly by ${doctor.name}`;
    const res = updateAppointmentStatus(declineTarget.id, 'Cancelled', 'Doctor', reasonText);
    if (res.ok) {
      notify(
        `Request for ${declineTarget.patientName} declined and updated on the Patient Dashboard.`,
        'info'
      );
      setDeclineTarget(null);
      setDeclineReason('');
    }
  };

  const handleSaveClinicInfo = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicName.trim()) {
      setClinicError('Clinic name is required.');
      return;
    }
    if (!clinicAddress.trim() || !clinicCity.trim()) {
      setClinicError('Clinic address and city are required.');
      return;
    }
    setClinicError('');
    saveClinic({
      ...clinic,
      name: clinicName.trim(),
      address: clinicAddress.trim(),
      city: clinicCity.trim(),
      area: clinicArea.trim() || clinic.area,
      timings: clinicTimings.trim() || clinic.timings,
      phone: clinicPhone.trim() || undefined,
      whatsappPhone: clinicWhatsapp.trim() || undefined,
      email: clinicEmail.trim() || undefined,
      status: clinicStatus,
      desc: clinicDesc.trim(),
    });
    setClinicSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  };

  const renderDeclineModal = () => {
    if (!declineTarget) return null;
    return (
      <Modal
        title="Decline Appointment Request"
        subtitle={`${declineTarget.patientName} · ${formatShortDate(declineTarget.date)} at ${formatSlot24To12(declineTarget.time)}`}
        size="sm"
        onClose={() => {
          setDeclineTarget(null);
          setDeclineReason('');
        }}
      >
        <form onSubmit={handleConfirmDecline} className="space-y-4">
          <p className="text-xs leading-relaxed text-[#516678]">
            Declining this request changes its status to <strong>Cancelled</strong> immediately and
            updates the patient&apos;s dashboard.
          </p>
          <div>
            <label htmlFor="doc-decline-reason" className="sc-label">
              Reason (optional)
            </label>
            <textarea
              id="doc-decline-reason"
              rows={3}
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              placeholder="e.g., Unavailable at this hour — please book an afternoon slot."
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
              Keep Pending
            </button>
            <button type="submit" className="sc-btn sc-btn-danger sc-btn-sm">
              <X className="h-3.5 w-3.5" />
              Decline & Cancel
            </button>
          </div>
        </form>
      </Modal>
    );
  };

  // Pending review table (only shown for Small Clinics without a receptionist)
  const renderPendingDirectTable = (
    rows: Appointment[],
    heading: string,
    emptyMessage?: string
  ) => {
    if (hasReceptionist) return null;
    if (rows.length === 0 && !emptyMessage) return null;
    return (
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-brand-primary">{heading}</h2>
            <p className="text-xs text-[#516678]">
              No receptionist desk is assigned to {clinic.name}, so incoming booking requests arrive
              directly here. Accepted requests move immediately to Today&apos;s or Upcoming
              Appointments.
            </p>
          </div>
        </div>
        {rows.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center">
            <p className="text-sm text-[#516678]">{emptyMessage}</p>
          </div>
        ) : (
          <div className="space-y-3 md:space-y-0">
            {/* Mobile Cards */}
            <div className="space-y-3 md:hidden">
              {rows.map((a) => {
                const isToday = a.date === today;
                const payment = getPaymentForAppointment(a.id);
                const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
                const expired = isDeadlineExpired(a.confirmationDeadlineAt);
                return (
                  <article key={`dir-mob-${a.id}`} className="sc-card p-4">
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF3F7] pb-2.5">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-brand-primary">{a.patientName}</div>
                        <div className="text-xs text-[#6E8294] tabular-nums">
                          {a.age} yrs · {a.gender} · {a.mobile}
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <StatusBadge status={a.status} />
                        <PaymentStatusBadge status={paymentStatus} />
                      </div>
                    </div>
                    <div className="mt-2.5 space-y-1 text-xs text-[#193247]">
                      <div className="flex flex-wrap items-center gap-1.5 font-medium tabular-nums">
                        <span>{formatShortDate(a.date)} · {formatSlot24To12(a.time)}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isToday
                              ? 'bg-brand-accent-soft text-brand-accent'
                              : 'bg-[#EEF2F6] text-[#516678]'
                          }`}
                        >
                          {isToday ? 'Today' : 'Upcoming'}
                        </span>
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
                        onClick={() => handleAcceptRequest(a)}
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
                <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                      <th className="px-4 py-3">Patient Name</th>
                      <th className="px-4 py-3">Date &amp; Time</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Status / Payment</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E9EFF5]">
                    {rows.map((a) => {
                      const isToday = a.date === today;
                      const payment = getPaymentForAppointment(a.id);
                      const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
                      const expired = isDeadlineExpired(a.confirmationDeadlineAt);
                      return (
                        <tr key={a.id} className="hover:bg-brand-bg/75">
                          <td className="px-4 py-3">
                            <div className="font-semibold text-brand-primary">{a.patientName}</div>
                            <div className="text-[11px] text-[#6E8294]">{a.age} yrs · {a.gender}</div>
                          </td>
                          <td className="px-4 py-3 tabular-nums text-[#193247]">
                            <div className="flex items-center gap-1.5 font-medium">
                              {formatShortDate(a.date)} · {formatSlot24To12(a.time)}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  isToday
                                    ? 'bg-brand-accent-soft text-brand-accent'
                                    : 'bg-[#EEF2F6] text-[#516678]'
                                }`}
                              >
                                {isToday ? 'Today' : 'Upcoming'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3 tabular-nums text-[#193247]">{a.mobile}</td>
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
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={expired}
                                onClick={() => handleAcceptRequest(a)}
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
        )}
      </section>
    );
  };

  if (tab === 'My Calendar' || tab === 'My Schedule') {
    return (
      <>
        <SmartCalendar
          role="Doctor"
          appointments={doctorCalendarAppointments}
          allowDoctorActions={!hasReceptionist}
          title="My Calendar"
          subtitle={
            hasReceptionist
              ? `Your accepted appointments and completed consultations at ${clinic.name}.`
              : `Your accepted, completed, and direct pending requests at ${clinic.name}.`
          }
          onAcceptAppointment={handleAcceptRequest}
          onDeclineAppointment={(appt) => {
            setDeclineTarget(appt);
            setDeclineReason('');
          }}
          onCompleteAppointment={handleMarkCompleted}
        />
        {renderDeclineModal()}
      </>
    );
  }

  // TAB: CLINIC INFORMATION (for Small Clinic doctors with or without receptionist)
  if (tab === 'Clinic Information' && clinic.type === 'Small Clinic') {
    return (
      <form onSubmit={handleSaveClinicInfo} noValidate className="max-w-3xl space-y-6">
        <div className="sc-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">Clinic Information</h2>
              <p className="mt-0.5 text-xs text-[#516678]">
                Manage {clinic.name}&apos;s public details, opening hours, contact info, and status.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('clinic-detail', { clinicId: clinic.id })}
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              View Clinic Page
            </button>
          </div>

          {clinicError && (
            <div
              role="alert"
              className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
            >
              {clinicError}
            </div>
          )}

          {clinicSavedAt && !clinicError && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-4 py-2.5 text-xs font-semibold text-brand-accent">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Clinic information saved at {clinicSavedAt}.
            </div>
          )}

          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="solo-clinic-name" className="sc-label">
                Clinic Name *
              </label>
              <input
                id="solo-clinic-name"
                type="text"
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="sc-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="solo-clinic-address" className="sc-label">
                Address *
              </label>
              <input
                id="solo-clinic-address"
                type="text"
                value={clinicAddress}
                onChange={(e) => setClinicAddress(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-city" className="sc-label">
                City *
              </label>
              <input
                id="solo-clinic-city"
                type="text"
                value={clinicCity}
                onChange={(e) => setClinicCity(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-area" className="sc-label">
                Locality
              </label>
              <input
                id="solo-clinic-area"
                list="solo-clinic-areas"
                type="text"
                value={clinicArea}
                onChange={(e) => setClinicArea(e.target.value)}
                className="sc-input"
              />
              <datalist id="solo-clinic-areas">
                {BENGALURU_AREAS.map((a) => (
                  <option key={a.area} value={a.area} />
                ))}
              </datalist>
            </div>
            <div>
              <label htmlFor="solo-clinic-phone" className="sc-label">
                Contact Number
              </label>
              <input
                id="solo-clinic-phone"
                type="tel"
                value={clinicPhone}
                onChange={(e) => setClinicPhone(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-whatsapp" className="sc-label">
                WhatsApp Booking Contact (optional)
              </label>
              <input
                id="solo-clinic-whatsapp"
                type="tel"
                value={clinicWhatsapp}
                onChange={(e) => setClinicWhatsapp(e.target.value)}
                placeholder="Leave blank to disable WhatsApp booking"
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-email" className="sc-label">
                Email
              </label>
              <input
                id="solo-clinic-email"
                type="email"
                value={clinicEmail}
                onChange={(e) => setClinicEmail(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-timings" className="sc-label">
                Opening Hours
              </label>
              <input
                id="solo-clinic-timings"
                type="text"
                value={clinicTimings}
                onChange={(e) => setClinicTimings(e.target.value)}
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="solo-clinic-status" className="sc-label">
                Clinic Status
              </label>
              <select
                id="solo-clinic-status"
                value={clinicStatus}
                onChange={(e) => setClinicStatus(e.target.value as 'Open' | 'Temporarily Closed')}
                className="sc-select"
              >
                <option value="Open">Open</option>
                <option value="Temporarily Closed">Temporarily Closed</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="solo-clinic-desc" className="sc-label">
                Clinic Description
              </label>
              <textarea
                id="solo-clinic-desc"
                rows={3}
                value={clinicDesc}
                onChange={(e) => setClinicDesc(e.target.value)}
                className="sc-textarea"
              />
            </div>
          </div>
        </div>

        <button type="submit" className="sc-btn sc-btn-primary">
          <Save className="h-4 w-4" />
          Save Clinic Information
        </button>
      </form>
    );
  }

  // TAB: TODAY'S PATIENTS (Unified Today, Upcoming, Completed, Cancelled, Previous Week, Custom Date Range + Solo Pending Queue)
  if (
    tab === "Today's Patients" ||
    tab === "Today's Appointments" ||
    tab === 'Upcoming Appointments' ||
    tab === 'Pending Requests' ||
    tab === 'Pending requests' ||
    tab === 'History'
  ) {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Today&apos;s Patients &amp; Visit History ({filteredManagedAppointments.length})
            </h2>
            <p className="text-xs text-[#516678]">
              {hasReceptionist
                ? `Accepted consultations and completed visits assigned to ${doctor.name}.`
                : `Manage your accepted visits, history, walk-ins, and direct incoming requests at ${clinic.name}.`}
            </p>
          </div>
          {!hasReceptionist && (
            <button
              type="button"
              onClick={() => setWalkInOpen(true)}
              className="sc-btn sc-btn-primary sc-btn-sm"
            >
              <UserPlus className="h-3.5 w-3.5" />
              Register Walk-in
            </button>
          )}
        </div>

        {!hasReceptionist && allPendingRequests.length > 0 && (
          renderPendingDirectTable(
            allPendingRequests,
            `Pending Approval Requests (${allPendingRequests.length})`
          )
        )}

        <AppointmentFilterBar
          query={patientQuery}
          onQueryChange={setPatientQuery}
          queryPlaceholder="Search patient, token, visit type, or date..."
          scope={patientScope}
          onScopeChange={setPatientScope}
          defaultScope="today"
          allowedScopes={
            hasReceptionist
              ? ['all', 'today', 'upcoming', 'accepted', 'completed', 'cancelled', 'prevWeek', 'custom']
              : undefined
          }
          customStart={patientCustomStart}
          customEnd={patientCustomEnd}
          onCustomStartChange={setPatientCustomStart}
          onCustomEndChange={setPatientCustomEnd}
          extraActiveCount={visitTypeFilter !== 'All' ? 1 : 0}
          onClearAll={() => setVisitTypeFilter('All')}
          resultCount={filteredManagedAppointments.length}
          extraFilters={
            visitTypeOptions.length > 1 ? (
              <select
                value={visitTypeFilter}
                onChange={(e) => setVisitTypeFilter(e.target.value)}
                aria-label="Filter by visit type"
                className="sc-select w-full sm:w-auto"
              >
                <option value="All">All visit types</option>
                {visitTypeOptions.map((vt) => (
                  <option key={vt} value={vt}>
                    {vt}
                  </option>
                ))}
              </select>
            ) : undefined
          }
        />

        {renderPatientsTable(filteredManagedAppointments, {
          showDate: patientScope !== 'today',
          showComplete: true,
          emptyMessage:
            patientScope === 'today'
              ? hasReceptionist
                ? 'No accepted patients are waiting for you today.'
                : 'No accepted patient visits scheduled for today.'
              : 'No appointments match your selected filters.',
        })}

        {renderDeclineModal()}
        {walkInOpen && !hasReceptionist && (
          <WalkInModal
            clinic={clinic}
            doctors={[doctor]}
            defaultDoctorId={doctor.id}
            actorName={doctor.name}
            onClose={() => setWalkInOpen(false)}
          />
        )}
      </div>
    );
  }

  // TAB: MY PROFILE
  if (tab === 'My Profile' || tab === 'My profile') {
    const activePortrait = getDoctorPortrait(doctor);
    const hasVisiblePhoto = Boolean(activePortrait);
    const canRestoreStock =
      hasStockPortrait(doctor.id) && (Boolean(doctor.photoRemoved) || Boolean(doctor.photoDataUrl));
    const specialtyChoices = SPECIALTIES.includes(specialty)
      ? SPECIALTIES
      : [specialty, ...SPECIALTIES];
    const clearFieldError = (field: string) => {
      if (profileErrors[field]) {
        setProfileErrors((prev) => {
          const next = { ...prev };
          delete next[field];
          return next;
        });
      }
    };

    const previewDoctor = {
      ...doctor,
      name: fullName.trim() || doctor.name,
      gender,
      specialty,
    };

    return (
      <form onSubmit={handleSaveProfile} noValidate className="max-w-3xl space-y-6">
        <div className="sc-card p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">My Profile</h2>
              <p className="mt-0.5 text-xs text-[#516678]">
                Saved updates immediately appear in the public Doctor Directory and homepage
                Appointment Preview. All {allDoctorAppointments.length} appointment history record
                {allDoctorAppointments.length === 1 ? '' : 's'} remain preserved.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => navigate('doctor-detail', { doctorId: doctor.id })}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View in Directory
              </button>
              <button
                type="button"
                onClick={() => navigate('home')}
                className="sc-btn sc-btn-soft sc-btn-sm"
              >
                Appointment Preview
              </button>
            </div>
          </div>

          {profileSavedAt && Object.keys(profileErrors).length === 0 && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-4 py-2.5 text-xs font-semibold text-brand-accent">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Profile updated at {profileSavedAt}. Live across Doctor Directory and Appointment Preview.
            </div>
          )}

          {Object.keys(profileErrors).length > 0 && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-medium text-rose-700"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              Please review and fix the highlighted fields below before saving.
            </div>
          )}

          {/* Profile Photo & Avatar Section */}
          <div className="mt-5 flex flex-col gap-5 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 sm:flex-row sm:items-center">
            <DoctorAvatar doctor={previewDoctor} size="xl" />
            <div className="min-w-0 flex-1 space-y-2.5 text-sm">
              <div>
                <div className="font-display text-lg font-bold text-brand-primary">
                  {fullName.trim() || doctor.name}
                </div>
                <div className="text-xs font-semibold text-brand-accent">{specialty}</div>
                <div className="mt-0.5 text-xs text-[#516678]">
                  {clinic.name} · Reg. {doctor.reg} ·{' '}
                  {activePortrait
                    ? activePortrait.isStock
                      ? 'Illustrative demo portrait active (stock model only)'
                      : 'Custom uploaded photo active'
                    : 'Showing polished professional avatar'}
                </div>
              </div>
              <label className="flex cursor-pointer items-start gap-2 text-xs text-[#193247]">
                <input
                  type="checkbox"
                  checked={photoConsent}
                  onChange={(e) => {
                    setPhotoConsent(e.target.checked);
                    if (e.target.checked) setPhotoError('');
                  }}
                  className="mt-0.5 accent-brand-accent"
                />
                <span>
                  Optional photo upload: I confirm I have consent to display this portrait in this
                  local demo.
                </span>
              </label>
              {photoError && (
                <p role="alert" className="text-xs font-medium text-rose-700">
                  {photoError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <label className="sc-btn sc-btn-primary sc-btn-sm cursor-pointer">
                  <Upload className="h-3.5 w-3.5" />
                  {hasVisiblePhoto ? 'Replace Photo' : 'Upload Photo'}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handlePhotoUpload}
                    className="hidden"
                  />
                </label>
                <button
                  type="button"
                  disabled={!hasVisiblePhoto}
                  onClick={handleRemovePhoto}
                  className="sc-btn sc-btn-danger sc-btn-sm disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove Photo
                </button>
                {canRestoreStock && (
                  <button
                    type="button"
                    onClick={handleRestoreDemoPhoto}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Restore Demo Portrait
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Core Editable Fields */}
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="doc-profile-name" className="sc-label">
                Full Name *
              </label>
              <input
                id="doc-profile-name"
                type="text"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  clearFieldError('fullName');
                }}
                placeholder="Dr. Full Name"
                className={`sc-input ${profileErrors.fullName ? 'border-rose-400' : ''}`}
              />
              {profileErrors.fullName && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.fullName}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-gender" className="sc-label">
                Gender *
              </label>
              <select
                id="doc-profile-gender"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'Female' | 'Male' | 'Other')}
                className="sc-select"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label htmlFor="doc-profile-specialty" className="sc-label">
                Specialty *
              </label>
              <select
                id="doc-profile-specialty"
                value={specialty}
                onChange={(e) => {
                  setSpecialty(e.target.value);
                  clearFieldError('specialty');
                }}
                className={`sc-select ${profileErrors.specialty ? 'border-rose-400' : ''}`}
              >
                {specialtyChoices.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
              </select>
              {profileErrors.specialty && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.specialty}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-qualification" className="sc-label">
                Qualification *
              </label>
              <input
                id="doc-profile-qualification"
                type="text"
                value={qualification}
                onChange={(e) => {
                  setQualification(e.target.value);
                  clearFieldError('qualification');
                }}
                placeholder="MBBS, MD"
                className={`sc-input ${profileErrors.qualification ? 'border-rose-400' : ''}`}
              />
              {profileErrors.qualification && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.qualification}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-experience" className="sc-label">
                Experience *
              </label>
              <input
                id="doc-profile-experience"
                type="text"
                value={experience}
                onChange={(e) => {
                  setExperience(e.target.value);
                  clearFieldError('experience');
                }}
                placeholder="e.g., 8 years"
                className={`sc-input ${profileErrors.experience ? 'border-rose-400' : ''}`}
              />
              {profileErrors.experience && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.experience}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-fee" className="sc-label">
                Consultation Fee *
              </label>
              <input
                id="doc-profile-fee"
                type="text"
                value={fee}
                onChange={(e) => {
                  setFee(e.target.value);
                  clearFieldError('fee');
                }}
                placeholder="₹600"
                className={`sc-input tabular-nums ${profileErrors.fee ? 'border-rose-400' : ''}`}
              />
              {profileErrors.fee && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.fee}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-days" className="sc-label">
                Available Days *
              </label>
              <input
                id="doc-profile-days"
                type="text"
                value={profileDays}
                onChange={(e) => {
                  setProfileDays(e.target.value);
                  clearFieldError('days');
                }}
                placeholder="Mon–Sat"
                className={`sc-input ${profileErrors.days ? 'border-rose-400' : ''}`}
              />
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {(['Mon–Sat', 'Mon–Fri', 'Daily'] as const).map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setProfileDays(preset);
                      clearFieldError('days');
                    }}
                    className="rounded-md border border-[#DCE5EE] bg-brand-bg px-2 py-0.5 text-[11px] font-medium text-[#516678] hover:border-brand-accent hover:text-brand-accent cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>
              {profileErrors.days && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.days}</p>
              )}
            </div>

            <div>
              <label htmlFor="doc-profile-hours" className="sc-label">
                Available Times *
              </label>
              <input
                id="doc-profile-hours"
                type="text"
                value={profileHours}
                onChange={(e) => {
                  setProfileHours(e.target.value);
                  clearFieldError('hours');
                }}
                placeholder="9:00 AM–1:00 PM"
                className={`sc-input tabular-nums ${profileErrors.hours ? 'border-rose-400' : ''}`}
              />
              <p className="mt-1 text-[11px] text-[#6E8294]">
                Format: 9:00 AM–1:00 PM (powers Appointment Preview slots)
              </p>
              {profileErrors.hours && (
                <p className="mt-1 text-xs text-rose-700">{profileErrors.hours}</p>
              )}
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="doc-profile-languages" className="sc-label">
                Languages (optional)
              </label>
              <input
                id="doc-profile-languages"
                type="text"
                value={languages}
                onChange={(e) => setLanguages(e.target.value)}
                placeholder="English, Hindi"
                className="sc-input"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="doc-profile-intro" className="sc-label">
                Professional Bio (optional)
              </label>
              <textarea
                id="doc-profile-intro"
                rows={3}
                value={intro}
                onChange={(e) => setIntro(e.target.value)}
                className="sc-textarea"
                placeholder="Brief clinical background and focus areas"
              />
            </div>
          </div>
        </div>

        {clinic.type === 'Small Clinic' && (
          <div className="sc-card p-6">
            <h3 className="font-display text-base font-bold text-brand-primary">
              Small Clinic Details
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="small-clinic-name" className="sc-label">
                  Clinic name *
                </label>
                <input
                  id="small-clinic-name"
                  type="text"
                  value={clinicName}
                  onChange={(e) => {
                    setClinicName(e.target.value);
                    clearFieldError('clinicName');
                  }}
                  className={`sc-input ${profileErrors.clinicName ? 'border-rose-400' : ''}`}
                />
                {profileErrors.clinicName && (
                  <p className="mt-1 text-xs text-rose-700">{profileErrors.clinicName}</p>
                )}
              </div>
              <div>
                <label htmlFor="small-clinic-phone" className="sc-label">
                  Phone (demo)
                </label>
                <input
                  id="small-clinic-phone"
                  type="text"
                  value={clinicPhone}
                  onChange={(e) => setClinicPhone(e.target.value)}
                  className="sc-input tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="small-clinic-whatsapp" className="sc-label">
                  WhatsApp Booking Contact (optional)
                </label>
                <input
                  id="small-clinic-whatsapp"
                  type="tel"
                  value={clinicWhatsapp}
                  onChange={(e) => setClinicWhatsapp(e.target.value)}
                  placeholder="Leave blank to disable"
                  className="sc-input tabular-nums"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="small-clinic-address" className="sc-label">
                  Address
                </label>
                <input
                  id="small-clinic-address"
                  type="text"
                  value={clinicAddress}
                  onChange={(e) => setClinicAddress(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="small-clinic-timings" className="sc-label">
                  Timings
                </label>
                <input
                  id="small-clinic-timings"
                  type="text"
                  value={clinicTimings}
                  onChange={(e) => setClinicTimings(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="small-clinic-desc" className="sc-label">
                  Clinic description
                </label>
                <textarea
                  id="small-clinic-desc"
                  rows={2}
                  value={clinicDesc}
                  onChange={(e) => setClinicDesc(e.target.value)}
                  className="sc-textarea"
                />
              </div>
            </div>
          </div>
        )}

        {/* Integrated Availability Settings inside My Profile */}
        <div className="sc-card space-y-5 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE5EE] pb-4">
            <div>
              <h3 className="font-display text-base font-bold text-brand-primary">
                Availability Settings
              </h3>
              <p className="mt-0.5 text-xs text-[#516678]">
                Manage your live today status, weekly consulting days, and 30-minute time slots.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2.5 rounded-xl border border-[#DCE5EE] bg-brand-bg px-3.5 py-2">
              <input
                type="checkbox"
                checked={availableToday}
                onChange={(e) => setAvailableToday(e.target.checked)}
                className="h-4 w-4 accent-brand-accent"
              />
              <span className="text-xs font-semibold text-brand-primary">
                {availableToday ? 'Available Today' : 'Unavailable Today'}
              </span>
            </label>
          </div>

          <div>
            <div className="text-xs font-bold uppercase tracking-wide text-[#516678]">
              Consulting Days
            </div>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {WEEK_DAYS.map((day) => {
                const active = selectedDays.has(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      const next = new Set(selectedDays);
                      if (next.has(day)) {
                        if (next.size === 1) return;
                        next.delete(day);
                      } else {
                        next.add(day);
                      }
                      const label = formatDaySet(next);
                      setSelectedDays(next);
                      setDaysInput(label);
                      setProfileDays(label);
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                        : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-primary/30'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
              {(['Mon–Sat', 'Mon–Fri', 'Daily'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => {
                    const next = parseDaysToSet(preset);
                    setSelectedDays(next);
                    setDaysInput(preset);
                    setProfileDays(preset);
                  }}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="sc-label">Start Time</label>
              <select
                value={startHour}
                onChange={(e) => {
                  const next = `${e.target.value}–${endHour}`;
                  setStartHour(e.target.value);
                  setHoursInput(next);
                  setProfileHours(next);
                }}
                className="sc-select"
              >
                {HOUR_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="sc-label">End Time</label>
              <select
                value={endHour}
                onChange={(e) => {
                  const next = `${startHour}–${e.target.value}`;
                  setEndHour(e.target.value);
                  setHoursInput(next);
                  setProfileHours(next);
                }}
                className="sc-select"
              >
                {HOUR_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-brand-primary">
              <Clock className="h-3.5 w-3.5 text-brand-accent" />
              Generated 30-minute Appointment Slots ({slotList(profileHours).length})
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {slotList(profileHours).map((slot) => (
                <span
                  key={slot}
                  className="rounded-md border border-[#DCE5EE] bg-white px-2 py-0.5 text-[11px] font-medium text-[#193247] tabular-nums"
                >
                  {formatSlot24To12(slot)}
                </span>
              ))}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-[#516678]">
            <ShieldCheck className="h-4 w-4 text-brand-accent" />
            Appointment history is never modified when updating your profile or availability.
          </div>
          <button type="submit" className="sc-btn sc-btn-primary">
            <Save className="h-4 w-4" />
            Save Profile &amp; Availability
          </button>
        </div>
      </form>
    );
  }

  // TAB: AVAILABILITY
  if (tab === 'Availability') {
    return (
      <form onSubmit={handleSaveAvailability} className="max-w-3xl space-y-6">
        <div className="sc-card flex flex-wrap items-center justify-between gap-4 p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">Today&apos;s Status</h2>
            <p className="mt-0.5 text-xs text-[#516678]">
              Controls your live availability badge in the public doctor directory and receptionist desk.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-3 rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-2.5">
            <input
              type="checkbox"
              checked={availableToday}
              onChange={(e) => setAvailableToday(e.target.checked)}
              className="h-4 w-4 accent-brand-accent"
            />
            <span className="text-sm font-semibold text-brand-primary">
              {availableToday ? 'Available Today' : 'Unavailable Today'}
            </span>
          </label>
        </div>

        <div className="sc-card space-y-5 p-6">
          <div>
            <h3 className="font-display text-base font-bold text-brand-primary">Consulting Days</h3>
            <p className="mt-0.5 text-xs text-[#516678]">
              Select your weekly consultation days or apply a quick preset.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              {WEEK_DAYS.map((day) => {
                const active = selectedDays.has(day);
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => toggleDay(day)}
                    className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
                      active
                        ? 'border-brand-accent bg-brand-accent-soft text-brand-accent'
                        : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-primary/30'
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#6E8294]">Presets:</span>
              {(['Mon–Sat', 'Mon–Fri', 'Daily'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => applyPresetDays(preset)}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  {preset}
                </button>
              ))}
            </div>
            <div className="mt-3 max-w-xs">
              <label className="sc-label">Displayed Days Label</label>
              <input
                type="text"
                value={daysInput}
                onChange={(e) => {
                  setDaysInput(e.target.value);
                  setSelectedDays(parseDaysToSet(e.target.value));
                }}
                className="sc-input"
                placeholder="Mon–Sat"
              />
            </div>
          </div>

          <div className="border-t border-[#DCE5EE] pt-5">
            <h3 className="font-display text-base font-bold text-brand-primary">Consulting Hours</h3>
            <p className="mt-0.5 text-xs text-[#516678]">
              Appointment slots are generated automatically at 30-minute intervals.
            </p>
            <div className="mt-3 grid gap-4 sm:grid-cols-3">
              <div>
                <label className="sc-label">Start Time</label>
                <select
                  value={startHour}
                  onChange={(e) => handleHoursDropdownChange(e.target.value, endHour)}
                  className="sc-select"
                >
                  {HOUR_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="sc-label">End Time</label>
                <select
                  value={endHour}
                  onChange={(e) => handleHoursDropdownChange(startHour, e.target.value)}
                  className="sc-select"
                >
                  {HOUR_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="sc-label">Hours Summary</label>
                <input
                  type="text"
                  value={hoursInput}
                  onChange={(e) => setHoursInput(e.target.value)}
                  className="sc-input"
                  placeholder="9:00 AM–1:00 PM"
                />
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-brand-primary">
                <Clock className="h-3.5 w-3.5 text-brand-accent" />
                Generated Appointment Slots ({previewSlots.length})
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {previewSlots.map((slot) => (
                  <span
                    key={slot}
                    className="rounded-md border border-[#DCE5EE] bg-white px-2.5 py-1 text-xs font-medium text-[#193247] tabular-nums"
                  >
                    {formatSlot24To12(slot)}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>

        <button type="submit" className="sc-btn sc-btn-primary">
          <Save className="h-4 w-4" />
          Save Availability
        </button>
      </form>
    );
  }

  // TAB: OVERVIEW (concise: 4 KPI cards + quick actions + workflow summary, no repeated full lists)
  return (
    <div className="space-y-6">
      {/* Doctor Identity Banner */}
      <div className="sc-card flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <DoctorAvatar doctor={doctor} size="xl" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-brand-primary">{doctor.name}</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                  doctor.today
                    ? 'bg-brand-accent-soft text-brand-accent'
                    : 'bg-[#EEF2F6] text-[#516678]'
                }`}
              >
                {doctor.today ? 'Available Today' : 'Unavailable Today'}
              </span>
            </div>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#193247]">
              <span className="inline-flex items-center gap-1.5 font-semibold text-brand-accent">
                <Stethoscope className="h-4 w-4 shrink-0" strokeWidth={1.9} />
                {doctor.specialty}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#516678]">
                <Hospital className="h-4 w-4 shrink-0 text-brand-primary" strokeWidth={1.9} />
                {clinic.name}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#6E8294]">
              {doctor.days} · {doctor.hours} · Fee {doctor.fee}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('My Calendar')}
            className="sc-btn sc-btn-soft sc-btn-sm"
          >
            <Calendar className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            My Calendar
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("Today's Patients")}
            className="sc-btn sc-btn-primary sc-btn-sm"
          >
            {!hasReceptionist && allPendingRequests.length > 0
              ? `Today's Patients (${allPendingRequests.length} Pending)`
              : `Today's Patients (${remainingTodayCount})`}
          </button>
        </div>
      </div>

      {/* 4 EXACT REQUESTED OVERVIEW CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Today's Patients"
          value={totalTodayCount}
          hint={formatShortDate(today)}
          tone="teal"
        />
        <StatCard
          label="Completed Visits Today"
          value={completedTodayCount}
          hint="Marked completed today"
          tone="emerald"
        />
        <StatCard
          label="Remaining Patients Today"
          value={remainingTodayCount}
          hint="Accepted & waiting today"
          tone="amber"
        />
        <StatCard
          label="Next Appointment"
          value={nextAppointment ? formatSlot24To12(nextAppointment.time) : 'Clear'}
          hint={
            nextAppointment
              ? `${nextAppointment.patientName} · ${formatShortDate(nextAppointment.date)}`
              : 'No upcoming accepted visit'
          }
          tone="sky"
        />
      </div>

      {/* Previous Week Summary + Workflow Indicator */}
      <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="sc-card p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wide text-brand-accent">
                Previous Week Summary
              </div>
              <div className="mt-1 font-display text-base font-bold text-brand-primary">
                {formatShortDate(prevWeekStart)} – {formatShortDate(prevWeekEnd)} (Monday–Sunday)
              </div>
            </div>
            <Calendar className="h-5 w-5 shrink-0 text-brand-accent" strokeWidth={1.9} />
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-brand-bg p-3">
              <div className="font-display text-lg font-bold tabular-nums text-brand-primary">
                {previousWeekStats.total}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Total Visits</div>
            </div>
            <div className="rounded-xl bg-brand-accent-soft p-3">
              <div className="font-display text-lg font-bold tabular-nums text-brand-accent">
                {previousWeekStats.completed}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Completed</div>
            </div>
            <div className="rounded-xl bg-brand-bg p-3">
              <div className="font-display text-lg font-bold tabular-nums text-brand-secondary">
                {previousWeekStats.accepted}
              </div>
              <div className="text-[11px] font-medium text-[#516678]">Accepted</div>
            </div>
          </div>
        </div>

        <div className="sc-card flex flex-col justify-between p-5">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-brand-primary">
              {hasReceptionist ? (
                <ShieldCheck className="h-4 w-4 text-brand-accent" />
              ) : (
                <ClipboardCheck className="h-4 w-4 text-brand-accent" />
              )}
              {hasReceptionist ? 'Appointment Workflow' : 'Solo Doctor Management'}
            </div>
            <p className="mt-2 text-xs leading-relaxed text-[#516678]">
              {hasReceptionist
                ? `Managed via ${clinic.receptionistName || 'Front Desk'}. Only accepted appointments and completed visits assigned to ${doctor.name} appear in your queue and calendar.`
                : `No receptionist is assigned to ${clinic.name}. You have ${allPendingRequests.length} pending request${allPendingRequests.length === 1 ? '' : 's'} ready to review inside Today's Patients or My Calendar.`}
            </p>
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setActiveTab('My Profile')}
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              <UserRound className="h-3.5 w-3.5" />
              Profile &amp; Availability
            </button>
            {!hasReceptionist && (
              <button
                type="button"
                onClick={() => setWalkInOpen(true)}
                className="sc-btn sc-btn-soft sc-btn-sm"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register Walk-in
              </button>
            )}
          </div>
        </div>
      </div>

      {renderDeclineModal()}
      {walkInOpen && !hasReceptionist && (
        <WalkInModal
          clinic={clinic}
          doctors={[doctor]}
          defaultDoctorId={doctor.id}
          actorName={doctor.name}
          onClose={() => setWalkInOpen(false)}
        />
      )}
    </div>
  );
};
