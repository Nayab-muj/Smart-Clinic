import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Save,
  RotateCcw,
  Search,
  CheckCircle2,
  ArrowRight,
  Clock,
  ShieldCheck,
  Info,
  Eye,
  Pencil,
  Trash2,
  Hospital,
  Headset,
} from 'lucide-react';
import { AppointmentStatus, DashboardTab, Doctor } from '../../types/clinic';
import { useClinic } from '../../context/ClinicContext';
import { SPECIALTIES } from '../../data/seedData';
import { todayKey } from '../../utils/storage';
import { AppointmentFilterBar } from '../AppointmentFilterBar';
import {
  AppointmentScopeFilter,
  filterAppointmentsByScope,
} from '../../utils/appointmentFilters';
import { AppointmentTable } from '../AppointmentTable';
import { DoctorAvatar } from '../DoctorAvatar';
import { DoctorFormModal, DoctorViewModal } from '../DoctorFormModal';
import { StatCard } from './StatCard';
import { SmartCalendar } from '../SmartCalendar';
import {
  ClinicPaymentsSettlementPanel,
  ClinicSubscriptionPanel,
} from '../ClinicPaymentsSettingsPanels';

export const HospitalAdminDashboard: React.FC<{ tab: DashboardTab }> = ({ tab }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    saveClinic,
    saveDoctor,
    toggleDoctorActive,
    setActiveTab,
    openClinicWorkspace,
    openConfirm,
    navigate,
    loginAs,
    isAccountAvailable,
    notify,
  } = useClinic();

  // Strictly scoped to the signed-in Clinic Head's own clinic
  const clinic = me?.role === 'Hospital Admin' && me.clinicId ? getClinic(me.clinicId) : undefined;
  const today = todayKey();

  const clinicDoctors = useMemo(
    () => (clinic ? db.doctors.filter((d) => d.clinicId === clinic.id) : []),
    [db.doctors, clinic]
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

  const receptionistAccount = useMemo(
    () =>
      clinic
        ? db.accounts.find(
            (a) => a.clinicId === clinic.id && a.role === 'Receptionist' && isAccountAvailable(a)
          )
        : undefined,
    [db.accounts, clinic, isAccountAvailable]
  );

  // Calculated Overview Metrics (always live from real clinic records)
  const metrics = useMemo(() => {
    const totalDoctors = clinicDoctors.length;
    const activeDoctors = clinicDoctors.filter((d) => d.active !== false).length;
    const totalAppointments = clinicAppointments.length;
    const todaysAppointments = clinicAppointments.filter((a) => a.date === today).length;
    const pending = clinicAppointments.filter((a) => a.status === 'Pending').length;
    const accepted = clinicAppointments.filter((a) => a.status === 'Accepted').length;
    const completed = clinicAppointments.filter((a) => a.status === 'Completed').length;
    const cancelled = clinicAppointments.filter((a) => a.status === 'Cancelled').length;
    return {
      totalDoctors,
      activeDoctors,
      totalAppointments,
      todaysAppointments,
      pending,
      accepted,
      completed,
      cancelled,
    };
  }, [clinicDoctors, clinicAppointments, today]);

  // Clinic Profile form state
  const [cName, setCName] = useState(clinic?.name || '');
  const [cCity, setCCity] = useState(clinic?.city || 'Bengaluru');
  const [cArea, setCArea] = useState(clinic?.area || '');
  const [cAddress, setCAddress] = useState(clinic?.address || '');
  const [cTimings, setCTimings] = useState(clinic?.timings || '');
  const [cPhone, setCPhone] = useState(clinic?.phone || '');
  const [cWhatsapp, setCWhatsapp] = useState(clinic?.whatsappPhone || '');
  const [cEmail, setCEmail] = useState(clinic?.email || '');
  const [cStatus, setCStatus] = useState<'Open' | 'Temporarily Closed'>(clinic?.status || 'Open');
  const [cDesc, setCDesc] = useState(clinic?.desc || '');
  const [cSpecialties, setCSpecialties] = useState<string[]>(
    clinic?.specialties && clinic.specialties.length > 0
      ? clinic.specialties
      : clinic?.specialty
      ? [clinic.specialty]
      : ['General Medicine']
  );
  const [billingSubTab, setBillingSubTab] = useState<'subscription' | 'payments'>('subscription');

  // Receptionist form state
  const [recName, setRecName] = useState(clinic?.receptionistName || receptionistAccount?.name || '');
  const [recPhone, setRecPhone] = useState(
    clinic?.receptionistPhone || receptionistAccount?.phone || clinic?.phone || ''
  );

  // Doctor Management modal & filter state
  const [doctorModal, setDoctorModal] = useState<
    | null
    | { mode: 'add' }
    | { mode: 'edit'; doctor: Doctor }
    | { mode: 'view'; doctor: Doctor }
  >(null);
  const [doctorSearch, setDoctorSearch] = useState('');
  const [doctorStatusFilter, setDoctorStatusFilter] = useState<'Active' | 'All' | 'Removed'>('Active');

  // Appointments filters (including history scope & date range)
  const [apptQuery, setApptQuery] = useState('');
  const [apptScope, setApptScope] = useState<AppointmentScopeFilter>('all');
  const [apptCustomStart, setApptCustomStart] = useState('');
  const [apptCustomEnd, setApptCustomEnd] = useState('');
  const [apptDoctorFilter, setApptDoctorFilter] = useState('All');

  // Keep local form values synced if user switches between different Clinic Head accounts
  useEffect(() => {
    if (!clinic) return;
    setCName(clinic.name || '');
    setCCity(clinic.city || 'Bengaluru');
    setCArea(clinic.area || '');
    setCAddress(clinic.address || '');
    setCTimings(clinic.timings || '');
    setCPhone(clinic.phone || '');
    setCWhatsapp(clinic.whatsappPhone || '');
    setCEmail(clinic.email || '');
    setCStatus(clinic.status || 'Open');
    setCDesc(clinic.desc || '');
    setCSpecialties(
      clinic.specialties && clinic.specialties.length > 0
        ? clinic.specialties
        : clinic.specialty
        ? [clinic.specialty]
        : ['General Medicine']
    );
    setRecName(clinic.receptionistName || receptionistAccount?.name || '');
    setRecPhone(clinic.receptionistPhone || receptionistAccount?.phone || clinic.phone || '');
  }, [clinic, receptionistAccount]);

  const filteredAppointments = useMemo(() => {
    const q = apptQuery.trim().toLowerCase();
    const scoped = filterAppointmentsByScope(
      clinicAppointments,
      apptScope,
      apptCustomStart,
      apptCustomEnd,
      today
    );
    return scoped.filter((a) => {
      if (apptDoctorFilter !== 'All' && a.doctorId !== apptDoctorFilter) return false;
      if (!q) return true;
      const doc = getDoctor(a.doctorId);
      return (
        a.patientName.toLowerCase().includes(q) ||
        a.id.toLowerCase().includes(q) ||
        String(a.token).includes(q) ||
        (doc?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [
    clinicAppointments,
    apptScope,
    apptCustomStart,
    apptCustomEnd,
    apptDoctorFilter,
    apptQuery,
    today,
    getDoctor,
  ]);

  const filteredDoctors = useMemo(() => {
    const q = doctorSearch.trim().toLowerCase();
    return clinicDoctors.filter((doc) => {
      const isActive = doc.active !== false;
      if (doctorStatusFilter === 'Active' && !isActive) return false;
      if (doctorStatusFilter === 'Removed' && isActive) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.specialty.toLowerCase().includes(q) ||
        doc.qualification.toLowerCase().includes(q)
      );
    });
  }, [clinicDoctors, doctorSearch, doctorStatusFilter]);

  if (!clinic) {
    return (
      <div className="sc-card p-6 text-center">
        <p className="font-display text-base font-bold text-brand-primary">No clinic assigned</p>
        <p className="mt-1 text-sm text-[#516678]">
          This Clinic Head account is not linked to an active Large Clinic record.
        </p>
      </div>
    );
  }

  const toggleSpecialty = (sp: string) => {
    setCSpecialties((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp]
    );
  };

  const handleToggleDoctorToday = (doctorId: string) => {
    const doc = clinicDoctors.find((d) => d.id === doctorId);
    if (!doc) return;
    saveDoctor({ ...doc, today: !doc.today });
  };

  const countAppointmentsForDoctor = (doctorId: string) =>
    clinicAppointments.filter((a) => a.doctorId === doctorId).length;

  const handleConfirmRemoveDoctor = (doc: Doctor) => {
    const count = countAppointmentsForDoctor(doc.id);
    openConfirm({
      title: `Remove ${doc.name}?`,
      message: `${doc.name} will be removed from the public doctor directory and the Doctor Dashboard selector immediately. ${
        count > 0
          ? `All ${count} historical appointment ${count === 1 ? 'record' : 'records'} will be safely preserved.`
          : 'No historical appointments will be deleted.'
      }`,
      confirmLabel: 'Remove Doctor',
      danger: true,
      onConfirm: () => toggleDoctorActive(doc.id, false),
    });
  };

  const renderDoctorModals = () => {
    if (!doctorModal) return null;
    if (doctorModal.mode === 'add') {
      return (
        <DoctorFormModal
          mode="add"
          clinic={clinic}
          onSave={saveDoctor}
          onClose={() => setDoctorModal(null)}
          onError={(msg) => notify(msg, 'error')}
        />
      );
    }
    if (doctorModal.mode === 'edit') {
      return (
        <DoctorFormModal
          mode="edit"
          clinic={clinic}
          doctor={doctorModal.doctor}
          onSave={saveDoctor}
          onClose={() => setDoctorModal(null)}
          onError={(msg) => notify(msg, 'error')}
        />
      );
    }
    return (
      <DoctorViewModal
        doctor={doctorModal.doctor}
        clinic={clinic}
        appointmentCount={countAppointmentsForDoctor(doctorModal.doctor.id)}
        onClose={() => setDoctorModal(null)}
        onEdit={() => setDoctorModal({ mode: 'edit', doctor: doctorModal.doctor })}
        onViewPublicProfile={() => {
          const id = doctorModal.doctor.id;
          setDoctorModal(null);
          navigate('doctor-detail', { doctorId: id });
        }}
      />
    );
  };

  const handleSaveClinicProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (cSpecialties.length === 0) {
      notify('Please keep at least one medical specialty selected.', 'error');
      return;
    }
    saveClinic({
      ...clinic,
      name: cName.trim() || clinic.name,
      city: cCity.trim() || clinic.city,
      area: cArea.trim() || clinic.area,
      address: cAddress.trim() || clinic.address,
      timings: cTimings.trim() || clinic.timings,
      phone: cPhone.trim(),
      whatsappPhone: cWhatsapp.trim() || undefined,
      email: cEmail.trim(),
      specialty: cSpecialties.length > 1 ? 'Multispeciality' : cSpecialties[0],
      specialties: cSpecialties,
      status: cStatus,
      desc: cDesc.trim(),
      receptionist: true, // Large Clinics always retain their receptionist
    });
  };

  const handleSaveReceptionist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim()) {
      notify('Receptionist desk name cannot be empty for a Large Clinic.', 'error');
      return;
    }
    saveClinic({
      ...clinic,
      receptionist: true,
      receptionistName: recName.trim(),
      receptionistPhone: recPhone.trim(),
    });
  };

  // TAB: DOCTORS
  if (tab === 'Doctors') {
    const removedCount = clinicDoctors.filter((d) => d.active === false).length;

    return (
      <div className="space-y-5">
        {/* Toolbar: Summary, Search, Filter & Add Doctor CTA */}
        <div className="sc-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">
                Doctor Management — {clinic.name}
              </h2>
              <p className="mt-0.5 text-xs text-[#516678]">
                Add, view, edit, or remove doctors. New doctors sync automatically to the public
                directory and Doctor Dashboard selector.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setDoctorModal({ mode: 'add' })}
              className="sc-btn sc-btn-primary"
            >
              <Plus className="h-4 w-4" />
              Add Doctor
            </button>
          </div>

          <div className="mt-4 flex flex-col gap-3 border-t border-[#DCE5EE] pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 sm:max-w-sm">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={doctorSearch}
                onChange={(e) => setDoctorSearch(e.target.value)}
                placeholder="Search by doctor name or specialty..."
                className="sc-input pl-11 pr-3"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'Active', label: `Active (${metrics.activeDoctors})` },
                  { id: 'All', label: `All (${metrics.totalDoctors})` },
                  { id: 'Removed', label: `Removed (${removedCount})` },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDoctorStatusFilter(item.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer tabular-nums transition ${
                    doctorStatusFilter === item.id
                      ? 'border-brand-primary bg-brand-primary text-white'
                      : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent hover:text-brand-primary'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Doctors Table */}
        <div className="sc-card overflow-hidden">
          {filteredDoctors.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="text-sm font-semibold text-brand-primary">
                {clinicDoctors.length === 0
                  ? 'No doctors added to this clinic yet.'
                  : 'No doctors match this search or filter.'}
              </p>
              <p className="mt-1 text-xs text-[#516678]">
                {clinicDoctors.length === 0
                  ? 'Add your first doctor to list them in the directory and enable their Doctor Dashboard.'
                  : 'Try clearing your search text or switching the status filter.'}
              </p>
              {clinicDoctors.length === 0 && (
                <button
                  type="button"
                  onClick={() => setDoctorModal({ mode: 'add' })}
                  className="sc-btn sc-btn-primary mt-4"
                >
                  <Plus className="h-4 w-4" />
                  Add First Doctor
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-sm">
                <thead className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                  <tr>
                    <th className="px-4 py-3">Doctor</th>
                    <th className="px-4 py-3">Specialty</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Fee</th>
                    <th className="px-4 py-3">Today</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E9EFF5]">
                  {filteredDoctors.map((doc) => {
                    const isActive = doc.active !== false;
                    return (
                      <tr key={doc.id} className="transition hover:bg-brand-bg/70">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <DoctorAvatar doctor={doc} size="sm" />
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setDoctorModal({ mode: 'view', doctor: doc })}
                                className="truncate font-semibold text-brand-primary cursor-pointer hover:text-brand-accent"
                              >
                                {doc.name}
                              </button>
                              <div className="truncate text-xs text-[#516678]">
                                {doc.qualification} · {doc.experience}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-[#193247]">{doc.specialty}</td>
                        <td className="px-4 py-3 text-xs text-[#516678] tabular-nums">
                          {doc.days} · {doc.hours}
                        </td>
                        <td className="px-4 py-3 font-semibold text-brand-primary tabular-nums">
                          {doc.fee}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            disabled={!isActive}
                            onClick={() => handleToggleDoctorToday(doc.id)}
                            className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-semibold cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              doc.today && isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                : 'border-[#DCE5EE] bg-brand-bg text-[#516678] hover:bg-white'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                doc.today && isActive ? 'bg-emerald-600' : 'bg-[#8596A6]'
                              }`}
                            />
                            {doc.today && isActive ? 'Available' : 'Off'}
                          </button>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                              isActive
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                : 'border-[#DCE5EE] bg-brand-bg text-[#6E8294]'
                            }`}
                          >
                            {isActive ? 'Active' : 'Removed'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setDoctorModal({ mode: 'view', doctor: doc })}
                              className="sc-btn sc-btn-secondary sc-btn-sm"
                              title="View doctor"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => setDoctorModal({ mode: 'edit', doctor: doc })}
                              className="sc-btn sc-btn-secondary sc-btn-sm"
                              title="Edit doctor"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Edit
                            </button>
                            {isActive ? (
                              <button
                                type="button"
                                onClick={() => handleConfirmRemoveDoctor(doc)}
                                className="sc-btn sc-btn-danger sc-btn-sm"
                                title="Remove doctor"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => toggleDoctorActive(doc.id, true)}
                                className="sc-btn sc-btn-soft sc-btn-sm"
                                title="Restore doctor"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                Restore
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <p className="text-xs text-[#6E8294]">
          Removing a doctor hides them from the public directory and Doctor Dashboard selector while
          safely preserving all historical appointment records.
        </p>

        {renderDoctorModals()}
      </div>
    );
  }

  if (tab === 'My Calendar' || tab === 'Clinic Calendar') {
    return (
      <SmartCalendar
        role="Hospital Admin"
        appointments={clinicAppointments}
        title="My Calendar"
        subtitle={`All appointments for ${clinic.name}. Filter by doctor, status, or historical date range.`}
      />
    );
  }

  // TAB: APPOINTMENTS (with unified history & date-range filters)
  if (tab === 'Appointments' || tab === 'History') {
    return (
      <div className="space-y-4">
        <AppointmentFilterBar
          query={apptQuery}
          onQueryChange={setApptQuery}
          queryPlaceholder="Search patient, doctor, or token..."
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
                aria-label="Filter appointments by doctor"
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
          role="Hospital Admin"
          emptyMessage={`No appointments found for ${clinic.name} matching your filters.`}
        />
      </div>
    );
  }

  // TAB: CLINIC PROFILE (and legacy 'Clinic details' fallback)
  if (tab === 'Clinic Profile' || tab === 'Clinic details') {
    return (
      <form onSubmit={handleSaveClinicProfile} className="sc-card max-w-3xl space-y-5 p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5EE] pb-4">
          <div className="flex items-center gap-3">
            <span className="sc-icon-tile-navy h-10 w-10 shrink-0">
              <Hospital className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">Clinic Profile</h2>
              <p className="text-xs text-[#516678]">
                Update details for your clinic only ({clinic.type}).
              </p>
            </div>
          </div>
          <span
            className={`inline-flex items-center rounded-md border px-2.5 py-1 text-xs font-semibold ${
              cStatus === 'Open'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            {cStatus}
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="head-clinic-name" className="sc-label">
              Clinic name *
            </label>
            <input
              id="head-clinic-name"
              type="text"
              required
              value={cName}
              onChange={(e) => setCName(e.target.value)}
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-city" className="sc-label">
              City
            </label>
            <input
              id="head-clinic-city"
              type="text"
              value={cCity}
              onChange={(e) => setCCity(e.target.value)}
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-area" className="sc-label">
              Locality
            </label>
            <input
              id="head-clinic-area"
              type="text"
              value={cArea}
              onChange={(e) => setCArea(e.target.value)}
              className="sc-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="head-clinic-address" className="sc-label">
              Full address
            </label>
            <input
              id="head-clinic-address"
              type="text"
              value={cAddress}
              onChange={(e) => setCAddress(e.target.value)}
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-phone" className="sc-label">
              Contact number (demo)
            </label>
            <input
              id="head-clinic-phone"
              type="tel"
              value={cPhone}
              onChange={(e) => setCPhone(e.target.value)}
              className="sc-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-whatsapp" className="sc-label">
              WhatsApp booking contact (optional)
            </label>
            <input
              id="head-clinic-whatsapp"
              type="tel"
              value={cWhatsapp}
              onChange={(e) => setCWhatsapp(e.target.value)}
              placeholder="+91 98450 40000 (leave blank to disable)"
              className="sc-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-email" className="sc-label">
              Email (demo)
            </label>
            <input
              id="head-clinic-email"
              type="email"
              value={cEmail}
              onChange={(e) => setCEmail(e.target.value)}
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-timings" className="sc-label">
              Opening hours
            </label>
            <input
              id="head-clinic-timings"
              type="text"
              value={cTimings}
              onChange={(e) => setCTimings(e.target.value)}
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="head-clinic-status" className="sc-label">
              Clinic status
            </label>
            <select
              id="head-clinic-status"
              value={cStatus}
              onChange={(e) => setCStatus(e.target.value as 'Open' | 'Temporarily Closed')}
              className="sc-select"
            >
              <option value="Open">Open</option>
              <option value="Temporarily Closed">Temporarily Closed</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="head-clinic-desc" className="sc-label">
              Description
            </label>
            <textarea
              id="head-clinic-desc"
              rows={3}
              value={cDesc}
              onChange={(e) => setCDesc(e.target.value)}
              className="sc-textarea"
            />
          </div>
        </div>

        <div>
          <div className="mb-2 flex items-center justify-between">
            <span className="sc-label mb-0">Medical specialties *</span>
            <span className="text-xs text-[#6E8294] tabular-nums">
              {cSpecialties.length} selected
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
            {SPECIALTIES.map((sp) => {
              const active = cSpecialties.includes(sp);
              return (
                <button
                  key={sp}
                  type="button"
                  onClick={() => toggleSpecialty(sp)}
                  aria-pressed={active}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer transition ${
                    active
                      ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                      : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent/60'
                  }`}
                >
                  <span className="truncate">{sp}</span>
                  {active && <CheckCircle2 className="ml-1.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />}
                </button>
              );
            })}
          </div>
        </div>

        <button type="submit" className="sc-btn sc-btn-primary">
          <Save className="h-4 w-4" />
          Save Clinic Profile
        </button>
      </form>
    );
  }

  // TAB: RECEPTIONIST
  if (tab === 'Receptionist') {
    return (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <form onSubmit={handleSaveReceptionist} className="sc-card space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#DCE5EE] pb-4">
              <div className="flex items-center gap-3">
                <span className="sc-icon-tile h-10 w-10 shrink-0">
                  <Headset className="h-5 w-5" strokeWidth={1.9} />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-brand-primary">
                    Receptionist Desk Management
                  </h2>
                  <p className="text-xs text-[#516678]">
                    Front-desk routing is always enabled for Large Clinics.
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 rounded-md border border-brand-accent/30 bg-brand-accent-soft px-2.5 py-1 text-xs font-semibold text-brand-accent">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Always Active
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="head-rec-name" className="sc-label">
                  Receptionist name *
                </label>
                <input
                  id="head-rec-name"
                  type="text"
                  required
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  placeholder="Front desk name"
                  className="sc-input"
                />
              </div>
              <div>
                <label htmlFor="head-rec-phone" className="sc-label">
                  Desk contact number (demo)
                </label>
                <input
                  id="head-rec-phone"
                  type="tel"
                  value={recPhone}
                  onChange={(e) => setRecPhone(e.target.value)}
                  placeholder="080-4000-1000"
                  className="sc-input tabular-nums"
                />
              </div>
            </div>

            <p className="rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-xs leading-relaxed text-[#516678]">
              All online booking requests for {clinic.name} route directly to this receptionist desk
              for approval, decline, or walk-in registration. Saving changes updates both the clinic
              record and the Receptionist Workspace card.
            </p>

            <button type="submit" className="sc-btn sc-btn-primary">
              <Save className="h-4 w-4" />
              Save Receptionist Details
            </button>
          </form>
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="sc-card p-6">
            <h3 className="font-display text-base font-bold text-brand-primary">
              Receptionist Activity Summary
            </h3>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
                <div className="text-xs font-medium text-[#516678]">Pending Queue</div>
                <div className="mt-1 font-display text-2xl font-bold text-amber-700 tabular-nums">
                  {metrics.pending}
                </div>
              </div>
              <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
                <div className="text-xs font-medium text-[#516678]">Today&apos;s Visits</div>
                <div className="mt-1 font-display text-2xl font-bold text-brand-accent tabular-nums">
                  {metrics.todaysAppointments}
                </div>
              </div>
            </div>

            {receptionistAccount && (
              <button
                type="button"
                onClick={() => loginAs(receptionistAccount.id, 'Overview')}
                className="sc-btn sc-btn-navy mt-5 w-full"
              >
                Open Receptionist Dashboard
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // TAB: SUBSCRIPTION & BILLING (dedicated tab, separated from general clinic settings)
  if (tab === 'Subscription & Billing') {
    return (
      <div className="max-w-4xl space-y-5">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DCE5EE] bg-white p-1">
          {(
            [
              { id: 'subscription', label: 'Subscription Plan' },
              { id: 'payments', label: 'Payments & Settlement' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setBillingSubTab(item.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
                billingSubTab === item.id
                  ? 'theme-navy-bg text-white'
                  : 'text-[#516678] hover:text-brand-primary'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {billingSubTab === 'payments' ? (
          <ClinicPaymentsSettlementPanel clinic={clinic} />
        ) : (
          <ClinicSubscriptionPanel clinic={clinic} />
        )}
      </div>
    );
  }

  // TAB: SETTINGS (strictly clinic operational settings)
  if (tab === 'Settings') {
    return (
      <div className="max-w-4xl space-y-5">
        <div className="sc-card p-6">
          <h2 className="font-display text-lg font-bold text-brand-primary">
            Clinic Settings — {clinic.name}
          </h2>
          <p className="mt-1 text-sm text-[#516678]">
            Manage operational status and quick settings strictly for your own clinic.
          </p>

          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
              <div>
                <div className="text-sm font-bold text-brand-primary">Operational Status</div>
                <div className="text-xs text-[#516678]">
                  Toggle whether your clinic accepts new patient bookings in listings.
                </div>
              </div>
              <div className="flex items-center gap-2">
                {(['Open', 'Temporarily Closed'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => {
                      setCStatus(status);
                      saveClinic({ ...clinic, status, receptionist: true });
                    }}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                      clinic.status === status
                        ? status === 'Open'
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-amber-600 bg-amber-600 text-white'
                        : 'border-[#DCE5EE] bg-white text-[#516678] hover:text-brand-primary'
                    }`}
                  >
                    {status}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
              <div className="flex items-start gap-2.5">
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                <div>
                  <div className="text-sm font-bold text-brand-primary">Opening Hours</div>
                  <div className="text-xs text-[#516678]">{clinic.timings}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('Clinic Profile')}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Edit hours &amp; profile
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                <div>
                  <div className="text-sm font-bold text-brand-primary">Workspace Switcher</div>
                  <div className="text-xs text-[#516678]">
                    Open the three-card view to switch between Clinic Head, Receptionist, and Doctor
                    dashboards.
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => openClinicWorkspace(clinic.id)}
                className="sc-btn sc-btn-soft sc-btn-sm"
              >
                Open Clinic Workspace
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-start gap-3 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-xs leading-relaxed text-[#516678]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
          <p>
            Clinic Head access is scoped exclusively to <strong>{clinic.name}</strong>. Manage plans
            and Razorpay settlement inside <strong>Subscription &amp; Billing</strong>. Global
            branding and other clinics are managed from the Website Admin console.
          </p>
        </div>
      </div>
    );
  }

  // TAB: OVERVIEW (concise: 4 KPI cards + quick actions + clinic team availability)
  return (
    <div className="space-y-6">
      {/* Header action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DCE5EE] bg-white p-5 shadow-[0_2px_10px_rgba(16,43,70,0.04)]">
        <div className="flex items-center gap-3.5">
          <span className="sc-icon-tile-navy h-11 w-11 shrink-0">
            <Hospital className="h-5 w-5" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-brand-primary">{clinic.name}</h2>
            <p className="text-xs text-[#516678]">
              {clinic.area ? `${clinic.area}, ` : ''}
              {clinic.city} · {clinic.timings} ·{' '}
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
        <button
          type="button"
          onClick={() => setDoctorModal({ mode: 'add' })}
          className="sc-btn sc-btn-primary sc-btn-sm"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Doctor
        </button>
      </div>

      {/* 4 EXACT REQUESTED OVERVIEW CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Doctors"
          value={metrics.totalDoctors}
          hint={`${metrics.activeDoctors} active in directory`}
          tone="teal"
        />
        <StatCard
          label="Today's Appointments"
          value={metrics.todaysAppointments}
          hint={today}
          tone="sky"
        />
        <StatCard
          label="Pending Requests"
          value={metrics.pending}
          hint="Awaiting front desk review"
          tone="amber"
        />
        <StatCard
          label="Completed Appointments"
          value={metrics.completed}
          hint="Finished consultations"
          tone="emerald"
        />
      </div>

      {/* Concise Team Availability + Clinic Quick Links */}
      <div className="grid gap-6 xl:grid-cols-12">
        <section className="xl:col-span-7">
          <div className="sc-card h-full p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-base font-bold text-brand-primary">
                  Doctor Availability Today
                </h3>
                <p className="text-xs text-[#6E8294]">
                  Live consultation status for your clinic team.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('Doctors')}
                className="text-xs font-semibold theme-teal-text cursor-pointer hover:underline"
              >
                Manage Doctors
              </button>
            </div>

            {clinicDoctors.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg px-4 py-8 text-center">
                <p className="text-sm font-semibold text-brand-primary">No doctors added yet</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('Doctors')}
                  className="sc-btn sc-btn-primary sc-btn-sm mt-3"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add first doctor
                </button>
              </div>
            ) : (
              <div className="divide-y divide-[#E9EFF5]">
                {clinicDoctors.slice(0, 6).map((doc) => {
                  const isActive = doc.active !== false;
                  const availableNow = isActive && doc.today;
                  return (
                    <div
                      key={doc.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <DoctorAvatar doctor={doc} size="sm" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-brand-primary">
                            {doc.name}
                          </div>
                          <div className="truncate text-xs text-[#516678]">
                            {doc.specialty} · {doc.hours}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!isActive}
                        onClick={() => handleToggleDoctorToday(doc.id)}
                        className={`shrink-0 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer transition disabled:cursor-not-allowed disabled:opacity-50 ${
                          availableNow
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            : 'border-[#DCE5EE] bg-brand-bg text-[#516678] hover:bg-white'
                        }`}
                      >
                        {!isActive ? 'Archived' : availableNow ? 'Available' : 'Off today'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        <section className="xl:col-span-5">
          <div className="sc-card flex h-full flex-col justify-between p-5">
            <div>
              <h3 className="font-display text-base font-bold text-brand-primary">
                Quick Actions
              </h3>
              <p className="mt-0.5 text-xs text-[#6E8294]">
                Manage {clinic.name} operations, front desk, and schedule.
              </p>
              <div className="mt-4 grid gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('My Calendar')}
                  className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
                >
                  <span>Open My Calendar</span>
                  <ArrowRight className="h-4 w-4 text-brand-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('Appointments')}
                  className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
                >
                  <span>View Appointments &amp; History ({metrics.totalAppointments})</span>
                  <ArrowRight className="h-4 w-4 text-brand-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('Receptionist')}
                  className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
                >
                  <span>Receptionist Desk</span>
                  <ArrowRight className="h-4 w-4 text-brand-accent" />
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('Subscription & Billing')}
                  className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
                >
                  <span>Subscription &amp; Billing</span>
                  <ArrowRight className="h-4 w-4 text-brand-accent" />
                </button>
              </div>
            </div>
            <div className="mt-4 border-t border-[#EEF3F7] pt-3 text-xs text-[#6E8294] tabular-nums">
              {metrics.accepted} accepted · {metrics.cancelled} cancelled overall
            </div>
          </div>
        </section>
      </div>

      {renderDoctorModals()}
    </div>
  );
};
