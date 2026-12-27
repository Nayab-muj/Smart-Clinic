import React, { useState } from 'react';
import {
  Upload,
  Trash2,
  Save,
  Plus,
  Pencil,
  ExternalLink,
  CalendarDays,
  Languages,
  Award,
  BadgeCheck,
  RotateCcw,
} from 'lucide-react';
import { Clinic, Doctor } from '../types/clinic';
import { SPECIALTIES, getDoctorPortrait, hasStockPortrait } from '../data/seedData';
import { resizeImageToDataUrl } from '../utils/storage';
import { Modal } from './Modal';
import { DoctorAvatar } from './DoctorAvatar';
import { HospitalIcon } from './MedicalIcons';

interface DoctorFormModalProps {
  mode: 'add' | 'edit';
  clinic: Clinic;
  clinics?: Clinic[];
  doctor?: Doctor;
  onSave: (doctor: Omit<Doctor, 'id'> & { id?: string }) => void;
  onClose: () => void;
  onError: (msg: string) => void;
}

export const DoctorFormModal: React.FC<DoctorFormModalProps> = ({
  mode,
  clinic,
  clinics,
  doctor,
  onSave,
  onClose,
  onError,
}) => {
  const isEdit = mode === 'edit' && Boolean(doctor);

  const [selectedClinicId, setSelectedClinicId] = useState(doctor?.clinicId || clinic.id);
  const resolvedClinic =
    (clinics && clinics.find((c) => c.id === selectedClinicId)) || clinic;

  const [name, setName] = useState(doctor?.name || '');
  const [gender, setGender] = useState<'Female' | 'Male' | 'Other'>(doctor?.gender || 'Female');
  const [specialty, setSpecialty] = useState(doctor?.specialty || SPECIALTIES[0]);
  const [qualification, setQualification] = useState(doctor?.qualification || 'MBBS, MD');
  const [experience, setExperience] = useState(doctor?.experience || '5 years');
  const [fee, setFee] = useState(doctor?.fee || '₹600');
  const [days, setDays] = useState(doctor?.days || 'Mon–Sat');
  const [hours, setHours] = useState(doctor?.hours || '9:00 AM–1:00 PM');
  const [languages, setLanguages] = useState(doctor?.languages || 'English, Hindi');
  const [reg, setReg] = useState(doctor?.reg || '');
  const [intro, setIntro] = useState(doctor?.intro || '');
  const [today, setToday] = useState(doctor ? Boolean(doctor.today) : true);

  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(doctor?.photoDataUrl);
  const [photoRemoved, setPhotoRemoved] = useState<boolean>(Boolean(doctor?.photoRemoved));
  const [photoConsent, setPhotoConsent] = useState<boolean>(Boolean(doctor?.photoConsent));
  const [formError, setFormError] = useState('');

  const previewDoctor: Doctor = {
    id: doctor?.id || 'preview-doc',
    name: name.trim() || 'Doctor Preview',
    specialty,
    qualification,
    experience,
    reg,
    languages,
    fee,
    days,
    hours,
    intro,
    clinicId: resolvedClinic.id,
    city: resolvedClinic.city,
    today,
    gender,
    photoDataUrl,
    photoRemoved,
    photoConsent,
    active: doctor?.active ?? true,
  };

  const previewPortrait = getDoctorPortrait(previewDoctor);
  const hasVisiblePhoto = Boolean(previewPortrait);
  const canRestoreStock =
    Boolean(doctor?.id && hasStockPortrait(doctor.id)) &&
    (photoRemoved || Boolean(photoDataUrl));

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!photoConsent) {
      setFormError('Please check the consent box before uploading or replacing a doctor photo.');
      onError('Please confirm display consent before uploading a photo.');
      e.target.value = '';
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 400);
      setPhotoDataUrl(dataUrl);
      setPhotoRemoved(false);
      setPhotoConsent(true);
      setFormError('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to process this image.';
      setFormError(message);
      onError(message);
    }
    e.target.value = '';
  };

  const handleRemovePhoto = () => {
    setPhotoDataUrl(undefined);
    setPhotoRemoved(true);
    setFormError('');
  };

  const handleRestoreStockPhoto = () => {
    setPhotoDataUrl(undefined);
    setPhotoRemoved(false);
    setFormError('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Doctor full name is required.');
      return;
    }
    if (!qualification.trim() || !experience.trim() || !fee.trim()) {
      setFormError('Qualification, experience, and consultation fee are required.');
      return;
    }
    if (!days.trim() || !hours.trim()) {
      setFormError('Available days and available times are required.');
      return;
    }

    onSave({
      id: isEdit ? doctor?.id : undefined,
      name: name.trim(),
      gender,
      specialty,
      qualification: qualification.trim(),
      experience: experience.trim(),
      fee: fee.trim(),
      days: days.trim(),
      hours: hours.trim(),
      languages: languages.trim() || 'English, Hindi',
      reg: reg.trim() || doctor?.reg || `KMC-DEMO-${Math.floor(4000 + Math.random() * 5000)}`,
      intro: intro.trim() || `Specialist in ${specialty} at ${resolvedClinic.name}.`,
      clinicId: resolvedClinic.id,
      city: resolvedClinic.city,
      today,
      photoDataUrl,
      photoRemoved,
      photoConsent,
      active: doctor?.active ?? true,
    });
    onClose();
  };

  return (
    <Modal
      title={isEdit ? `Edit Doctor — ${doctor?.name}` : 'Add New Doctor'}
      subtitle={
        isEdit
          ? `Update profile details, schedule, fee, or photo for ${resolvedClinic.name}.`
          : `New doctors appear immediately in the public directory and Doctor Dashboard selector.`
      }
      size="lg"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {formError && (
          <div
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm font-medium text-rose-700"
          >
            {formError}
          </div>
        )}

        {/* Optional Profile Photo Upload / Replace / Remove */}
        <div className="flex flex-col gap-4 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 sm:flex-row sm:items-center">
          <DoctorAvatar doctor={previewDoctor} size="xl" />
          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <div className="text-sm font-bold text-brand-primary">Optional Profile Photo</div>
              <p className="text-xs text-[#516678]">
                Upload a JPEG/PNG image (resized locally to 400×400 in your browser).
              </p>
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-xs text-[#193247]">
              <input
                type="checkbox"
                checked={photoConsent}
                onChange={(e) => setPhotoConsent(e.target.checked)}
                className="mt-0.5 accent-brand-accent"
              />
              <span>I confirm permission to display this portrait in the local demo directory.</span>
            </label>
            <div className="flex flex-wrap gap-2">
              <label className="sc-btn sc-btn-primary sc-btn-sm cursor-pointer">
                <Upload className="h-3.5 w-3.5" />
                {hasVisiblePhoto ? 'Replace photo' : 'Upload photo'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {hasVisiblePhoto && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="sc-btn sc-btn-danger sc-btn-sm"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Remove photo
                </button>
              )}
              {canRestoreStock && (
                <button
                  type="button"
                  onClick={handleRestoreStockPhoto}
                  className="sc-btn sc-btn-secondary sc-btn-sm"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Restore demo portrait
                </button>
              )}
            </div>
            <p className="text-[11px] text-[#6E8294]">
              {previewPortrait?.isStock
                ? 'Showing illustrative Pexels demo portrait (not the listed fictional doctor).'
                : previewPortrait
                  ? 'Showing custom uploaded doctor photo.'
                  : 'Showing polished professional initials avatar.'}
            </p>
          </div>
        </div>

        {/* Core Required Form Fields */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="doc-modal-name" className="sc-label">
              Full name *
            </label>
            <input
              id="doc-modal-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Dr. Full Name"
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-gender" className="sc-label">
              Gender *
            </label>
            <select
              id="doc-modal-gender"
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
            <label htmlFor="doc-modal-specialty" className="sc-label">
              Specialty *
            </label>
            <select
              id="doc-modal-specialty"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="sc-select"
            >
              {SPECIALTIES.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="doc-modal-qualification" className="sc-label">
              Qualification *
            </label>
            <input
              id="doc-modal-qualification"
              type="text"
              required
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="MBBS, MD"
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-experience" className="sc-label">
              Experience *
            </label>
            <input
              id="doc-modal-experience"
              type="text"
              required
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              placeholder="e.g., 8 years"
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-fee" className="sc-label">
              Consultation fee *
            </label>
            <input
              id="doc-modal-fee"
              type="text"
              required
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              placeholder="₹600"
              className="sc-input tabular-nums"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-days" className="sc-label">
              Available days *
            </label>
            <input
              id="doc-modal-days"
              type="text"
              required
              value={days}
              onChange={(e) => setDays(e.target.value)}
              placeholder="Mon–Sat"
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-hours" className="sc-label">
              Available times *
            </label>
            <input
              id="doc-modal-hours"
              type="text"
              required
              value={hours}
              onChange={(e) => setHours(e.target.value)}
              placeholder="9:00 AM–1:00 PM"
              className="sc-input"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="doc-modal-clinic" className="sc-label">
              Clinic
            </label>
            {clinics && clinics.length > 0 ? (
              <select
                id="doc-modal-clinic"
                value={selectedClinicId}
                onChange={(e) => setSelectedClinicId(e.target.value)}
                className="sc-select"
              >
                {clinics.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.city})
                  </option>
                ))}
              </select>
            ) : (
              <input
                id="doc-modal-clinic"
                type="text"
                readOnly
                value={`${clinic.name} (${clinic.city})`}
                className="sc-input bg-brand-bg font-semibold text-brand-primary"
              />
            )}
          </div>
          <div>
            <label htmlFor="doc-modal-languages" className="sc-label">
              Languages (optional)
            </label>
            <input
              id="doc-modal-languages"
              type="text"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              placeholder="English, Hindi"
              className="sc-input"
            />
          </div>
          <div>
            <label htmlFor="doc-modal-reg" className="sc-label">
              Registration ID (optional)
            </label>
            <input
              id="doc-modal-reg"
              type="text"
              value={reg}
              onChange={(e) => setReg(e.target.value)}
              placeholder="KMC-DEMO-XXXX"
              className="sc-input tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="doc-modal-intro" className="sc-label">
              Short biography (optional)
            </label>
            <textarea
              id="doc-modal-intro"
              rows={2}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              placeholder="Clinical focus and patient care summary"
              className="sc-textarea"
            />
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#193247]">
          <input
            type="checkbox"
            checked={today}
            onChange={(e) => setToday(e.target.checked)}
            className="h-4 w-4 accent-brand-accent"
          />
          <span>Available today in public doctor directory</span>
        </label>

        <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-[#DCE5EE] pt-4">
          <button type="button" onClick={onClose} className="sc-btn sc-btn-secondary">
            Cancel
          </button>
          <button type="submit" className="sc-btn sc-btn-primary">
            {isEdit ? (
              <>
                <Save className="h-4 w-4" />
                Save Changes
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Add Doctor
              </>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
};

interface DoctorViewModalProps {
  doctor: Doctor;
  clinic: Clinic;
  appointmentCount: number;
  onClose: () => void;
  onEdit: () => void;
  onViewPublicProfile: () => void;
}

export const DoctorViewModal: React.FC<DoctorViewModalProps> = ({
  doctor,
  clinic,
  appointmentCount,
  onClose,
  onEdit,
  onViewPublicProfile,
}) => {
  const isActive = doctor.active !== false;

  return (
    <Modal
      title="Doctor Profile Details"
      subtitle={`${clinic.name} · ${isActive ? 'Active in directory' : 'Removed from directory (history preserved)'}`}
      size="md"
      onClose={onClose}
    >
      <div className="space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="shrink-0">
            <DoctorAvatar doctor={doctor} size="xl" />
            {getDoctorPortrait(doctor)?.isStock && (
              <p className="mt-1.5 text-[11px] text-[#6E8294]">Illustrative demo portrait</p>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h3 className="font-display text-xl font-bold text-brand-primary">{doctor.name}</h3>
            <p className="text-sm font-semibold theme-teal-text">{doctor.specialty}</p>
            <p className="mt-1 text-xs text-[#516678]">{doctor.qualification}</p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <span
                className={`inline-flex items-center rounded-md border px-2 py-0.5 text-xs font-semibold ${
                  isActive
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-[#DCE5EE] bg-brand-bg text-[#6E8294]'
                }`}
              >
                {isActive ? 'Active' : 'Removed'}
              </span>
              {doctor.gender && (
                <span className="rounded-md border border-[#DCE5EE] bg-brand-bg px-2 py-0.5 text-xs font-medium text-[#193247]">
                  {doctor.gender}
                </span>
              )}
              <span className="rounded-md border border-[#DCE5EE] bg-brand-accent-soft px-2 py-0.5 text-xs font-semibold text-brand-primary tabular-nums">
                {doctor.fee}
              </span>
            </div>
          </div>
        </div>

        <div className="grid gap-3 rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 text-xs sm:grid-cols-2">
          <div className="flex items-start gap-2">
            <HospitalIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Clinic</div>
              <div className="font-semibold text-brand-primary">{clinic.name}</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Award className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Experience</div>
              <div className="font-semibold text-brand-primary">{doctor.experience}</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Available Days & Times</div>
              <div className="font-semibold text-brand-primary">
                {doctor.days} · {doctor.hours}
              </div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <Languages className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Languages</div>
              <div className="font-semibold text-brand-primary">{doctor.languages}</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Registration ID</div>
              <div className="font-mono font-semibold text-brand-primary">{doctor.reg}</div>
            </div>
          </div>
          <div className="flex items-start gap-2">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <div className="font-semibold text-[#6E8294]">Appointment History</div>
              <div className="font-semibold text-brand-primary tabular-nums">
                {appointmentCount} {appointmentCount === 1 ? 'record' : 'records'}
              </div>
            </div>
          </div>
        </div>

        {doctor.intro && (
          <p className="text-sm leading-relaxed text-[#516678]">{doctor.intro}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DCE5EE] pt-4">
          {isActive ? (
            <button
              type="button"
              onClick={onViewPublicProfile}
              className="sc-btn sc-btn-secondary sc-btn-sm"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open public profile
            </button>
          ) : (
            <span className="text-xs text-[#6E8294]">Hidden from public directory</span>
          )}
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="sc-btn sc-btn-secondary sc-btn-sm">
              Close
            </button>
            <button type="button" onClick={onEdit} className="sc-btn sc-btn-primary sc-btn-sm">
              <Pencil className="h-3.5 w-3.5" />
              Edit Doctor
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
