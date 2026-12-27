import React, { useState } from 'react';
import { CheckCircle2, Clock, Mail, MapPin, Phone, PhoneCall, Send } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';

interface ContactErrors {
  name?: string;
  email?: string;
  subject?: string;
  message?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ContactPage: React.FC = () => {
  const { db, notify, openEmergencyModal } = useClinic();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ContactErrors>({});
  const [submittedRecord, setSubmittedRecord] = useState<{
    name: string;
    email: string;
    subject: string;
    message: string;
    submittedAt: string;
  } | null>(null);

  const clearError = (field: keyof ContactErrors) => {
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
    const nextErrors: ContactErrors = {};
    if (!name.trim() || name.trim().length < 2) {
      nextErrors.name = 'Please enter your name (at least 2 characters).';
    }
    if (!email.trim()) {
      nextErrors.email = 'Please enter your email address.';
    } else if (!EMAIL_PATTERN.test(email.trim())) {
      nextErrors.email = 'Please enter a valid email address (e.g., name@example.com).';
    }
    if (!subject.trim() || subject.trim().length < 3) {
      nextErrors.subject = 'Please enter a subject (at least 3 characters).';
    }
    if (!message.trim() || message.trim().length < 10) {
      nextErrors.message = 'Please enter a message (at least 10 characters).';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      notify('Please complete all required fields highlighted in red.', 'error');
      return;
    }

    setSubmittedRecord({
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
      submittedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    });
    notify('Local demo submission recorded (no external email sent).', 'success');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <h1 className="font-display text-3xl font-bold tracking-tight text-brand-primary">
        Contact {db.settings.name || 'Smart Clinic'}
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-[#516678]">
        Questions about clinic onboarding, appointment coordination, or platform feedback? Submit a
        local demo inquiry below.
      </p>

      <div className="mt-8 grid gap-8 md:grid-cols-12">
        <div className="space-y-4 md:col-span-5">
          <div className="sc-card p-6">
            <h2 className="font-display text-base font-bold text-brand-primary">Support desk (demo)</h2>
            <div className="mt-4 space-y-3 text-sm text-[#193247]">
              <p className="flex items-center gap-2.5">
                <MapPin className="h-4 w-4 shrink-0 text-brand-accent" />
                <span>{db.settings.contactInfo.address}</span>
              </p>
              <p className="flex items-center gap-2.5 tabular-nums">
                <Phone className="h-4 w-4 shrink-0 text-brand-accent" />
                <span>{db.settings.contactInfo.phone}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-brand-accent" />
                <span className="break-all">{db.settings.contactInfo.email}</span>
              </p>
              <p className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 shrink-0 text-brand-accent" />
                <span>{db.settings.contactInfo.hours}</span>
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs leading-relaxed text-amber-900">
            <strong>Local Demo Notice:</strong> This contact form validates required fields in your
            browser and clearly records submissions as local demo previews without sending an
            external email.
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-900">
            <span className="inline-flex items-center gap-2 font-semibold">
              <PhoneCall className="h-4 w-4 shrink-0 text-rose-700" />
              Medical emergency? Do not use this form.
            </span>
            <button
              type="button"
              onClick={openEmergencyModal}
              className="rounded-lg border border-rose-300 bg-white px-2.5 py-1 font-semibold text-rose-700 cursor-pointer hover:bg-rose-100"
            >
              Emergency Info
            </button>
          </div>
        </div>

        <div className="md:col-span-7">
          {submittedRecord ? (
            <div className="rounded-2xl border border-brand-accent/30 bg-brand-accent-soft p-6 sm:p-8">
              <div className="text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-brand-accent" />
                <span className="mt-3 inline-block rounded-md border border-brand-accent/30 bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-brand-accent">
                  Local Demo Submission
                </span>
                <h2 className="mt-2 font-display text-lg font-bold text-brand-primary">
                  Message Validated Locally (No Email Sent)
                </h2>
                <p className="mt-1 text-xs text-[#516678]">
                  Recorded in this browser preview at {submittedRecord.submittedAt}.
                </p>
              </div>

              <dl className="mt-5 space-y-2.5 rounded-xl border border-[#DCE5EE] bg-white p-4 text-xs">
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2">
                  <dt className="font-semibold text-[#6E8294]">Name</dt>
                  <dd className="font-medium text-brand-primary sm:col-span-2">{submittedRecord.name}</dd>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2">
                  <dt className="font-semibold text-[#6E8294]">Email</dt>
                  <dd className="break-all font-medium text-brand-primary sm:col-span-2">{submittedRecord.email}</dd>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2">
                  <dt className="font-semibold text-[#6E8294]">Subject</dt>
                  <dd className="font-medium text-brand-primary sm:col-span-2">{submittedRecord.subject}</dd>
                </div>
                <div className="grid grid-cols-1 gap-1 sm:grid-cols-3 sm:gap-2">
                  <dt className="font-semibold text-[#6E8294]">Message</dt>
                  <dd className="whitespace-pre-wrap text-[#193247] sm:col-span-2">
                    {submittedRecord.message}
                  </dd>
                </div>
              </dl>

              <div className="mt-5 text-center">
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
                  className="sc-btn sc-btn-navy"
                >
                  Send another local demo message
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="sc-card space-y-4 p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="contact-name" className="sc-label">
                    Name *
                  </label>
                  <input
                    id="contact-name"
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
                  <label htmlFor="contact-email" className="sc-label">
                    Email *
                  </label>
                  <input
                    id="contact-email"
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
                <label htmlFor="contact-subject" className="sc-label">
                  Subject *
                </label>
                <input
                  id="contact-subject"
                  type="text"
                  required
                  value={subject}
                  onChange={(e) => {
                    setSubject(e.target.value);
                    clearError('subject');
                  }}
                  placeholder="e.g., Clinic onboarding, Appointment help, Feedback"
                  className={`sc-input ${errors.subject ? 'border-rose-400' : ''}`}
                />
                {errors.subject && <p className="mt-1 text-xs text-rose-700">{errors.subject}</p>}
              </div>
              <div>
                <label htmlFor="contact-message" className="sc-label">
                  Message *
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    clearError('message');
                  }}
                  placeholder="Write your message..."
                  className={`sc-textarea ${errors.message ? 'border-rose-400' : ''}`}
                />
                {errors.message && <p className="mt-1 text-xs text-rose-700">{errors.message}</p>}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-[#6E8294]">
                  Local demo submission only — validates locally without live email dispatch.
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
    </div>
  );
};
