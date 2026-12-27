import React from 'react';
import { PhoneCall, ExternalLink, AlertTriangle, Download, ShieldCheck } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import {
  extractPexelsPhotoId,
  pexelsImageSourceUrl,
  pexelsPhotoPageUrl,
  PEXELS_LICENSE_SUMMARY,
  STOCK_PORTRAITS,
} from '../data/seedData';
import { downloadOfflineDirectoryHtml } from '../utils/offlineExport';
import { Modal } from './Modal';
import { AuthModal } from './AuthModal';
import { BookingModal } from './BookingModal';
import { AppointmentSlipModal } from './AppointmentSlipModal';
import { PaymentReceiptModal } from './PaymentReceiptModal';
import { LocationSearchModal } from './LocationSearchModal';
import { NotificationsModal } from './NotificationsModal';
import { HistoryTimelineModal } from './SmartCalendar';
import { DoctorAvatar } from './DoctorAvatar';

export const ModalHost: React.FC = () => {
  const { modal, closeModal, db, notify } = useClinic();
  if (!modal) return null;

  switch (modal.type) {
    case 'auth':
      return (
        <AuthModal
          initialGroup={modal.group}
          initialCategory={modal.clinicCategory}
          initialMode={modal.mode}
        />
      );
    case 'booking':
      return <BookingModal prefill={modal.prefill} />;
    case 'slip':
      return <AppointmentSlipModal appointmentId={modal.appointmentId} />;
    case 'receipt':
      return <PaymentReceiptModal appointmentId={modal.appointmentId} />;
    case 'location':
      return <LocationSearchModal />;
    case 'notifications':
      return <NotificationsModal />;
    case 'history':
      return <HistoryTimelineModal appointmentId={modal.appointmentId} />;
    case 'emergency':
      return (
        <Modal
          title="Emergency Information"
          subtitle="Smart Clinic is for scheduled outpatient consultations — never use routine bookings for emergencies."
          size="md"
          onClose={closeModal}
        >
          <div className="space-y-4">
            <div className="flex gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4">
              <PhoneCall className="mt-0.5 h-5 w-5 shrink-0 text-rose-700" />
              <div className="text-sm text-rose-950">
                <p className="font-bold">If you or someone nearby has a medical emergency:</p>
                <p className="mt-1 leading-relaxed text-rose-900">
                  Call emergency response immediately or go directly to the nearest 24/7 hospital
                  emergency department (casualty/trauma unit).
                </p>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#516678]">
                Verified Local Emergency Contacts (India / Bengaluru)
              </h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {[
                  {
                    number: '112',
                    name: 'National Emergency Helpline',
                    detail: '24/7 unified police, fire, and medical emergency dispatch',
                  },
                  {
                    number: '108',
                    name: 'Medical Emergency & Ambulance',
                    detail: 'Free emergency medical ambulance across Karnataka',
                  },
                  {
                    number: '102',
                    name: 'Maternal & Neonatal Ambulance',
                    detail: 'Dedicated emergency transport for expectant mothers & infants',
                  },
                  {
                    number: '14416',
                    name: 'Tele-MANAS Helpline',
                    detail: '24/7 Govt. of India mental health crisis & support line',
                  },
                ].map((item) => (
                  <a
                    key={item.number}
                    href={`tel:${item.number}`}
                    className="flex items-start justify-between gap-2 rounded-xl border border-[#DCE5EE] bg-white p-3 transition hover:border-rose-300 hover:bg-rose-50/40"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-brand-primary">{item.name}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-[#516678]">
                        {item.detail}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 font-mono text-sm font-extrabold text-rose-700 tabular-nums">
                      {item.number}
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-950">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" />
                Why routine appointments are unsuitable for emergencies
              </div>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-amber-900">
                <li>
                  Online bookings stay <strong>Pending</strong> until a receptionist or doctor reviews
                  and confirms the slot, which is not immediate.
                </li>
                <li>
                  Outpatient appointments are scheduled in future 30-minute consultation windows and
                  do not alert emergency triage or ambulance dispatch teams.
                </li>
                <li>
                  Urgent symptoms—such as chest pain, breathing trouble, sudden weakness or slurred
                  speech, severe bleeding, or loss of consciousness—require immediate emergency care.
                </li>
              </ul>
            </div>

            <p className="text-xs text-[#516678]">
              Note: 112, 108, 102, and 14416 above are official Indian public emergency numbers.
              Clinics, doctors, and clinic desk phone numbers shown inside this app are fictional
              demonstration records.
            </p>

            <button type="button" onClick={closeModal} className="sc-btn sc-btn-navy w-full">
              Understood
            </button>
          </div>
        </Modal>
      );
    case 'credits':
      return (
        <Modal
          title="Illustrative Demo Portraits & Licensing"
          subtitle="Distinct stock photographs embedded locally for demonstration and offline export."
          size="lg"
          onClose={closeModal}
        >
          <div className="space-y-4">
            <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 text-xs text-[#193247]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                  <div className="space-y-1">
                    <div className="font-bold text-brand-primary">
                      {PEXELS_LICENSE_SUMMARY.name} &amp; Non-Representation Notice
                    </div>
                    <p className="leading-relaxed text-[#516678]">
                      {PEXELS_LICENSE_SUMMARY.terms} Photographed individuals are not real doctors at
                      CityCare or LittleCare and do not endorse this demo.
                    </p>
                    <a
                      href={PEXELS_LICENSE_SUMMARY.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold theme-teal-text hover:underline"
                    >
                      Review Pexels License terms
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    downloadOfflineDirectoryHtml(db);
                    notify('Offline HTML directory exported with embedded portraits.', 'success');
                  }}
                  className="sc-btn sc-btn-primary sc-btn-sm shrink-0 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export Offline HTML
                </button>
              </div>
            </div>

            <div className="max-h-[420px] space-y-2 overflow-y-auto pr-1">
              {Object.entries(STOCK_PORTRAITS).map(([id, portrait]) => {
                const doc = db.doctors.find((d) => d.id === id);
                const photoId = extractPexelsPhotoId(portrait.source);
                const imageUrl = photoId ? pexelsImageSourceUrl(photoId) : portrait.source;
                const pageUrl = photoId ? pexelsPhotoPageUrl(photoId) : portrait.source;
                const embedded = portrait.data.startsWith('data:image/');
                return (
                  <div
                    key={id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DCE5EE] bg-white px-3.5 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      {doc ? (
                        <DoctorAvatar doctor={doc} size="sm" />
                      ) : (
                        <img
                          src={portrait.data || imageUrl}
                          alt={`Illustrative Pexels stock portrait ${photoId || id}`}
                          className="h-10 w-10 shrink-0 rounded-lg border border-[#DCE5EE] object-cover object-top"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2">
                          <span className="font-semibold text-brand-primary">{doc?.name || id}</span>
                          {doc?.specialty && (
                            <span className="text-[#516678]">· {doc.specialty}</span>
                          )}
                          {photoId && (
                            <span className="font-mono text-[11px] text-[#6E8294] tabular-nums">
                              Pexels #{photoId}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-[#516678]">
                          {imageUrl}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-[11px] font-semibold text-emerald-700">
                        {embedded ? 'Embedded offline' : 'External fallback'}
                      </span>
                      <a
                        href={pageUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold theme-teal-text hover:underline"
                      >
                        Pexels
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </Modal>
      );
    case 'confirm':
      return (
        <Modal title={modal.title} size="sm" onClose={closeModal}>
          <div className="space-y-4">
            <div className="flex items-start gap-3">
              {modal.danger && (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              )}
              <p className="text-sm leading-relaxed text-[#193247]">{modal.message}</p>
            </div>
            <div className="flex justify-end gap-2.5 pt-2">
              <button type="button" onClick={closeModal} className="sc-btn sc-btn-secondary">
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  modal.onConfirm();
                  closeModal();
                }}
                className={`sc-btn ${modal.danger ? 'sc-btn-danger-solid' : 'sc-btn-primary'}`}
              >
                {modal.confirmLabel || 'Confirm'}
              </button>
            </div>
          </div>
        </Modal>
      );
    default:
      return null;
  }
};
