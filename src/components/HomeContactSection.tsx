import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  Send,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';

interface HomeContactErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const HomeContactSection: React.FC = () => {
  const { db, notify, navigate, openEmergencyModal } = useClinic();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<HomeContactErrors>({});
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    email: string;
    subject: string;
    message: string;
  } | null>(null);

  const clearError = (field: keyof HomeContactErrors) => {
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: HomeContactErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address.';
    }
    if (!subject.trim() || subject.trim().length < 3) {
      nextErrors.subject = 'Please enter a subject (at least 3 characters).';
    }
    if (!message.trim() || message.trim().length < 10) {
      nextErrors.message = 'Please enter a message (at least 10 characters).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      notify('Please fix the highlighted contact form fields.', 'error');
      return;
    }

    setSubmittedRecord({
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
    });
    notify('Local demo submission recorded (no external email sent).', 'success');
  };

  return (
    <section
      id="contact"
      className="mx-auto max-w-7xl scroll-mt-20 px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] theme-teal-text">
            Get in Touch
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-brand-primary sm:text-3xl">
            Contact {db.settings.name || 'Smart Clinic'}
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-[#516678]">
            Questions about booking flows, onboarding a clinic, or using role dashboards? Reach our
            demo support desk below.
          </p>
        </div>
        {db.settings.contact && (
          <button
            type="button"
            onClick={() => navigate('contact')}
            className="sc-btn sc-btn-secondary sc-btn-sm"
          >
            Open full contact page
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-4 lg:col-span-5">
          <div className="sc-card flex-1 p-6">
            <h3 className="font-display text-base font-bold text-brand-primary">
              Support desk details (demo)
            </h3>
            <p className="mt-1 text-xs text-[#6E8294]">
              Fictional contact details shown for platform preview.
            </p>
            <div className="mt-5 space-y-4 text-sm text-[#193247]">
              <div className="flex items-start gap-3">
                <span className="sc-icon-tile h-9 w-9 shrink-0">
                  <MapPin className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#6E8294]">Address</div>
                  <div className="font-medium">{db.settings.contactInfo.address}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="sc-icon-tile h-9 w-9 shrink-0">
                  <Phone className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#6E8294]">Helpline</div>
                  <div className="font-medium tabular-nums">{db.settings.contactInfo.phone}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="sc-icon-tile h-9 w-9 shrink-0">
                  <Mail className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#6E8294]">Email</div>
                  <div className="break-all font-medium">{db.settings.contactInfo.email}</div>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <span className="sc-icon-tile h-9 w-9 shrink-0">
                  <Clock className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-xs font-semibold text-[#6E8294]">Hours</div>
                  <div className="font-medium">{db.settings.contactInfo.hours}</div>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-rose-800">
              <PhoneCall className="h-4 w-4 shrink-0" />
              <span>Need urgent medical care?</span>
            </div>
            <button
              type="button"
              onClick={openEmergencyModal}
              className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 cursor-pointer transition hover:bg-rose-100"
            >
              Emergency Info
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          {submittedRecord ? (
            <div className="flex h-full min-h-[290px] flex-col items-center justify-center rounded-2xl border border-brand-accent/30 bg-brand-accent-soft p-8 text-center">
              <CheckCircle2 className="h-11 w-11 text-brand-accent" />
              <span className="mt-3 inline-block rounded-md border border-brand-accent/30 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                Local Demo Submission
              </span>
              <h3 className="mt-2 font-display text-lg font-bold text-brand-primary">
                Inquiry Validated Locally (No Email Sent)
              </h3>
              <p className="mt-1.5 max-w-md text-sm text-[#193247]">
                Thank you, <strong>{submittedRecord.name}</strong>. Your inquiry regarding{' '}
                <strong>“{submittedRecord.subject}”</strong> passed local validation for{' '}
                {submittedRecord.email}. No live email was transmitted.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSubmittedRecord(null);
                  setName('');
                  setEmail('');
                  setSubject('');
                  setMessage('');
                  setErrors({});
                }}
                className="sc-btn sc-btn-navy mt-5"
              >
                Send another local demo message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="sc-card space-y-4 p-6 sm:p-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="home-contact-name" className="sc-label">
                    Name *
                  </label>
                  <input
                    id="home-contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      clearError('name');
                    }}
                    placeholder="Your full name"
                    className={`sc-input ${errors.name ? 'border-rose-400' : ''}`}
                  />
                  {errors.name && <p className="mt-1 text-xs text-rose-700">{errors.name}</p>}
                </div>
                <div>
                  <label htmlFor="home-contact-email" className="sc-label">
                    Email *
                  </label>
                  <input
                    id="home-contact-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearError('email');
                    }}
                    placeholder="you@example.com"
                    className={`sc-input ${errors.email ? 'border-rose-400' : ''}`}
                  />
                  {errors.email && <p className="mt-1 text-xs text-rose-700">{errors.email}</p>}
                </div>
              </div>
              <div>
                <label htmlFor="home-contact-subject" className="sc-label">
                  Subject *
                </label>
                <input
                  id="home-contact-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    clearError('subject');
                  }}
                  placeholder="e.g., Clinic onboarding, Appointment support, Platform feedback"
                  className={`sc-input ${errors.subject ? 'border-rose-400' : ''}`}
                />
                {errors.subject && <p className="mt-1 text-xs text-rose-700">{errors.subject}</p>}
              </div>
              <div>
                <label htmlFor="home-contact-message" className="sc-label">
                  Message *
                </label>
                <textarea
                  id="home-contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    clearError('message');
                  }}
                  placeholder="How can our team help you?"
                  className={`sc-textarea ${errors.message ? 'border-rose-400' : ''}`}
                />
                {errors.message && <p className="mt-1 text-xs text-rose-700">{errors.message}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#6E8294]">
                  Local demo submission only — validates locally without external email dispatch.
                </span>
                <button type="submit" className="sc-btn sc-btn-primary">
                  <Send className="h-4 w-4" />
                  Submit Demo Message
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
