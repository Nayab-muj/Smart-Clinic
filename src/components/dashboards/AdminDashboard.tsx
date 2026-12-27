import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Info,
  Palette,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  Account,
  Appointment,
  AppointmentStatus,
  BuiltInPaletteName,
  Clinic,
  DashboardTab,
  Doctor,
} from '../../types/clinic';
import { useClinic } from '../../context/ClinicContext';
import { DEFAULT_SITE_SETTINGS, PALETTES, SPECIALTIES } from '../../data/seedData';
import { formatShortDate, formatSlot24To12, formatToken } from '../../utils/storage';
import { downloadOfflineDirectoryHtml } from '../../utils/offlineExport';
import { AppointmentFilterBar } from '../AppointmentFilterBar';
import {
  AppointmentScopeFilter,
  filterAppointmentsByScope,
} from '../../utils/appointmentFilters';
import { AppointmentTable } from '../AppointmentTable';
import { DoctorAvatar } from '../DoctorAvatar';
import { DoctorFormModal, DoctorViewModal } from '../DoctorFormModal';
import { Modal } from '../Modal';
import { StatCard } from './StatCard';
import { SmartCalendar } from '../SmartCalendar';
import {
  AdminClinicSubscriptionsPanel,
  AdminSettlementRefundsPanel,
  AdminSubscriptionPlansPanel,
} from '../AdminPaymentPanels';

const ColorPickerRow: React.FC<{
  label: string;
  description: string;
  value: string;
  onChange: (hex: string) => void;
}> = ({ label, description, value, onChange }) => {
  const [hexDraft, setHexDraft] = useState(value);

  useEffect(() => {
    setHexDraft(value.toUpperCase());
  }, [value]);

  const handleTextChange = (raw: string) => {
    setHexDraft(raw);
    const normalized = raw.startsWith('#') ? raw : `#${raw}`;
    if (/^#[0-9a-fA-F]{6}$/.test(normalized)) {
      onChange(normalized.toUpperCase());
    }
  };

  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
      <div className="min-w-0">
        <div className="text-sm font-semibold text-brand-primary">{label}</div>
        <div className="text-xs text-[#516678]">{description}</div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#102B46'}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-10 cursor-pointer rounded-lg border border-[#C6D4E1] bg-white p-0.5"
        />
        <input
          type="text"
          aria-label={`${label} hex code`}
          value={hexDraft}
          onChange={(e) => handleTextChange(e.target.value)}
          maxLength={7}
          className="sc-input w-24 font-mono text-xs uppercase tabular-nums"
        />
      </div>
    </div>
  );
};

export const AdminDashboard: React.FC<{ tab: DashboardTab }> = ({ tab }) => {
  const {
    db,
    storageAvailable,
    getClinic,
    getDoctor,
    getActiveDoctors,
    saveClinic,
    toggleClinicActive,
    saveDoctor,
    toggleDoctorActive,
    saveAccount,
    toggleAccountActive,
    updateAppointmentStatus,
    updateSettings,
    resetThemeToDefault,
    resetDemoData,
    setActiveTab,
    navigate,
    openConfirm,
    notify,
  } = useClinic();

  // Filters & search
  const [clinicQuery, setClinicQuery] = useState('');
  const [clinicTypeFilter, setClinicTypeFilter] = useState<'All' | 'Large Hospital' | 'Small Clinic'>('All');
  const [showArchivedClinics, setShowArchivedClinics] = useState(false);

  const [doctorQuery, setDoctorQuery] = useState('');
  const [doctorClinicFilter, setDoctorClinicFilter] = useState('All');
  const [showArchivedDoctors, setShowArchivedDoctors] = useState(false);

  const [recQuery, setRecQuery] = useState('');
  const [recClinicFilter, setRecClinicFilter] = useState('All');
  const [showArchivedRecs, setShowArchivedRecs] = useState(false);

  const [patientQuery, setPatientQuery] = useState('');
  const [showArchivedPatients, setShowArchivedPatients] = useState(false);

  const [apptQuery, setApptQuery] = useState('');
  const [apptClinicFilter, setApptClinicFilter] = useState('All');
  const [apptPatientFilter, setApptPatientFilter] = useState<string | null>(null);
  const [apptScope, setApptScope] = useState<AppointmentScopeFilter>('all');
  const [apptCustomStart, setApptCustomStart] = useState('');
  const [apptCustomEnd, setApptCustomEnd] = useState('');
  const [settingsSubTab, setSettingsSubTab] = useState<'general' | 'theme'>('general');
  const [billingSubTab, setBillingSubTab] = useState<'plans' | 'subscriptions' | 'settlement'>(
    'plans'
  );

  // Modals
  const [clinicModal, setClinicModal] = useState<null | { mode: 'add' } | { mode: 'edit'; clinic: Clinic }>(null);
  const [cName, setCName] = useState('');
  const [cType, setCType] = useState<'Large Hospital' | 'Small Clinic'>('Small Clinic');
  const [cCity, setCCity] = useState('Bengaluru');
  const [cArea, setCArea] = useState('Koramangala');
  const [cAddress, setCAddress] = useState('');
  const [cSpecialty, setCSpecialty] = useState('Family Medicine');
  const [cTimings, setCTimings] = useState('Mon–Sat, 9:00 AM–6:00 PM');
  const [cPhone, setCPhone] = useState('');
  const [cWhatsapp, setCWhatsapp] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cStatus, setCStatus] = useState<'Open' | 'Temporarily Closed'>('Open');
  const [cReceptionist, setCReceptionist] = useState(false);
  const [cDesc, setCDesc] = useState('');

  const [doctorModal, setDoctorModal] = useState<
    | null
    | { mode: 'add' }
    | { mode: 'edit'; doctor: Doctor }
    | { mode: 'view'; doctor: Doctor }
  >(null);

  const [recModal, setRecModal] = useState<null | { mode: 'add' } | { mode: 'edit'; account: Account }>(null);
  const [recName, setRecName] = useState('');
  const [recClinicId, setRecClinicId] = useState('');
  const [recPhone, setRecPhone] = useState('');
  const [recEmail, setRecEmail] = useState('');

  const [patientModal, setPatientModal] = useState<null | { mode: 'add' } | { mode: 'edit'; account: Account }>(null);
  const [patName, setPatName] = useState('');
  const [patAge, setPatAge] = useState('30');
  const [patGender, setPatGender] = useState('Female');
  const [patPhone, setPatPhone] = useState('');
  const [patEmail, setPatEmail] = useState('');

  const [overrideTarget, setOverrideTarget] = useState<Appointment | null>(null);
  const [overrideStatus, setOverrideStatus] = useState<AppointmentStatus>('Cancelled');
  const [overrideReason, setOverrideReason] = useState('');
  const [overrideError, setOverrideError] = useState('');

  const [featuredDocSearch, setFeaturedDocSearch] = useState('');

  // Live overview totals
  const activeClinics = useMemo(() => db.clinics.filter((c) => c.active !== false), [db.clinics]);
  const largeClinics = useMemo(
    () => activeClinics.filter((c) => c.type === 'Large Hospital'),
    [activeClinics]
  );
  const smallClinics = useMemo(
    () => activeClinics.filter((c) => c.type === 'Small Clinic'),
    [activeClinics]
  );
  const activeDoctors = useMemo(() => db.doctors.filter((d) => d.active !== false), [db.doctors]);
  const activePatients = useMemo(
    () => db.accounts.filter((a) => a.role === 'Patient' && a.active),
    [db.accounts]
  );
  const activeReceptionists = useMemo(
    () => db.accounts.filter((a) => a.role === 'Receptionist' && a.active),
    [db.accounts]
  );

  const openAddClinic = () => {
    setCName('');
    setCType('Small Clinic');
    setCCity('Bengaluru');
    setCArea('Koramangala');
    setCAddress('');
    setCSpecialty('Family Medicine');
    setCTimings('Mon–Sat, 9:00 AM–6:00 PM');
    setCPhone('080-4000-3000');
    setCWhatsapp('');
    setCEmail('');
    setCStatus('Open');
    setCReceptionist(false);
    setCDesc('');
    setClinicModal({ mode: 'add' });
  };

  const openEditClinic = (c: Clinic) => {
    setCName(c.name);
    setCType(c.type);
    setCCity(c.city);
    setCArea(c.area || '');
    setCAddress(c.address);
    setCSpecialty(c.specialty);
    setCTimings(c.timings);
    setCPhone(c.phone || '');
    setCWhatsapp(c.whatsappPhone || '');
    setCEmail(c.email || '');
    setCStatus(c.status);
    setCReceptionist(c.type === 'Large Hospital' ? true : c.receptionist);
    setCDesc(c.desc);
    setClinicModal({ mode: 'edit', clinic: c });
  };

  const handleSaveClinicModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cName.trim()) return;
    const isLarge = cType === 'Large Hospital';
    const existing = clinicModal?.mode === 'edit' ? clinicModal.clinic : undefined;
    saveClinic({
      ...(existing || {}),
      id: existing?.id,
      name: cName.trim(),
      type: cType,
      city: cCity.trim() || 'Bengaluru',
      area: cArea.trim() || 'MG Road',
      address: cAddress.trim() || `${cArea.trim() || 'Central'}, ${cCity.trim() || 'Bengaluru'}`,
      specialty: cSpecialty,
      timings: cTimings.trim() || 'Mon–Sat, 9:00 AM–6:00 PM',
      phone: cPhone.trim() || undefined,
      whatsappPhone: cWhatsapp.trim() || undefined,
      email: cEmail.trim() || undefined,
      status: cStatus,
      receptionist: isLarge ? true : cReceptionist,
      desc:
        cDesc.trim() ||
        `${isLarge ? 'Large Clinic' : 'Small Clinic'} managed in the Smart Clinic directory.`,
      active: existing ? existing.active !== false : true,
    });
    setClinicModal(null);
  };

  const openAddReceptionist = () => {
    setRecName('');
    setRecClinicId(activeClinics.find((c) => c.receptionist)?.id || activeClinics[0]?.id || '');
    setRecPhone('');
    setRecEmail('');
    setRecModal({ mode: 'add' });
  };

  const openEditReceptionist = (acc: Account) => {
    setRecName(acc.name);
    setRecClinicId(acc.clinicId || activeClinics[0]?.id || '');
    setRecPhone(acc.phone || '');
    setRecEmail(acc.email || '');
    setRecModal({ mode: 'edit', account: acc });
  };

  const handleSaveRecModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!recName.trim() || !recClinicId) return;
    const existing = recModal?.mode === 'edit' ? recModal.account : undefined;
    saveAccount({
      id: existing?.id,
      name: recName.trim(),
      role: 'Receptionist',
      clinicId: recClinicId,
      phone: recPhone.trim() || undefined,
      email: recEmail.trim() || undefined,
      active: existing ? existing.active : true,
    });
    setRecModal(null);
  };

  const openAddPatient = () => {
    setPatName('');
    setPatAge('30');
    setPatGender('Female');
    setPatPhone('');
    setPatEmail('');
    setPatientModal({ mode: 'add' });
  };

  const openEditPatient = (acc: Account) => {
    setPatName(acc.name);
    setPatAge(acc.age || '30');
    setPatGender(acc.gender || 'Female');
    setPatPhone(acc.phone || '');
    setPatEmail(acc.email || '');
    setPatientModal({ mode: 'edit', account: acc });
  };

  const handleSavePatientModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patName.trim()) return;
    const existing = patientModal?.mode === 'edit' ? patientModal.account : undefined;
    saveAccount({
      id: existing?.id,
      name: patName.trim(),
      role: 'Patient',
      age: patAge.trim() || undefined,
      gender: patGender || undefined,
      phone: patPhone.trim() || undefined,
      email: patEmail.trim() || undefined,
      active: existing ? existing.active : true,
    });
    setPatientModal(null);
  };

  const handleOverrideSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideTarget) return;
    if (!overrideReason.trim()) {
      setOverrideError('Please provide a reason for this admin action.');
      return;
    }
    const res = updateAppointmentStatus(
      overrideTarget.id,
      overrideStatus,
      'Website Admin',
      overrideReason,
      true
    );
    if (!res.ok) {
      setOverrideError(res.error);
      return;
    }
    setOverrideTarget(null);
    setOverrideReason('');
    setOverrideError('');
  };

  // TAB: CLINICS
  if (tab === 'Clinics') {
    const q = clinicQuery.trim().toLowerCase();
    const filteredClinics = db.clinics.filter((c) => {
      const isActive = c.active !== false;
      if (!showArchivedClinics && !isActive) return false;
      if (clinicTypeFilter !== 'All' && c.type !== clinicTypeFilter) return false;
      if (!q) return true;
      return `${c.name} ${c.city} ${c.area || ''} ${c.address} ${c.specialty}`
        .toLowerCase()
        .includes(q);
    });

    return (
      <div className="space-y-5">
        <div className="sc-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={clinicQuery}
                onChange={(e) => setClinicQuery(e.target.value)}
                placeholder="Search clinic, city, locality..."
                className="sc-input pl-11 pr-3"
              />
            </div>
            <select
              value={clinicTypeFilter}
              onChange={(e) =>
                setClinicTypeFilter(e.target.value as 'All' | 'Large Hospital' | 'Small Clinic')
              }
              className="sc-select w-full sm:w-auto"
              aria-label="Filter by clinic type"
            >
              <option value="All">All types</option>
              <option value="Large Hospital">Large Clinics</option>
              <option value="Small Clinic">Small Clinics</option>
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs font-semibold text-[#193247]">
              <input
                type="checkbox"
                checked={showArchivedClinics}
                onChange={(e) => setShowArchivedClinics(e.target.checked)}
                className="accent-brand-accent"
              />
              Show removed
            </label>
          </div>
          <button type="button" onClick={openAddClinic} className="sc-btn sc-btn-primary whitespace-nowrap">
            <Plus className="h-4 w-4" />
            Add Clinic
          </button>
        </div>

        <div className="sc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                <tr>
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Doctors</th>
                  <th className="px-4 py-3">Routing</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {filteredClinics.map((c) => {
                  const isActive = c.active !== false;
                  const docCount = getActiveDoctors(c.id).length;
                  return (
                    <tr key={c.id} className="transition hover:bg-brand-bg/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-primary">{c.name}</div>
                        <div className="text-xs text-[#516678]">
                          {c.area ? `${c.area}, ` : ''}
                          {c.city} · {c.address}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-[#193247]">
                        {c.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic'}
                      </td>
                      <td className="px-4 py-3 font-medium text-brand-primary tabular-nums">
                        {docCount}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#516678]">
                        {c.receptionist ? 'Receptionist desk' : 'Doctor direct'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            !isActive
                              ? 'text-[#6E8294]'
                              : c.status === 'Open'
                                ? 'text-emerald-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {!isActive ? 'Removed' : c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate('clinic-detail', { clinicId: c.id })}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditClinic(c)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {isActive ? (
                            <button
                              type="button"
                              onClick={() =>
                                openConfirm({
                                  title: 'Remove Clinic Record?',
                                  message: `Remove ${c.name} from active listings? Historical appointments and audit trails will be preserved.`,
                                  confirmLabel: 'Remove Clinic',
                                  danger: true,
                                  onConfirm: () => toggleClinicActive(c.id, false),
                                })
                              }
                              className="sc-btn sc-btn-danger sc-btn-sm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleClinicActive(c.id, true)}
                              className="sc-btn sc-btn-soft sc-btn-sm"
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
                {filteredClinics.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#516678]">
                      No clinic records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {clinicModal && (
          <Modal
            title={clinicModal.mode === 'add' ? 'Add Demo Clinic' : `Edit Clinic — ${clinicModal.clinic.name}`}
            size="lg"
            onClose={() => setClinicModal(null)}
          >
            <form onSubmit={handleSaveClinicModal} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="sc-label">Clinic name *</label>
                  <input
                    type="text"
                    required
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    placeholder="e.g., Horizon Care Clinic"
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Clinic type *</label>
                  <select
                    value={cType}
                    onChange={(e) => {
                      const nextType = e.target.value as 'Large Hospital' | 'Small Clinic';
                      setCType(nextType);
                      if (nextType === 'Large Hospital') setCReceptionist(true);
                    }}
                    className="sc-select"
                  >
                    <option value="Small Clinic">Small Clinic</option>
                    <option value="Large Hospital">Large Clinic</option>
                  </select>
                </div>
                <div>
                  <label className="sc-label">Primary specialty</label>
                  <select
                    value={cSpecialty}
                    onChange={(e) => setCSpecialty(e.target.value)}
                    className="sc-select"
                  >
                    <option value="Multispeciality">Multispeciality</option>
                    {SPECIALTIES.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="sc-label">City *</label>
                  <input
                    type="text"
                    required
                    value={cCity}
                    onChange={(e) => setCCity(e.target.value)}
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Locality / Area *</label>
                  <input
                    type="text"
                    required
                    value={cArea}
                    onChange={(e) => setCArea(e.target.value)}
                    className="sc-input"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="sc-label">Street address *</label>
                  <input
                    type="text"
                    required
                    value={cAddress}
                    onChange={(e) => setCAddress(e.target.value)}
                    placeholder="Street, locality, city"
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Opening hours</label>
                  <input
                    type="text"
                    value={cTimings}
                    onChange={(e) => setCTimings(e.target.value)}
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Operational status</label>
                  <select
                    value={cStatus}
                    onChange={(e) => setCStatus(e.target.value as 'Open' | 'Temporarily Closed')}
                    className="sc-select"
                  >
                    <option value="Open">Open</option>
                    <option value="Temporarily Closed">Temporarily Closed</option>
                  </select>
                </div>
                <div>
                  <label className="sc-label">Contact phone</label>
                  <input
                    type="tel"
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="sc-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="sc-label">WhatsApp booking contact</label>
                  <input
                    type="tel"
                    value={cWhatsapp}
                    onChange={(e) => setCWhatsapp(e.target.value)}
                    placeholder="Leave blank to disable"
                    className="sc-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="sc-label">Email</label>
                  <input
                    type="email"
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="sc-input"
                  />
                </div>
                {cType === 'Small Clinic' && (
                  <div className="sm:col-span-2">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-[#193247]">
                      <input
                        type="checkbox"
                        checked={cReceptionist}
                        onChange={(e) => setCReceptionist(e.target.checked)}
                        className="accent-brand-accent"
                      />
                      Enable Receptionist Dashboard for this Small Clinic
                    </label>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label className="sc-label">Description</label>
                  <textarea
                    rows={2}
                    value={cDesc}
                    onChange={(e) => setCDesc(e.target.value)}
                    className="sc-textarea"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2.5 border-t border-[#DCE5EE] pt-4">
                <button type="button" onClick={() => setClinicModal(null)} className="sc-btn sc-btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="sc-btn sc-btn-primary">
                  <Save className="h-4 w-4" />
                  Save Clinic
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  // TAB: DOCTORS
  if (tab === 'Doctors') {
    const q = doctorQuery.trim().toLowerCase();
    const filteredDocs = db.doctors.filter((d) => {
      const isActive = d.active !== false;
      if (!showArchivedDoctors && !isActive) return false;
      if (doctorClinicFilter !== 'All' && d.clinicId !== doctorClinicFilter) return false;
      if (!q) return true;
      const cl = getClinic(d.clinicId);
      return `${d.name} ${d.specialty} ${d.qualification} ${cl?.name || ''}`
        .toLowerCase()
        .includes(q);
    });

    const fallbackClinic = activeClinics[0] || db.clinics[0];

    return (
      <div className="space-y-5">
        <div className="sc-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={doctorQuery}
                onChange={(e) => setDoctorQuery(e.target.value)}
                placeholder="Search doctor, specialty, clinic..."
                className="sc-input pl-11 pr-3"
              />
            </div>
            <select
              value={doctorClinicFilter}
              onChange={(e) => setDoctorClinicFilter(e.target.value)}
              className="sc-select w-full sm:w-auto"
              aria-label="Filter by clinic"
            >
              <option value="All">All clinics</option>
              {activeClinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs font-semibold text-[#193247]">
              <input
                type="checkbox"
                checked={showArchivedDoctors}
                onChange={(e) => setShowArchivedDoctors(e.target.checked)}
                className="accent-brand-accent"
              />
              Show removed
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                downloadOfflineDirectoryHtml(db);
                notify('Offline HTML directory exported with embedded portraits.', 'success');
              }}
              className="sc-btn sc-btn-secondary whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Export Offline HTML
            </button>
            {fallbackClinic && (
              <button
                type="button"
                onClick={() => setDoctorModal({ mode: 'add' })}
                className="sc-btn sc-btn-primary whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                Add Doctor
              </button>
            )}
          </div>
        </div>

        <div className="sc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-sm">
              <thead className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                <tr>
                  <th className="px-4 py-3">Doctor</th>
                  <th className="px-4 py-3">Clinic</th>
                  <th className="px-4 py-3">Specialty</th>
                  <th className="px-4 py-3">Fee &amp; Schedule</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {filteredDocs.map((d) => {
                  const isActive = d.active !== false;
                  const docClinic = getClinic(d.clinicId);
                  return (
                    <tr key={d.id} className="transition hover:bg-brand-bg/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <DoctorAvatar doctor={d} size="sm" />
                          <div>
                            <div className="font-semibold text-brand-primary">{d.name}</div>
                            <div className="text-xs text-[#516678]">{d.qualification}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#516678]">
                        {docClinic?.name || d.clinicId}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#193247]">{d.specialty}</td>
                      <td className="px-4 py-3 text-xs text-[#193247] tabular-nums">
                        <div className="font-semibold">{d.fee}</div>
                        <div className="text-[#516678]">
                          {d.days} · {d.hours}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            isActive ? 'text-emerald-700' : 'text-[#6E8294]'
                          }`}
                        >
                          {isActive ? 'Active' : 'Removed'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setDoctorModal({ mode: 'view', doctor: d })}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </button>
                          <button
                            type="button"
                            onClick={() => setDoctorModal({ mode: 'edit', doctor: d })}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {isActive ? (
                            <button
                              type="button"
                              onClick={() =>
                                openConfirm({
                                  title: 'Remove Doctor Record?',
                                  message: `Remove ${d.name} from the active directory? Historical appointment records will remain preserved.`,
                                  confirmLabel: 'Remove Doctor',
                                  danger: true,
                                  onConfirm: () => toggleDoctorActive(d.id, false),
                                })
                              }
                              className="sc-btn sc-btn-danger sc-btn-sm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleDoctorActive(d.id, true)}
                              className="sc-btn sc-btn-soft sc-btn-sm"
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
                {filteredDocs.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-sm text-[#516678]">
                      No doctor records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {doctorModal?.mode === 'add' && fallbackClinic && (
          <DoctorFormModal
            mode="add"
            clinic={fallbackClinic}
            clinics={activeClinics}
            onSave={(docData) => saveDoctor(docData)}
            onClose={() => setDoctorModal(null)}
            onError={(msg) => notify(msg, 'error')}
          />
        )}
        {doctorModal?.mode === 'edit' && (
          <DoctorFormModal
            mode="edit"
            clinic={getClinic(doctorModal.doctor.clinicId) || fallbackClinic}
            clinics={activeClinics}
            doctor={doctorModal.doctor}
            onSave={(docData) => saveDoctor(docData)}
            onClose={() => setDoctorModal(null)}
            onError={(msg) => notify(msg, 'error')}
          />
        )}
        {doctorModal?.mode === 'view' && (
          <DoctorViewModal
            doctor={doctorModal.doctor}
            clinic={getClinic(doctorModal.doctor.clinicId) || fallbackClinic}
            appointmentCount={
              db.appointments.filter((a) => a.doctorId === doctorModal.doctor.id).length
            }
            onClose={() => setDoctorModal(null)}
            onEdit={() => setDoctorModal({ mode: 'edit', doctor: doctorModal.doctor })}
            onViewPublicProfile={() => {
              const id = doctorModal.doctor.id;
              setDoctorModal(null);
              navigate('doctor-detail', { doctorId: id });
            }}
          />
        )}
      </div>
    );
  }

  // TAB: RECEPTIONISTS
  if (tab === 'Receptionists') {
    const q = recQuery.trim().toLowerCase();
    const rows = db.accounts.filter((a) => {
      if (a.role !== 'Receptionist') return false;
      if (!showArchivedRecs && !a.active) return false;
      if (recClinicFilter !== 'All' && a.clinicId !== recClinicFilter) return false;
      if (!q) return true;
      const cl = a.clinicId ? getClinic(a.clinicId) : undefined;
      return `${a.name} ${a.email || ''} ${a.phone || ''} ${cl?.name || ''}`
        .toLowerCase()
        .includes(q);
    });

    return (
      <div className="space-y-5">
        <div className="sc-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={recQuery}
                onChange={(e) => setRecQuery(e.target.value)}
                placeholder="Search receptionist, clinic, phone..."
                className="sc-input pl-11 pr-3"
              />
            </div>
            <select
              value={recClinicFilter}
              onChange={(e) => setRecClinicFilter(e.target.value)}
              className="sc-select w-full sm:w-auto"
              aria-label="Filter receptionists by clinic"
            >
              <option value="All">All clinics</option>
              {activeClinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs font-semibold text-[#193247]">
              <input
                type="checkbox"
                checked={showArchivedRecs}
                onChange={(e) => setShowArchivedRecs(e.target.checked)}
                className="accent-brand-accent"
              />
              Show removed
            </label>
          </div>
          <button
            type="button"
            onClick={openAddReceptionist}
            className="sc-btn sc-btn-primary whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            Add Receptionist
          </button>
        </div>

        <div className="sc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                <tr>
                  <th className="px-4 py-3">Receptionist Name</th>
                  <th className="px-4 py-3">Assigned Clinic</th>
                  <th className="px-4 py-3">Contact Details</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {rows.map((a) => {
                  const cl = a.clinicId ? getClinic(a.clinicId) : undefined;
                  return (
                    <tr key={a.id} className="transition hover:bg-brand-bg/70">
                      <td className="px-4 py-3 font-semibold text-brand-primary">{a.name}</td>
                      <td className="px-4 py-3 text-xs text-[#516678]">
                        {cl?.name || a.clinicId || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#516678] tabular-nums">
                        <div>{a.phone || cl?.receptionistPhone || 'No phone'}</div>
                        <div>{a.email || '—'}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            a.active ? 'text-emerald-700' : 'text-[#6E8294]'
                          }`}
                        >
                          {a.active ? 'Active' : 'Removed'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditReceptionist(a)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {a.active ? (
                            <button
                              type="button"
                              onClick={() =>
                                openConfirm({
                                  title: 'Remove Receptionist Record?',
                                  message: `Remove ${a.name} from active front-desk accounts? Existing clinic appointment records stay intact.`,
                                  confirmLabel: 'Remove Receptionist',
                                  danger: true,
                                  onConfirm: () => toggleAccountActive(a.id, false),
                                })
                              }
                              className="sc-btn sc-btn-danger sc-btn-sm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleAccountActive(a.id, true)}
                              className="sc-btn sc-btn-soft sc-btn-sm"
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
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#516678]">
                      No receptionist accounts match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {recModal && (
          <Modal
            title={recModal.mode === 'add' ? 'Add Receptionist Record' : `Edit ${recModal.account.name}`}
            size="sm"
            onClose={() => setRecModal(null)}
          >
            <form onSubmit={handleSaveRecModal} className="space-y-4">
              <div>
                <label className="sc-label">Receptionist name *</label>
                <input
                  type="text"
                  required
                  value={recName}
                  onChange={(e) => setRecName(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div>
                <label className="sc-label">Clinic *</label>
                <select
                  value={recClinicId}
                  onChange={(e) => setRecClinicId(e.target.value)}
                  className="sc-select"
                >
                  {activeClinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="sc-label">Phone</label>
                <input
                  type="tel"
                  value={recPhone}
                  onChange={(e) => setRecPhone(e.target.value)}
                  className="sc-input tabular-nums"
                />
              </div>
              <div>
                <label className="sc-label">Email</label>
                <input
                  type="email"
                  value={recEmail}
                  onChange={(e) => setRecEmail(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setRecModal(null)} className="sc-btn sc-btn-secondary sc-btn-sm">
                  Cancel
                </button>
                <button type="submit" className="sc-btn sc-btn-primary sc-btn-sm">
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  // TAB: PATIENTS
  if (tab === 'Patients') {
    const q = patientQuery.trim().toLowerCase();
    const rows = db.accounts.filter((a) => {
      if (a.role !== 'Patient') return false;
      if (!showArchivedPatients && !a.active) return false;
      if (!q) return true;
      return `${a.name} ${a.email || ''} ${a.phone || ''}`.toLowerCase().includes(q);
    });

    return (
      <div className="space-y-5">
        <div className="sc-card flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2.5">
            <div className="relative w-full sm:flex-1 sm:min-w-[200px] sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <input
                type="text"
                value={patientQuery}
                onChange={(e) => setPatientQuery(e.target.value)}
                placeholder="Search patient name, phone, email..."
                className="sc-input pl-11 pr-3"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs font-semibold text-[#193247]">
              <input
                type="checkbox"
                checked={showArchivedPatients}
                onChange={(e) => setShowArchivedPatients(e.target.checked)}
                className="accent-brand-accent"
              />
              Show removed
            </label>
          </div>
          <button type="button" onClick={openAddPatient} className="sc-btn sc-btn-primary whitespace-nowrap">
            <Plus className="h-4 w-4" />
            Add Patient
          </button>
        </div>

        <div className="sc-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                <tr>
                  <th className="px-4 py-3">Patient</th>
                  <th className="px-4 py-3">Contact &amp; Email</th>
                  <th className="px-4 py-3">Appointments</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E9EFF5]">
                {rows.map((a) => {
                  const apptCount = db.appointments.filter((ap) => ap.patientId === a.id).length;
                  return (
                    <tr key={a.id} className="transition hover:bg-brand-bg/70">
                      <td className="px-4 py-3">
                        <div className="font-semibold text-brand-primary">{a.name}</div>
                        <div className="text-xs text-[#516678]">
                          {a.age ? `${a.age} yrs` : 'Age —'} · {a.gender || 'Gender —'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#516678] tabular-nums">
                        <div>{a.phone || 'No phone'}</div>
                        <div>{a.email || '—'}</div>
                      </td>
                      <td className="px-4 py-3 font-medium text-brand-primary tabular-nums">
                        {apptCount}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            a.active ? 'text-emerald-700' : 'text-[#6E8294]'
                          }`}
                        >
                          {a.active ? 'Active' : 'Removed'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setApptPatientFilter(a.id);
                              setActiveTab('Appointments');
                            }}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            Appointments
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPatient(a)}
                            className="sc-btn sc-btn-secondary sc-btn-sm"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {a.active ? (
                            <button
                              type="button"
                              onClick={() =>
                                openConfirm({
                                  title: 'Remove Patient Record?',
                                  message: `Remove ${a.name} from active patient accounts? Past appointment records remain preserved for clinic history.`,
                                  confirmLabel: 'Remove Patient',
                                  danger: true,
                                  onConfirm: () => toggleAccountActive(a.id, false),
                                })
                              }
                              className="sc-btn sc-btn-danger sc-btn-sm"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => toggleAccountActive(a.id, true)}
                              className="sc-btn sc-btn-soft sc-btn-sm"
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
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-[#516678]">
                      No patient records match your filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {patientModal && (
          <Modal
            title={patientModal.mode === 'add' ? 'Add Demo Patient Record' : `Edit ${patientModal.account.name}`}
            size="sm"
            onClose={() => setPatientModal(null)}
          >
            <form onSubmit={handleSavePatientModal} className="space-y-4">
              <div>
                <label className="sc-label">Full name *</label>
                <input
                  type="text"
                  required
                  value={patName}
                  onChange={(e) => setPatName(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="sc-label">Age</label>
                  <input
                    type="number"
                    min="0"
                    max="120"
                    value={patAge}
                    onChange={(e) => setPatAge(e.target.value)}
                    className="sc-input tabular-nums"
                  />
                </div>
                <div>
                  <label className="sc-label">Gender</label>
                  <select
                    value={patGender}
                    onChange={(e) => setPatGender(e.target.value)}
                    className="sc-select"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="sc-label">Contact number</label>
                <input
                  type="tel"
                  value={patPhone}
                  onChange={(e) => setPatPhone(e.target.value)}
                  className="sc-input tabular-nums"
                />
              </div>
              <div>
                <label className="sc-label">Email</label>
                <input
                  type="email"
                  value={patEmail}
                  onChange={(e) => setPatEmail(e.target.value)}
                  className="sc-input"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setPatientModal(null)} className="sc-btn sc-btn-secondary sc-btn-sm">
                  Cancel
                </button>
                <button type="submit" className="sc-btn sc-btn-primary sc-btn-sm">
                  <Save className="h-3.5 w-3.5" />
                  Save
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  if (tab === 'My Calendar' || tab === 'Platform Calendar') {
    return (
      <SmartCalendar
        role="Admin"
        appointments={db.appointments}
        title="My Calendar"
        subtitle="Platform-wide booking summaries across all clinics. Filter by clinic and date range without exposing private patient details."
      />
    );
  }

  // TAB: APPOINTMENTS (with unified history & date-range filters)
  if (tab === 'Appointments' || tab === 'History') {
    const q = apptQuery.trim().toLowerCase();
    const scoped = filterAppointmentsByScope(
      db.appointments,
      apptScope,
      apptCustomStart,
      apptCustomEnd
    );
    const filteredAppts = scoped
      .filter((a) => {
        if (apptClinicFilter !== 'All' && a.clinicId !== apptClinicFilter) return false;
        if (apptPatientFilter && a.patientId !== apptPatientFilter) return false;
        if (!q) return true;
        const doc = getDoctor(a.doctorId);
        const cl = getClinic(a.clinicId);
        return `${a.id} ${a.patientName} ${doc?.name || ''} ${cl?.name || ''} ${a.token}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

    const filteredPatientAcc = apptPatientFilter
      ? db.accounts.find((x) => x.id === apptPatientFilter)
      : undefined;

    return (
      <div className="space-y-4">
        <AppointmentFilterBar
          query={apptQuery}
          onQueryChange={setApptQuery}
          queryPlaceholder="Search ID, patient, doctor, clinic, or token..."
          scope={apptScope}
          onScopeChange={setApptScope}
          customStart={apptCustomStart}
          customEnd={apptCustomEnd}
          onCustomStartChange={setApptCustomStart}
          onCustomEndChange={setApptCustomEnd}
          extraActiveCount={(apptClinicFilter !== 'All' ? 1 : 0) + (apptPatientFilter ? 1 : 0)}
          onClearAll={() => {
            setApptClinicFilter('All');
            setApptPatientFilter(null);
          }}
          resultCount={filteredAppts.length}
          extraFilters={
            <select
              value={apptClinicFilter}
              onChange={(e) => setApptClinicFilter(e.target.value)}
              className="sc-select w-full sm:w-auto"
              aria-label="Filter appointments by clinic"
            >
              <option value="All">All clinics</option>
              {db.clinics.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          }
        />

        {filteredPatientAcc && (
          <div className="flex items-center justify-between rounded-lg border border-brand-accent/30 bg-brand-accent-soft px-3 py-2 text-xs text-brand-primary">
            <span>
              Filtered to patient: <strong>{filteredPatientAcc.name}</strong>
            </span>
            <button
              type="button"
              onClick={() => setApptPatientFilter(null)}
              className="font-semibold underline cursor-pointer"
            >
              Show all patients
            </button>
          </div>
        )}

        <AppointmentTable
          appointments={filteredAppts}
          role="Admin"
          emptyMessage="No appointment records match these platform filters."
          onAdminManage={(appt) => {
            setOverrideTarget(appt);
            setOverrideStatus('Cancelled');
            setOverrideReason('');
            setOverrideError('');
          }}
        />

        {overrideTarget && (
          <Modal
            title={`Manage appointment ${overrideTarget.id}`}
            subtitle="Website Admin overrides require a reason and respect receptionist/doctor approval rules."
            size="sm"
            onClose={() => setOverrideTarget(null)}
          >
            <form onSubmit={handleOverrideSubmit} className="space-y-4">
              {overrideError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {overrideError}
                </p>
              )}
              <div>
                <label className="sc-label">New status (from {overrideTarget.status})</label>
                <select
                  value={overrideStatus}
                  onChange={(e) => setOverrideStatus(e.target.value as AppointmentStatus)}
                  className="sc-select"
                >
                  <option value="Cancelled">Cancelled (allowed from Pending or Accepted)</option>
                  {overrideTarget.status === 'Accepted' && (
                    <option value="Completed">Completed (allowed from Accepted)</option>
                  )}
                </select>
                <p className="mt-1 text-[11px] text-[#6E8294]">
                  Allowed transitions: Pending → Cancelled; Accepted → Completed or Cancelled. Clinic
                  receptionist or doctor confirms Pending → Accepted.
                </p>
              </div>
              <div>
                <label className="sc-label">Reason for override *</label>
                <textarea
                  rows={3}
                  required
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Document why this status is being updated..."
                  className="sc-textarea"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideTarget(null)}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  Cancel
                </button>
                <button type="submit" className="sc-btn sc-btn-navy sc-btn-sm">
                  Apply override
                </button>
              </div>
            </form>
          </Modal>
        )}
      </div>
    );
  }

  // TAB: BILLING & PAYMENTS (dedicated platform billing, subscriptions, and settlement tab)
  if (tab === 'Billing & Payments') {
    return (
      <div className="max-w-5xl space-y-5">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DCE5EE] bg-white p-1">
          {(
            [
              { id: 'plans', label: 'Subscription Plans' },
              { id: 'subscriptions', label: 'Clinic Subscriptions' },
              { id: 'settlement', label: 'Settlement & Refunds' },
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

        {billingSubTab === 'plans' && <AdminSubscriptionPlansPanel />}
        {billingSubTab === 'subscriptions' && <AdminClinicSubscriptionsPanel />}
        {billingSubTab === 'settlement' && <AdminSettlementRefundsPanel />}
      </div>
    );
  }

  // TAB: WEBSITE SETTINGS (General & Content + Theme Settings only)
  if (tab === 'Website Settings' || tab === 'Website settings' || tab === 'Theme Settings') {
    const showTheme = tab === 'Theme Settings' || settingsSubTab === 'theme';
    const featuredClinicSet = new Set(db.settings.featuredClinicIds || []);
    const featuredDoctorSet = new Set(db.settings.featuredDoctorIds || []);

    const toggleFeaturedClinic = (clinicId: string) => {
      const current = db.settings.featuredClinicIds || [];
      const next = featuredClinicSet.has(clinicId)
        ? current.filter((id) => id !== clinicId)
        : [...current, clinicId];
      updateSettings({ featuredClinicIds: next }, { silent: true });
    };

    const toggleFeaturedDoctor = (doctorId: string) => {
      const current = db.settings.featuredDoctorIds || [];
      const next = featuredDoctorSet.has(doctorId)
        ? current.filter((id) => id !== doctorId)
        : [...current, doctorId];
      updateSettings({ featuredDoctorIds: next }, { silent: true });
    };

    const fdQuery = featuredDocSearch.trim().toLowerCase();
    const filteredActiveDoctors = activeDoctors.filter((d) => {
      if (!fdQuery) return true;
      const cl = getClinic(d.clinicId);
      return `${d.name} ${d.specialty} ${cl?.name || ''}`.toLowerCase().includes(fdQuery);
    });

    const handleSaveWebsiteSettings = (e: React.FormEvent) => {
      e.preventDefault();
      updateSettings(
        {
          name: db.settings.name.trim() || DEFAULT_SITE_SETTINGS.name,
          heroHeading: db.settings.heroHeading.trim() || DEFAULT_SITE_SETTINGS.heroHeading,
          heroDescription:
            db.settings.heroDescription.trim() || DEFAULT_SITE_SETTINGS.heroDescription,
          contactInfo: {
            address:
              db.settings.contactInfo.address.trim() || DEFAULT_SITE_SETTINGS.contactInfo.address,
            phone:
              db.settings.contactInfo.phone.trim() || DEFAULT_SITE_SETTINGS.contactInfo.phone,
            email:
              db.settings.contactInfo.email.trim() || DEFAULT_SITE_SETTINGS.contactInfo.email,
            hours:
              db.settings.contactInfo.hours.trim() || DEFAULT_SITE_SETTINGS.contactInfo.hours,
          },
        },
        { message: 'Website settings saved and applied across the website.' }
      );
    };

    const activePresetLabel =
      db.settings.palette === 'Custom'
        ? 'Custom Colors'
        : `${db.settings.palette} (${PALETTES[db.settings.palette]?.label || 'Built-in'})`;

    const renderSettingsSubNav = (activeKey: 'general' | 'theme') => (
      <div className="inline-flex flex-wrap gap-1 rounded-xl border border-[#DCE5EE] bg-white p-1">
        {(
          [
            { id: 'general', label: 'General & Content' },
            { id: 'theme', label: 'Theme & Colors' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              setSettingsSubTab(item.id);
              setActiveTab('Website Settings');
            }}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold cursor-pointer transition ${
              activeKey === item.id
                ? 'theme-navy-bg text-white'
                : 'text-[#516678] hover:text-brand-primary'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>
    );

    if (showTheme) {
      return (
        <div className="max-w-4xl space-y-6">
          {renderSettingsSubNav('theme')}

          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3.5 text-xs text-[#516678]">
            <div className="flex max-w-xl items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
              <p>
                {storageAvailable
                  ? 'Theme changes apply across every page immediately and save automatically in browser storage.'
                  : 'Browser storage is unavailable; theme changes apply immediately for this session.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => navigate('home')}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                View Live Site
              </button>
              <button
                type="button"
                onClick={resetThemeToDefault}
                className="sc-btn sc-btn-navy sc-btn-sm"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Default Theme
              </button>
            </div>
          </div>

          <div className="sc-card space-y-5 p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="sc-icon-tile h-10 w-10 shrink-0">
                  <Palette className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="font-display text-lg font-bold text-brand-primary">
                    Built-in Theme Choices
                  </h2>
                  <p className="text-xs text-[#516678]">
                    Choose a curated healthcare palette or fine-tune individual colors below.
                  </p>
                </div>
              </div>
              <span className="text-xs font-semibold text-brand-primary">
                Active: {activePresetLabel}
              </span>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(PALETTES) as BuiltInPaletteName[]).map((name) => {
                const p = PALETTES[name];
                const active = db.settings.palette === name;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() =>
                      updateSettings(
                        {
                          palette: name,
                          primaryColor: p.navy,
                          secondaryColor: p.navy2,
                          accentColor: p.teal,
                          backgroundColor: p.canvas,
                        },
                        { message: `Applied ${name} theme.` }
                      )
                    }
                    className={`rounded-xl border p-4 text-left cursor-pointer transition ${
                      active
                        ? 'border-brand-primary bg-brand-bg shadow-[0_2px_8px_rgba(16,43,70,0.08)]'
                        : 'border-[#DCE5EE] bg-white hover:border-brand-accent'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex gap-1.5">
                        <span className="h-5 w-5 rounded-md" style={{ backgroundColor: p.navy }} />
                        <span className="h-5 w-5 rounded-md" style={{ backgroundColor: p.navy2 }} />
                        <span className="h-5 w-5 rounded-md" style={{ backgroundColor: p.teal }} />
                        <span
                          className="h-5 w-5 rounded-md border border-[#DCE5EE]"
                          style={{ backgroundColor: p.canvas }}
                        />
                      </div>
                      {active && <Check className="h-4 w-4 text-brand-accent" />}
                    </div>
                    <div className="mt-2.5 text-sm font-bold text-brand-primary">{name}</div>
                    <div className="text-xs font-medium text-[#193247]">{p.label}</div>
                    <div className="mt-0.5 text-[11px] text-[#6E8294]">{p.description}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sc-card space-y-4 p-6">
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Custom Theme Colors
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              <ColorPickerRow
                label="Primary color"
                description="Hero backdrop, headings, and brand actions"
                value={db.settings.primaryColor}
                onChange={(hex) =>
                  updateSettings({ primaryColor: hex, palette: 'Custom' }, { silent: true })
                }
              />
              <ColorPickerRow
                label="Secondary color"
                description="Hero gradient tone and supporting elements"
                value={db.settings.secondaryColor}
                onChange={(hex) =>
                  updateSettings({ secondaryColor: hex, palette: 'Custom' }, { silent: true })
                }
              />
              <ColorPickerRow
                label="Accent color"
                description="Booking CTAs, active tabs, and icons"
                value={db.settings.accentColor}
                onChange={(hex) =>
                  updateSettings({ accentColor: hex, palette: 'Custom' }, { silent: true })
                }
              />
              <ColorPickerRow
                label="Background color"
                description="Global page canvas and subtle section surfaces"
                value={db.settings.backgroundColor}
                onChange={(hex) =>
                  updateSettings({ backgroundColor: hex, palette: 'Custom' }, { silent: true })
                }
              />
            </div>
          </div>
        </div>
      );
    }

    return (
      <form onSubmit={handleSaveWebsiteSettings} className="max-w-4xl space-y-6">
        {renderSettingsSubNav('general')}

        {/* Maintainer & Local Persistence Info */}
        <div className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3.5 text-xs text-[#516678]">
          <div className="flex max-w-2xl items-start gap-2.5">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div className="space-y-1">
              <p>
                {storageAvailable
                  ? 'Changes apply immediately across the website and are saved locally in browser storage.'
                  : 'Browser storage is unavailable; changes apply immediately for this session.'}
              </p>
              <p className="text-[#6E8294]">
                New underlying application features remain development tasks for the website maintainer.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('home')}
            className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Preview Homepage
          </button>
        </div>

        {/* 1. Branding & Homepage Content */}
        <div className="sc-card space-y-4 p-6">
          <div className="flex items-center gap-3">
            <span className="sc-icon-tile h-10 w-10 shrink-0">
              <Globe className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">
                Website Name &amp; Homepage Content
              </h2>
              <p className="text-xs text-[#516678]">
                Updates website branding, browser title, hero headline, and homepage summary live.
              </p>
            </div>
          </div>

          <div className="grid gap-4">
            <div>
              <label htmlFor="ws-site-name" className="sc-label">
                Website Name
              </label>
              <input
                id="ws-site-name"
                type="text"
                value={db.settings.name}
                onChange={(e) => updateSettings({ name: e.target.value }, { silent: true })}
                placeholder="Smart Clinic"
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="ws-hero-heading" className="sc-label">
                Homepage Heading
              </label>
              <input
                id="ws-hero-heading"
                type="text"
                value={db.settings.heroHeading}
                onChange={(e) => updateSettings({ heroHeading: e.target.value }, { silent: true })}
                placeholder="Clinic care, connected."
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="ws-hero-desc" className="sc-label">
                Homepage Description
              </label>
              <textarea
                id="ws-hero-desc"
                rows={3}
                value={db.settings.heroDescription}
                onChange={(e) =>
                  updateSettings({ heroDescription: e.target.value }, { silent: true })
                }
                placeholder="Describe your clinic network and booking capabilities..."
                className="sc-textarea"
              />
            </div>
          </div>
        </div>

        {/* 2. Contact Information */}
        <div className="sc-card space-y-4 p-6">
          <div>
            <h2 className="font-display text-lg font-bold text-brand-primary">
              Contact Information
            </h2>
            <p className="text-xs text-[#516678]">
              Shown immediately on the homepage contact section, Contact page, and website footer.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label htmlFor="ws-contact-address" className="sc-label">
                Address
              </label>
              <input
                id="ws-contact-address"
                type="text"
                value={db.settings.contactInfo.address}
                onChange={(e) =>
                  updateSettings(
                    { contactInfo: { ...db.settings.contactInfo, address: e.target.value } },
                    { silent: true }
                  )
                }
                className="sc-input"
              />
            </div>
            <div>
              <label htmlFor="ws-contact-phone" className="sc-label">
                Contact Phone / Helpline
              </label>
              <input
                id="ws-contact-phone"
                type="text"
                value={db.settings.contactInfo.phone}
                onChange={(e) =>
                  updateSettings(
                    { contactInfo: { ...db.settings.contactInfo, phone: e.target.value } },
                    { silent: true }
                  )
                }
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="ws-contact-email" className="sc-label">
                Support Email
              </label>
              <input
                id="ws-contact-email"
                type="email"
                value={db.settings.contactInfo.email}
                onChange={(e) =>
                  updateSettings(
                    { contactInfo: { ...db.settings.contactInfo, email: e.target.value } },
                    { silent: true }
                  )
                }
                className="sc-input"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="ws-contact-hours" className="sc-label">
                Support Hours
              </label>
              <input
                id="ws-contact-hours"
                type="text"
                value={db.settings.contactInfo.hours}
                onChange={(e) =>
                  updateSettings(
                    { contactInfo: { ...db.settings.contactInfo, hours: e.target.value } },
                    { silent: true }
                  )
                }
                className="sc-input"
              />
            </div>
          </div>
        </div>

        {/* 3. Featured Clinics */}
        <div className="sc-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">
                Featured Clinics
              </h2>
              <p className="text-xs text-[#516678]">
                Select which active clinics appear in the Featured Clinics section on the homepage (
                <span className="font-semibold text-brand-primary tabular-nums">
                  {db.settings.featuredClinicIds.filter((id) => activeClinics.some((c) => c.id === id)).length}
                </span>{' '}
                selected).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateSettings(
                    { featuredClinicIds: activeClinics.map((c) => c.id) },
                    { silent: true }
                  )
                }
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Select all
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ featuredClinicIds: [] }, { silent: true })}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {activeClinics.map((c) => {
              const checked = featuredClinicSet.has(c.id);
              return (
                <label
                  key={c.id}
                  className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 transition ${
                    checked
                      ? 'border-brand-accent bg-brand-accent-soft/45'
                      : 'border-[#DCE5EE] bg-brand-bg hover:border-brand-accent/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFeaturedClinic(c.id)}
                    className="mt-0.5 accent-brand-accent"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-brand-primary">{c.name}</div>
                    <div className="text-xs text-[#516678]">
                      {c.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic'} · {c.area || c.city}
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        </div>

        {/* 4. Featured Doctors */}
        <div className="sc-card space-y-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-bold text-brand-primary">
                Featured Doctors
              </h2>
              <p className="text-xs text-[#516678]">
                Select which active doctors appear in the Featured Doctors grid on the homepage (
                <span className="font-semibold text-brand-primary tabular-nums">
                  {db.settings.featuredDoctorIds.filter((id) => activeDoctors.some((d) => d.id === id)).length}
                </span>{' '}
                selected).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  updateSettings(
                    { featuredDoctorIds: activeDoctors.slice(0, 6).map((d) => d.id) },
                    { silent: true }
                  )
                }
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Select top 6
              </button>
              <button
                type="button"
                onClick={() => updateSettings({ featuredDoctorIds: [] }, { silent: true })}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                Clear
              </button>
            </div>
          </div>

          <div className="relative max-w-sm">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              type="text"
              value={featuredDocSearch}
              onChange={(e) => setFeaturedDocSearch(e.target.value)}
              placeholder="Filter doctors by name, specialty, clinic..."
              className="sc-input pl-11 pr-3"
            />
          </div>

          <div className="grid max-h-80 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredActiveDoctors.map((d) => {
              const checked = featuredDoctorSet.has(d.id);
              const cl = getClinic(d.clinicId);
              return (
                <label
                  key={d.id}
                  className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                    checked
                      ? 'border-brand-accent bg-brand-accent-soft/45'
                      : 'border-[#DCE5EE] bg-brand-bg hover:border-brand-accent/60'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleFeaturedDoctor(d.id)}
                    className="mt-0.5 accent-brand-accent"
                  />
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-brand-primary">{d.name}</div>
                    <div className="truncate text-xs text-[#516678]">
                      {d.specialty} · {cl?.name || d.city}
                    </div>
                  </div>
                </label>
              );
            })}
            {filteredActiveDoctors.length === 0 && (
              <p className="col-span-full py-4 text-center text-xs text-[#516678]">
                No doctors match your search filter.
              </p>
            )}
          </div>
        </div>

        {/* 5. Navigation & Feature Toggles */}
        <div className="sc-card space-y-3 p-6">
          <h2 className="font-display text-base font-bold text-brand-primary">
            Visibility Options
          </h2>
          <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-[#193247]">
            <span>Show Contact page link in top navigation</span>
            <input
              type="checkbox"
              checked={db.settings.contact}
              onChange={(e) => updateSettings({ contact: e.target.checked })}
              className="accent-brand-accent"
            />
          </label>
          <label className="flex cursor-pointer items-center justify-between gap-4 text-sm text-[#193247]">
            <span>Show “Available today” badges &amp; doctor filter</span>
            <input
              type="checkbox"
              checked={db.settings.availability}
              onChange={(e) => updateSettings({ availability: e.target.checked })}
              className="accent-brand-accent"
            />
          </label>
          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[#DCE5EE] pt-4">
            <button type="submit" className="sc-btn sc-btn-primary">
              <Save className="h-4 w-4" />
              Save Website Settings
            </button>
          </div>
        </div>

        {/* 6. Reset Demo Data */}
        <div className="rounded-2xl border border-rose-200 bg-rose-50/75 p-5">
          <h3 className="text-sm font-bold text-rose-900">Reset Demo Data</h3>
          <p className="mt-1 text-xs text-rose-800">
            Restores default clinics, doctors, receptionists, patients, sample appointments,
            website copy, and default Ocean theme settings.
          </p>
          <button
            type="button"
            onClick={() =>
              openConfirm({
                title: 'Reset all demo data?',
                message: 'This clears local changes and restores the original Smart Clinic seed data.',
                confirmLabel: 'Reset to default',
                danger: true,
                onConfirm: resetDemoData,
              })
            }
            className="sc-btn sc-btn-danger-solid sc-btn-sm mt-3"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset to default
          </button>
        </div>
      </form>
    );
  }

  // TAB: OVERVIEW (concise: 4 KPI cards + quick actions + clinic status list, no repeated full appointment list)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-xs text-[#516678]">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
          <p>
            <strong>Website Admin Governance:</strong> Manages platform clinics, doctors,
            receptionists, patients, appointments, billing, and branding.
          </p>
        </div>
        <span className="text-[11px] font-semibold text-brand-primary tabular-nums">
          {activeReceptionists.length} active receptionists
        </span>
      </div>

      {/* 4 EXACT REQUESTED OVERVIEW CARDS */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Clinics"
          value={activeClinics.length}
          hint={`${largeClinics.length} Large · ${smallClinics.length} Small`}
          tone="sky"
        />
        <StatCard
          label="Total Doctors"
          value={activeDoctors.length}
          hint="Active in directory"
          tone="emerald"
        />
        <StatCard
          label="Total Patients"
          value={activePatients.length}
          hint="Registered patient accounts"
          tone="teal"
        />
        <StatCard
          label="Total Appointments"
          value={db.appointments.length}
          hint={`${db.appointments.filter((a) => a.status === 'Pending').length} pending`}
          tone="amber"
        />
      </div>

      {/* Two-Column Concise Summary Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="sc-card p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-brand-primary">
              Platform Clinics ({activeClinics.length})
            </h2>
            <button
              type="button"
              onClick={() => setActiveTab('Clinics')}
              className="text-xs font-semibold theme-teal-text cursor-pointer hover:underline"
            >
              Manage Clinics
            </button>
          </div>
          <div className="divide-y divide-[#E9EFF5]">
            {activeClinics.map((c) => (
              <div key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <div className="min-w-0">
                  <div className="truncate font-semibold text-brand-primary">{c.name}</div>
                  <div className="text-xs text-[#516678]">
                    {c.type === 'Large Hospital' ? 'Large Clinic' : 'Small Clinic'} ·{' '}
                    {getActiveDoctors(c.id).length} doctors
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold ${
                    c.status === 'Open' ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {c.status}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="sc-card flex flex-col justify-between p-5 lg:col-span-5">
          <div>
            <h2 className="font-display text-base font-bold text-brand-primary">Quick Actions</h2>
            <p className="mt-0.5 text-xs text-[#6E8294]">
              Jump to platform governance, calendar summaries, or settings.
            </p>
            <div className="mt-4 grid gap-2.5">
              <button
                type="button"
                onClick={() => setActiveTab('My Calendar')}
                className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
              >
                <span>Open My Calendar (Summaries)</span>
                <ExternalLink className="h-4 w-4 text-brand-accent" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('Appointments')}
                className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
              >
                <span>Appointments &amp; History</span>
                <ExternalLink className="h-4 w-4 text-brand-accent" />
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('Billing & Payments')}
                className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
              >
                <span>Billing &amp; Payments</span>
                <ExternalLink className="h-4 w-4 text-brand-accent" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setSettingsSubTab('theme');
                  setActiveTab('Website Settings');
                }}
                className="flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-left text-sm font-semibold text-brand-primary cursor-pointer transition hover:border-brand-accent"
              >
                <span>Theme &amp; Website Settings</span>
                <Palette className="h-4 w-4 text-brand-accent" />
              </button>
            </div>
          </div>
          <div className="mt-4 border-t border-[#EEF3F7] pt-3 text-xs text-[#6E8294] tabular-nums">
            {db.appointments.filter((a) => a.status === 'Accepted').length} accepted ·{' '}
            {db.appointments.filter((a) => a.status === 'Completed').length} completed ·{' '}
            {db.appointments.filter((a) => a.status === 'Cancelled').length} cancelled
          </div>
        </section>
      </div>
    </div>
  );
};
