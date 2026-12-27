import React from 'react';
import { PhoneCall, Image as ImageIcon } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BrandMarkIcon } from './MedicalIcons';

export const Footer: React.FC = () => {
  const { db, navigate, openAuth, openEmergencyModal, openCreditsModal } = useClinic();

  return (
    <footer className="no-print sc-footer-surface border-t border-[#CFE0EB]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-4">
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl theme-teal-bg text-white shadow-[0_2px_8px_rgba(13,155,145,0.25)]">
                <BrandMarkIcon className="h-5 w-5" />
              </span>
              <span className="font-display text-lg font-bold tracking-tight theme-navy-text">
                {db.settings.name || 'Smart Clinic'}
              </span>
            </button>
            <p className="mt-3 max-w-md text-sm leading-relaxed text-[#516678]">
              A connected appointment booking and clinic operations platform uniting patients,
              doctors, front-desk receptionists, clinic heads, and website administrators.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-[#516678]">
              <span>{db.settings.contactInfo.address}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{db.settings.contactInfo.phone}</span>
              <span aria-hidden="true">·</span>
              <span>{db.settings.contactInfo.email}</span>
            </div>
            <p className="mt-2.5 text-xs text-[#6E8294]">
              Demo notice: All clinics, doctors, appointments, and phone numbers shown here are
              fictional and stored locally in your browser.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold text-brand-primary">Explore</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#516678]">
              <li>
                <button type="button" onClick={() => navigate('doctors')} className="cursor-pointer transition hover:text-brand-accent">
                  Find Doctors
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('clinics')} className="cursor-pointer transition hover:text-brand-accent">
                  Find Clinics
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('services')} className="cursor-pointer transition hover:text-brand-accent">
                  Services
                </button>
              </li>
              <li>
                <button type="button" onClick={() => navigate('about')} className="cursor-pointer transition hover:text-brand-accent">
                  About
                </button>
              </li>
              {db.settings.contact && (
                <li>
                  <button type="button" onClick={() => navigate('contact')} className="cursor-pointer transition hover:text-brand-accent">
                    Contact
                  </button>
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-bold text-brand-primary">Access & Information</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-[#516678]">
              <li>
                <button type="button" onClick={() => openAuth('patient')} className="cursor-pointer transition hover:text-brand-accent">
                  Patient Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openAuth('clinic')} className="cursor-pointer transition hover:text-brand-accent">
                  Hospital / Clinic Portal
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openAuth('admin')} className="cursor-pointer transition hover:text-brand-accent">
                  Website Admin
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openEmergencyModal}
                  className="inline-flex items-center gap-1.5 font-medium text-rose-700 cursor-pointer transition hover:text-rose-800"
                >
                  <PhoneCall className="h-3.5 w-3.5" />
                  Emergency Information
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={openCreditsModal}
                  className="inline-flex items-center gap-1.5 cursor-pointer transition hover:text-brand-accent"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  Photo Credits
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#DCE5EE] pt-6 text-xs text-[#6E8294] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {db.settings.name || 'Smart Clinic'}. Fictional healthcare demo.</p>
          <p>Not for medical emergencies. Local browser storage mode.</p>
        </div>
      </div>
    </footer>
  );
};
