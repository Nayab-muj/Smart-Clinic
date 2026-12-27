import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Printer, Receipt } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { formatDateReadable, formatSlot24To12, formatToken } from '../utils/storage';
import { formatInr, formatRemainingDeadline, isDeadlineExpired } from '../utils/payments';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { BrandMarkIcon } from './MedicalIcons';

export const AppointmentSlipModal: React.FC<{ appointmentId: string }> = ({ appointmentId }) => {
  const { db, getClinic, getDoctor, getPaymentForAppointment, closeModal, openReceipt } = useClinic();
  const appointment = db.appointments.find((a) => a.id === appointmentId);

  if (!appointment) {
    return (
      <Modal title="Appointment Slip" size="sm" onClose={closeModal}>
        <p className="text-sm text-[#516678]">Appointment record not found.</p>
      </Modal>
    );
  }

  const clinic = getClinic(appointment.clinicId);
  const doctor = getDoctor(appointment.doctorId);
  const payment = getPaymentForAppointment(appointment.id);
  const paymentStatus = payment?.status ?? appointment.paymentStatus ?? 'Unpaid';
  const feeInr = payment?.amountInr ?? appointment.feeInr ?? 0;
  const isPending = appointment.status === 'Pending';
  const isAccepted = appointment.status === 'Accepted';
  const isCancelled = appointment.status === 'Cancelled';
  const expired = isDeadlineExpired(appointment.confirmationDeadlineAt);
  const modalTitle = isPending
    ? 'Appointment Request Summary'
    : isAccepted
      ? 'Appointment Confirmed'
      : isCancelled
        ? 'Appointment Cancelled'
        : 'Appointment Slip';

  return (
    <Modal title={modalTitle} size="md" onClose={closeModal}>
      <div
        id="print-slip"
        className="rounded-xl border border-[#DCE5EE] bg-white p-4 text-[#193247] shadow-[0_2px_8px_rgba(16,43,70,0.04)] print:border-none print:shadow-none sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE5EE] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl theme-navy-bg text-white">
              <BrandMarkIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold leading-tight text-brand-primary">
                {clinic?.name || db.settings.name}
              </h3>
              <p className="text-xs text-[#516678]">{clinic?.address || 'Bengaluru'}</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
              {isPending ? 'Token' : 'Token Number'}
            </div>
            <div className="font-mono text-2xl font-bold theme-navy-text tabular-nums">
              {formatToken(appointment.token)}
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs">
          <span className="font-semibold text-brand-primary">
            {isPending
              ? paymentStatus === 'Paid'
                ? 'Payment Received — Waiting for clinic confirmation'
                : 'Appointment Request Summary (Pending)'
              : isAccepted
                ? 'Appointment Confirmed'
                : isCancelled
                  ? 'Appointment Cancelled'
                  : 'Appointment Completed'}
          </span>
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={appointment.status} />
            <PaymentStatusBadge status={paymentStatus} />
          </div>
        </div>

        {isPending && paymentStatus === 'Paid' && appointment.confirmationDeadlineAt && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              {expired
                ? 'Confirmation window elapsed. This request is pending automatic timeout cancellation.'
                : `Clinic confirmation deadline: ${formatRemainingDeadline(appointment.confirmationDeadlineAt)}.`}
            </span>
          </div>
        )}

        {isAccepted && (
          <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-950">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              <strong>Appointment Confirmed:</strong> Token {formatToken(appointment.token)} is
              active for your visit.
            </span>
          </div>
        )}

        {isCancelled && (paymentStatus === 'Refund Pending' || paymentStatus === 'Refunded' || payment?.refundStatus === 'Failed') && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-950">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
            <span>
              {paymentStatus === 'Refunded'
                ? `Full refund of ${formatInr(payment?.refundAmountInr || feeInr)} confirmed.`
                : payment?.refundStatus === 'Failed'
                  ? 'Refund attempt failed — Smart Clinic admin follow-up is required.'
                  : 'Your appointment could not be accepted. Your refund is being processed.'}
            </span>
          </div>
        )}

        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3.5 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#6E8294]">Appointment ID</dt>
            <dd className="font-mono font-semibold text-brand-primary">{appointment.id}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Status &amp; Payment</dt>
            <dd className="mt-0.5 flex flex-wrap gap-1.5">
              <StatusBadge status={appointment.status} />
              <PaymentStatusBadge status={paymentStatus} />
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Patient Name</dt>
            <dd className="font-semibold text-brand-primary">{appointment.patientName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Age / Gender / Mobile</dt>
            <dd className="tabular-nums text-[#193247]">
              {appointment.age}y · {appointment.gender} · {appointment.mobile}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Doctor Name &amp; Specialty</dt>
            <dd className="font-semibold text-brand-primary">{doctor?.name || 'Doctor'}</dd>
            <dd className="text-xs text-[#516678]">{doctor?.specialty || appointment.visitType}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Appointment Date &amp; Time</dt>
            <dd className="font-semibold text-brand-primary tabular-nums">
              {formatDateReadable(appointment.date)}
            </dd>
            <dd className="text-xs font-medium text-[#516678] tabular-nums">
              {formatSlot24To12(appointment.time)} · Fee {feeInr > 0 ? formatInr(feeInr) : doctor?.fee || '—'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Visit Type</dt>
            <dd className="font-semibold text-brand-primary">
              {appointment.visitType || 'In-clinic Consultation'}
              {appointment.walkIn ? ' (Walk-in)' : ''}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">
              {appointment.acceptedDate ? 'Accepted Date' : 'Created Date'}
            </dt>
            <dd className="font-mono text-xs text-[#193247] tabular-nums">
              {(appointment.acceptedDate || appointment.created).slice(0, 16).replace('T', ' ')}
            </dd>
          </div>
          {appointment.reason && (
            <div className="col-span-2">
              <dt className="text-xs text-[#6E8294]">Reason / Visit Note</dt>
              <dd className="text-[#193247]">{appointment.reason}</dd>
            </div>
          )}
          {appointment.status === 'Cancelled' && appointment.cancellationReason && (
            <div className="col-span-2">
              <dt className="text-xs text-rose-700">Cancellation Reason</dt>
              <dd className="text-xs font-medium text-rose-900">{appointment.cancellationReason}</dd>
            </div>
          )}
        </dl>

        <div className="mt-6 border-t border-dashed border-[#C6D4E1] pt-3 text-xs text-[#6E8294]">
          {isPending
            ? 'Note: This request summary is pending staff approval. Arrive 10 minutes prior once confirmed.'
            : 'Please arrive 10 minutes before your slot. Demo slip generated locally in browser storage.'}
        </div>
      </div>

      <div className="no-print mt-4 flex flex-wrap justify-end gap-2.5">
        <button
          type="button"
          onClick={() => openReceipt(appointment.id)}
          className="sc-btn sc-btn-secondary"
        >
          <Receipt className="h-4 w-4" />
          View Payment Receipt
        </button>
        <button type="button" onClick={closeModal} className="sc-btn sc-btn-secondary">
          Close
        </button>
        <button type="button" onClick={() => window.print()} className="sc-btn sc-btn-primary">
          <Printer className="h-4 w-4" />
          Print Slip
        </button>
      </div>
    </Modal>
  );
};
