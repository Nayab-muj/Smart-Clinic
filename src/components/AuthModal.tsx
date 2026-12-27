import React, { useState } from 'react';
import { UserRound, ShieldCheck, ArrowRight, PlusCircle } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS, SPECIALTIES } from '../data/seedData';
import { EntryGroup } from '../types/clinic';
import { Modal } from './Modal';
import { WorkspaceCards } from './WorkspaceCards';
import { HospitalIcon } from './MedicalIcons';

interface AuthModalProps {
  initialGroup?: EntryGroup;
  initialCategory?: 'Large Hospital' | 'Small Clinic';
  initialMode?: 'login' | 'signup';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  initialGroup,
  initialCategory,
  initialMode,
}) => {
  const {
    db,
    closeModal,
    loginAs,
    createPatientAccount,
    createAdminAccount,
    registerClinicWithAccounts,
  } = useClinic();

  const [group, setGroup] = useState<EntryGroup>(initialGroup || 'clinic');
  const [clinicCategory, setClinicCategory] = useState<'All' | 'Large Hospital' | 'Small Clinic'>(
    initialCategory || 'All'
  );
  const [clinicMode, setClinicMode] = useState<'login' | 'register'>(
    initialMode === 'signup' ? 'register' : 'login'
  );

  // Patient signup
  const [patientName, setPatientName] = useState('');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('');

  // Admin signup
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  // Clinic registration
  const [clinicName, setClinicName] = useState('');
  const [clinicType, setClinicType] = useState<'Large Hospital' | 'Small Clinic'>(
    initialCategory || 'Small Clinic'
  );
  const [area, setArea] = useState('Indiranagar');
  const [address, setAddress] = useState('');
  const [specialty, setSpecialty] = useState('Family Medicine');
  const [timings, setTimings] = useState('Mon–Sat, 9:00 AM–6:00 PM');
  const [phone, setPhone] = useState('');
  const [desc, setDesc] = useState('');
  const [hasReceptionist, setHasReceptionist] = useState(false);
  const [receptionistName, setReceptionistName] = useState('');
  const [headName, setHeadName] = useState('');
  const [doctorName, setDoctorName] = useState('');
  const [doctorSpecialty, setDoctorSpecialty] = useState('Family Medicine');
  const [doctorQualification, setDoctorQualification] = useState('MBBS, MD');
  const [doctorFee, setDoctorFee] = useState('₹500');
  const [doctorDays, setDoctorDays] = useState('Mon–Sat');
  const [doctorHours, setDoctorHours] = useState('9:00 AM–1:00 PM');

  const [error, setError] = useState('');

  const patientAccounts = db.accounts.filter((a) => a.role === 'Patient' && a.active);
  const adminAccounts = db.accounts.filter((a) => a.role === 'Admin' && a.active);

  const handlePatientSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    setError('');
    createPatientAccount({ name: patientName, email: patientEmail, phone: patientPhone });
  };

  const handleAdminSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) {
      setError('Please enter an administrator name.');
      return;
    }
    setError('');
    createAdminAccount({ name: adminName, email: adminEmail });
  };

  const handleClinicRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicName.trim() || !doctorName.trim()) {
      setError('Clinic name and primary doctor name are required.');
      return;
    }
    setError('');
    registerClinicWithAccounts({
      clinicName,
      type: clinicType,
      city: 'Bengaluru',
      area,
      address: address || `${area}, Bengaluru, Karnataka`,
      specialty,
      timings,
      phone,
      desc,
      hasReceptionist: clinicType === 'Large Hospital' ? true : hasReceptionist,
      receptionistName,
      headName,
      doctorName,
      doctorSpecialty,
      doctorFee,
      doctorDays,
      doctorHours,
      doctorQualification,
    });
  };

  return (
    <Modal
      title="Sign in or create a demo profile"
      subtitle="Select a role to explore connected workflows stored locally in your browser."
      size="lg"
      onClose={closeModal}
    >
      {/* 3 Role Entry Tabs */}
      <div className="grid grid-cols-1 gap-1.5 rounded-xl border border-[#DCE5EE] bg-brand-bg p-1 sm:grid-cols-3">
        {[
          { id: 'clinic' as const, label: 'Hospital / Clinic', icon: HospitalIcon },
          { id: 'patient' as const, label: 'Patient', icon: UserRound },
          { id: 'admin' as const, label: 'Website Admin', icon: ShieldCheck },
        ].map(({ id, label, icon: Icon }) => {
          const active = group === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setGroup(id);
                setError('');
              }}
              className={`flex items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-xs font-semibold cursor-pointer transition sm:text-sm whitespace-nowrap ${
                active
                  ? 'bg-white theme-navy-text shadow-[0_2px_6px_rgba(16,43,70,0.08)]'
                  : 'text-[#516678] hover:text-brand-primary'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* HOSPITAL / CLINIC */}
      {group === 'clinic' && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {(['login', 'register'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    setClinicMode(m);
                    setError('');
                  }}
                  className={`sc-btn sc-btn-sm ${
                    clinicMode === m ? 'sc-btn-navy' : 'sc-btn-secondary'
                  }`}
                >
                  {m === 'login' ? 'Open demo workspace' : 'Register hospital / clinic'}
                </button>
              ))}
            </div>

            {clinicMode === 'login' && (
              <div className="flex items-center gap-1 text-xs">
                {(['All', 'Large Hospital', 'Small Clinic'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setClinicCategory(cat)}
                    className={`rounded-md px-2.5 py-1 font-medium cursor-pointer transition ${
                      clinicCategory === cat
                        ? 'theme-teal2-bg theme-navy-text font-semibold'
                        : 'text-[#516678] hover:bg-brand-bg'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            )}
          </div>

          {clinicMode === 'login' ? (
            <WorkspaceCards categoryFilter={clinicCategory} compact />
          ) : (
            <form onSubmit={handleClinicRegister} className="space-y-4">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <div>
                  <label className="sc-label">Facility type</label>
                  <select
                    value={clinicType}
                    onChange={(e) => {
                      const val = e.target.value as 'Large Hospital' | 'Small Clinic';
                      setClinicType(val);
                      if (val === 'Large Hospital') setHasReceptionist(true);
                    }}
                    className="sc-select"
                  >
                    <option value="Small Clinic">Small Clinic (1 doctor, optional receptionist)</option>
                    <option value="Large Hospital">Large Hospital (Clinic Head + Receptionist + Doctors)</option>
                  </select>
                </div>
                <div>
                  <label className="sc-label">Hospital / Clinic name *</label>
                  <input
                    type="text"
                    required
                    value={clinicName}
                    onChange={(e) => setClinicName(e.target.value)}
                    placeholder="e.g., Koramangala Care Clinic"
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Locality (Bengaluru)</label>
                  <select value={area} onChange={(e) => setArea(e.target.value)} className="sc-select">
                    {BENGALURU_AREAS.map((a) => (
                      <option key={a.area} value={a.area}>
                        {a.area}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="sc-label">Main specialty</label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="sc-select"
                  >
                    <option value="Multispeciality">Multispeciality</option>
                    {SPECIALTIES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="sc-label">Street address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g., 14, 100 Feet Road, Indiranagar"
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Timings</label>
                  <input
                    type="text"
                    value={timings}
                    onChange={(e) => setTimings(e.target.value)}
                    className="sc-input"
                  />
                </div>
                <div>
                  <label className="sc-label">Clinic phone (demo)</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="080-4000-0000"
                    className="sc-input tabular-nums"
                  />
                </div>
              </div>

              {clinicType === 'Small Clinic' ? (
                <div className="sc-card-soft p-4">
                  <p className="text-xs font-bold text-brand-primary">
                    Do you have a receptionist to handle appointments?
                  </p>
                  <p className="mt-0.5 text-xs text-[#516678]">
                    If Yes, both Doctor and Receptionist dashboards are created. If No, the Doctor
                    manages appointments and clinic details directly.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-4">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-[#193247]">
                      <input
                        type="radio"
                        name="hasReceptionist"
                        checked={hasReceptionist}
                        onChange={() => setHasReceptionist(true)}
                      />
                      Yes, enable receptionist desk
                    </label>
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-[#193247]">
                      <input
                        type="radio"
                        name="hasReceptionist"
                        checked={!hasReceptionist}
                        onChange={() => setHasReceptionist(false)}
                      />
                      No, doctor handles directly
                    </label>
                  </div>
                </div>
              ) : (
                <div className="sc-card-soft p-4">
                  <p className="text-xs font-bold text-brand-primary">
                    Large Hospital setup includes Clinic Head, compulsory Receptionist desk, and
                    Doctor workspace.
                  </p>
                  <div className="mt-3 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="sc-label">Clinic Head name</label>
                      <input
                        type="text"
                        value={headName}
                        onChange={(e) => setHeadName(e.target.value)}
                        placeholder="Clinic Head name"
                        className="sc-input"
                      />
                    </div>
                    <div>
                      <label className="sc-label">Receptionist name</label>
                      <input
                        type="text"
                        value={receptionistName}
                        onChange={(e) => setReceptionistName(e.target.value)}
                        placeholder="Receptionist name"
                        className="sc-input"
                      />
                    </div>
                  </div>
                </div>
              )}

              {clinicType === 'Small Clinic' && hasReceptionist && (
                <div>
                  <label className="sc-label">Receptionist name</label>
                  <input
                    type="text"
                    value={receptionistName}
                    onChange={(e) => setReceptionistName(e.target.value)}
                    placeholder="e.g., Priya Front Desk"
                    className="sc-input"
                  />
                </div>
              )}

              <div className="border-t border-[#DCE5EE] pt-4">
                <h4 className="mb-3 text-xs font-bold uppercase tracking-wide text-[#516678]">
                  Primary Doctor Profile
                </h4>
                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label className="sc-label">Doctor full name *</label>
                    <input
                      type="text"
                      required
                      value={doctorName}
                      onChange={(e) => setDoctorName(e.target.value)}
                      placeholder="Dr. Full Name"
                      className="sc-input"
                    />
                  </div>
                  <div>
                    <label className="sc-label">Specialty</label>
                    <select
                      value={doctorSpecialty}
                      onChange={(e) => setDoctorSpecialty(e.target.value)}
                      className="sc-select"
                    >
                      {SPECIALTIES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="sc-label">Qualification</label>
                    <input
                      type="text"
                      value={doctorQualification}
                      onChange={(e) => setDoctorQualification(e.target.value)}
                      placeholder="e.g., MBBS, MD"
                      className="sc-input"
                    />
                  </div>
                  <div>
                    <label className="sc-label">Consultation fee</label>
                    <input
                      type="text"
                      value={doctorFee}
                      onChange={(e) => setDoctorFee(e.target.value)}
                      placeholder="e.g., ₹500"
                      className="sc-input tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="sc-label">Working days</label>
                    <input
                      type="text"
                      value={doctorDays}
                      onChange={(e) => setDoctorDays(e.target.value)}
                      placeholder="e.g., Mon–Sat"
                      className="sc-input"
                    />
                  </div>
                  <div>
                    <label className="sc-label">Consulting hours</label>
                    <input
                      type="text"
                      value={doctorHours}
                      onChange={(e) => setDoctorHours(e.target.value)}
                      placeholder="e.g., 9:00 AM–1:00 PM"
                      className="sc-input"
                    />
                  </div>
                </div>
                <div className="mt-3.5">
                  <label className="sc-label">Short clinic description (optional)</label>
                  <textarea
                    rows={2}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="Briefly describe the facility and services offered"
                    className="sc-textarea"
                  />
                </div>
              </div>

              <button type="submit" className="sc-btn sc-btn-primary w-full">
                <PlusCircle className="h-4 w-4" />
                Register & open workspace
              </button>
            </form>
          )}
        </div>
      )}

      {/* PATIENT */}
      {group === 'patient' && (
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-brand-primary">Continue with a demo patient</h3>
            <p className="mt-1 text-xs text-[#516678]">
              View seeded appointment history and book new slots right away.
            </p>
            <div className="mt-3 space-y-2.5">
              {patientAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => loginAs(acc.id)}
                  className="group flex w-full items-center justify-between rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-left cursor-pointer shadow-[0_1px_4px_rgba(16,43,70,0.04)] transition hover:border-brand-accent hover:shadow-[0_4px_12px_rgba(16,43,70,0.08)]"
                >
                  <div>
                    <div className="text-sm font-semibold text-brand-primary">{acc.name}</div>
                    <div className="text-xs text-[#516678]">
                      {acc.email || acc.phone || 'Patient demo account'}
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#6E8294] transition group-hover:translate-x-0.5 group-hover:text-brand-accent" />
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handlePatientSignup}
            className="space-y-3.5 border-t border-[#DCE5EE] pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0"
          >
            <h3 className="text-sm font-bold text-brand-primary">Create new patient profile</h3>
            <div>
              <label className="sc-label">Full name *</label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Your full name"
                className="sc-input"
              />
            </div>
            <div>
              <label className="sc-label">Mobile number (demo)</label>
              <input
                type="tel"
                value={patientPhone}
                onChange={(e) => setPatientPhone(e.target.value)}
                placeholder="9876543210"
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Email address (optional)</label>
              <input
                type="email"
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                placeholder="name@example.com"
                className="sc-input"
              />
            </div>
            <button type="submit" className="sc-btn sc-btn-primary w-full">
              Create patient account
            </button>
          </form>
        </div>
      )}

      {/* WEBSITE ADMIN */}
      {group === 'admin' && (
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          <div>
            <h3 className="text-sm font-bold text-brand-primary">Open Website Admin demo</h3>
            <p className="mt-1 text-xs text-[#516678]">
              Manage clinics, doctors, staff, theme settings, appointment overrides, and issues.
            </p>
            <div className="mt-3 space-y-2.5">
              {adminAccounts.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => loginAs(acc.id)}
                  className="group flex w-full items-center justify-between rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-left cursor-pointer shadow-[0_1px_4px_rgba(16,43,70,0.04)] transition hover:border-brand-accent hover:shadow-[0_4px_12px_rgba(16,43,70,0.08)]"
                >
                  <div>
                    <div className="text-sm font-semibold text-brand-primary">{acc.name}</div>
                    <div className="text-xs text-[#516678]">Platform Administrator</div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#6E8294] transition group-hover:translate-x-0.5 group-hover:text-brand-accent" />
                </button>
              ))}
            </div>
          </div>

          <form
            onSubmit={handleAdminSignup}
            className="space-y-3.5 border-t border-[#DCE5EE] pt-5 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0"
          >
            <h3 className="text-sm font-bold text-brand-primary">Create admin demo profile</h3>
            <div>
              <label className="sc-label">Admin name *</label>
              <input
                type="text"
                required
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
                placeholder="Administrator name"
                className="sc-input"
              />
            </div>
            <div>
              <label className="sc-label">Admin email (optional)</label>
              <input
                type="email"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
                placeholder="admin@smartclinic.demo"
                className="sc-input"
              />
            </div>
            <button type="submit" className="sc-btn sc-btn-navy w-full">
              Create admin profile
            </button>
          </form>
        </div>
      )}
    </Modal>
  );
};
