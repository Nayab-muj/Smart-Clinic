import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  CheckCircle2,
  Clock,
  MessageCircle,
  Printer,
  Receipt,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import {
  buildWhatsAppLink,
  formatDateReadable,
  formatSlot24To12,
  formatToken,
  getClinicWhatsAppContact,
} from '../utils/storage';
import {
  formatInr,
  formatRemainingDeadline,
  formatTimestampShort,
  isDeadlineExpired,
} from '../utils/payments';
import { StatusBadge } from '../components/StatusBadge';
import { PaymentStatusBadge } from '../components/PaymentStatusBadge';
import { HospitalIcon } from '../components/MedicalIcons';

export const AppointmentDetailPage: React.FC = () => {
  const {
    db,
    me,
    selectedAppointmentId,
    getClinic,
    getDoctor,
    getPaymentForAppointment,
    navigate,
    openSlip,
    openReceipt,
  } = useClinic();
  const appointment = db.appointments.find((a) => a.id === selectedAppointmentId);

  if (!appointment) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-14 text-center">
        <p className="text-[#516678]">Appointment record not found.</p>
        <button
          type="button"
          onClick={() => navigate(me ? 'dashboard' : 'home')}
          className="sc-btn sc-btn-primary mt-4"
        >
          Go back
        </button>
      </div>
    );
  }

  const clinic = getClinic(appointment.clinicId);
  const doctor = getDoctor(appointment.doctorId);
  const payment = getPaymentForAppointment(appointment.id);
  const paymentStatus = payment?.status ?? appointment.paymentStatus ?? 'Unpaid';
  const feeInr = payment?.amountInr ?? appointment.feeInr ?? 0;
  const expired = isDeadlineExpired(appointment.confirmationDeadlineAt);
  const tokenLabel = formatToken(appointment.token);
  const waContact = getClinicWhatsAppContact(clinic);
  const waMessage = `Hello ${clinic?.name || 'Smart Clinic'}, appointment details:\nID: ${appointment.id}\nToken: ${tokenLabel}\nVisit Type: ${appointment.visitType || 'In-clinic Consultation'}\nPatient: ${appointment.patientName}\nDoctor: ${doctor?.name}\nDate: ${formatDateReadable(appointment.date)}\nTime: ${formatSlot24To12(appointment.time)}\nStatus: ${appointment.status}\nPayment: ${paymentStatus}`;
  const waLink = waContact ? buildWhatsAppLink(waContact, waMessage) : null;

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <button
        type="button"
        onClick={() => navigate(me ? 'dashboard' : 'home')}
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#516678] cursor-pointer transition hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {me ? 'dashboard' : 'home'}
      </button>

      <div className="sc-card mt-5 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#DCE5EE] pb-5">
          <div>
            <p className="font-mono text-xs font-semibold text-[#6E8294]">{appointment.id}</p>
            <h1 className="mt-1 font-display text-2xl font-bold text-brand-primary tabular-nums">
              {appointment.token > 0 ? `Token ${tokenLabel}` : 'Token Pending Confirmation'}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <StatusBadge status={appointment.status} />
              <PaymentStatusBadge status={paymentStatus} />
              <span className="text-xs text-[#516678]">
                {appointment.visitType || 'In-clinic Consultation'} · Routed via {appointment.route}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => openSlip(appointment.id)} className="sc-btn sc-btn-navy">
              <Printer className="h-4 w-4" />
              View Appointment Slip
            </button>
            <button type="button" onClick={() => openReceipt(appointment.id)} className="sc-btn sc-btn-secondary">
              <Receipt className="h-4 w-4" />
              View Payment Receipt
            </button>
            {waLink ? (
              <a
                href={waLink}
                target="_blank"
                rel="noopener noreferrer"
                title={`Opens WhatsApp chat with ${waContact} using a prepared message (not sent automatically)`}
                className="sc-btn sc-btn-soft"
              >
                <MessageCircle className="h-4 w-4" />
                Open WhatsApp Chat
              </a>
            ) : (
              <button
                type="button"
                disabled
                title="No clinic WhatsApp contact configured"
                className="sc-btn sc-btn-secondary cursor-not-allowed opacity-60"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp Not Configured
              </button>
            )}
          </div>
        </div>

        {/* Status-specific banners */}
        {appointment.status === 'Accepted' && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-950">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div>
              <div className="font-bold">Appointment Confirmed</div>
              <p className="mt-0.5">
                {doctor?.name} at {clinic?.name} on {formatDateReadable(appointment.date)} at{' '}
                {formatSlot24To12(appointment.time)} · Token{' '}
                <strong className="font-mono">{tokenLabel}</strong> · Payment: {paymentStatus}.
              </p>
            </div>
          </div>
        )}

        {appointment.status === 'Pending' && paymentStatus === 'Paid' && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
            <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <div className="font-bold">Payment Received — Waiting for clinic confirmation</div>
              <p className="mt-0.5">
                {appointment.confirmationDeadlineAt
                  ? expired
                    ? 'The confirmation deadline has passed. This request is pending automatic timeout cancellation and refund initiation.'
                    : `Confirmation deadline: ${formatRemainingDeadline(appointment.confirmationDeadlineAt)} (until ${formatTimestampShort(appointment.confirmationDeadlineAt)}).`
                  : `Waiting for confirmation by ${appointment.route}.`}
              </p>
            </div>
          </div>
        )}

        {appointment.status === 'Cancelled' &&
          (paymentStatus === 'Refund Pending' ||
            paymentStatus === 'Refunded' ||
            payment?.refundStatus === 'Failed') && (
            <div
              className={`mt-4 flex items-start gap-2.5 rounded-xl border p-3.5 text-xs ${
                paymentStatus === 'Refunded'
                  ? 'border-blue-200 bg-blue-50 text-blue-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              {paymentStatus === 'Refunded' ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              ) : (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              )}
              <div>
                <div className="font-bold">
                  {paymentStatus === 'Refunded'
                    ? 'Appointment Cancelled — Refund Confirmed'
                    : payment?.refundStatus === 'Failed'
                      ? 'Appointment Cancelled — Refund Failed (Admin Follow-Up Required)'
                      : 'Appointment Cancelled — Refund Being Processed'}
                </div>
                <p className="mt-0.5">
                  {paymentStatus === 'Refunded'
                    ? `Full refund of ${formatInr(payment?.refundAmountInr || feeInr)} confirmed on ${formatTimestampShort(payment?.refundConfirmedAt)}.`
                    : payment?.refundStatus === 'Failed'
                      ? payment?.refundFailureReason || 'The payment provider could not complete the refund.'
                      : 'Your appointment could not be accepted. Your refund is being processed. Funds have not reached your bank yet until confirmed by the provider.'}
                </p>
                <div className="mt-1 font-mono text-[11px]">
                  Original Amount: {formatInr(feeInr)}
                  {payment?.refundId ? ` · Refund Ref: ${payment.refundId}` : ''}
                </div>
              </div>
            </div>
          )}

        <p className="mt-3 text-xs text-[#516678]">
          {waContact
            ? `WhatsApp Booking opens ${clinic?.name || 'the clinic'}’s configured contact (${waContact}) with a pre-filled summary. Nothing is sent automatically.`
            : `${clinic?.name || 'This clinic'} does not have a real WhatsApp contact configured, so WhatsApp messaging is disabled.`}
        </p>

        <dl className="mt-6 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#6E8294]">Patient</dt>
            <dd className="font-semibold text-brand-primary">{appointment.patientName}</dd>
            <dd className="text-xs text-[#516678] tabular-nums">
              {appointment.age}y · {appointment.gender} · {appointment.mobile}
            </dd>
            <dd className="mt-0.5 font-mono text-[11px] text-[#6E8294]">
              Patient ID: {appointment.patientId}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Doctor</dt>
            <dd className="font-semibold text-brand-primary">{doctor?.name || 'Doctor'}</dd>
            <dd className="text-xs text-[#516678]">{doctor?.specialty}</dd>
            <dd className="mt-0.5 font-mono text-[11px] text-[#6E8294]">
              Doctor ID: {appointment.doctorId}
            </dd>
          </div>
          <div className="flex items-start gap-2.5">
            <HospitalIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic</dt>
              <dd className="font-semibold text-brand-primary">{clinic?.name || 'Clinic'}</dd>
              <dd className="text-xs text-[#516678]">{clinic?.address}</dd>
              <dd className="mt-0.5 font-mono text-[11px] text-[#6E8294]">
                Clinic ID: {appointment.clinicId}
              </dd>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
            <div>
              <dt className="text-xs text-[#6E8294]">Date &amp; Slot</dt>
              <dd className="font-semibold text-brand-primary tabular-nums">
                {formatDateReadable(appointment.date)}
              </dd>
              <dd className="text-xs text-[#516678] tabular-nums">
                {formatSlot24To12(appointment.time)} · Fee {feeInr > 0 ? formatInr(feeInr) : doctor?.fee || '—'}
              </dd>
            </div>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Visit Type &amp; Payment Method</dt>
            <dd className="font-semibold text-brand-primary">
              {appointment.visitType || 'In-clinic Consultation'}
              {appointment.walkIn ? ' (Walk-in)' : ''}
            </dd>
            <dd className="text-xs text-[#516678]">
              {payment?.method === 'clinic'
                ? `Pay at Clinic${payment.collectionMethodNote ? ` (${payment.collectionMethodNote})` : ''}`
                : payment?.method === 'razorpay'
                  ? `Razorpay (${payment.mode === 'demo' ? 'Demo Mode' : 'Live'})`
                  : appointment.paymentMethod === 'clinic'
                    ? 'Pay at Clinic'
                    : 'Pay Online (Razorpay)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Created Date</dt>
            <dd className="font-mono text-xs text-[#193247] tabular-nums">
              {appointment.created.slice(0, 16).replace('T', ' ')}
            </dd>
            {appointment.acceptedDate && (
              <p className="mt-1 font-mono text-xs text-emerald-700 tabular-nums">
                Accepted: {appointment.acceptedDate.slice(0, 16).replace('T', ' ')}
              </p>
            )}
          </div>

          {appointment.reason && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#6E8294]">Reason for visit</dt>
              <dd className="mt-0.5 text-[#193247]">{appointment.reason}</dd>
            </div>
          )}

          {appointment.status === 'Cancelled' && appointment.cancellationReason && (
            <div className="sm:col-span-2 rounded-lg border border-rose-200 bg-rose-50 p-3">
              <dt className="text-xs font-semibold text-rose-800">Cancellation Reason</dt>
              <dd className="mt-0.5 text-xs text-rose-900">{appointment.cancellationReason}</dd>
            </div>
          )}

          {appointment.adminNote && (
            <div className="sm:col-span-2 rounded-lg border border-amber-200 bg-amber-50 p-3">
              <dt className="text-xs font-semibold text-amber-800">Website Admin note</dt>
              <dd className="mt-0.5 text-xs text-amber-900">{appointment.adminNote}</dd>
            </div>
          )}
        </dl>

        {appointment.events && appointment.events.length > 0 && (
          <div className="mt-6 border-t border-[#DCE5EE] pt-5">
            <h2 className="text-xs font-bold uppercase tracking-wide text-[#516678]">
              Activity History
            </h2>
            <ul className="mt-3 space-y-2 text-xs text-[#516678]">
              {appointment.events.map((ev, idx) => (
                <li
                  key={idx}
                  className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E9EFF5] pb-2 last:border-b-0"
                >
                  <span>
                    <strong className="text-brand-primary">{ev.status}</strong> by {ev.by}
                    {ev.note ? ` — ${ev.note}` : ''}
                  </span>
                  <span className="font-mono text-[#6E8294] tabular-nums">
                    {ev.at.slice(0, 16).replace('T', ' ')}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};
