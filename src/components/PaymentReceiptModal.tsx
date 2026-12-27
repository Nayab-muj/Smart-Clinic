import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, Printer, RefreshCw, ShieldAlert } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { formatDateReadable, formatSlot24To12, formatToken } from '../utils/storage';
import { formatInr, formatTimestampShort } from '../utils/payments';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { BrandMarkIcon } from './MedicalIcons';

export const PaymentReceiptModal: React.FC<{ appointmentId: string }> = ({ appointmentId }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    getPaymentForAppointment,
    confirmRefundResult,
    retryRefundRequest,
    closeModal,
    openSlip,
  } = useClinic();

  const appointment = db.appointments.find((a) => a.id === appointmentId);
  if (!appointment) {
    return (
      <Modal title="Payment Receipt" size="sm" onClose={closeModal}>
        <p className="text-sm text-[#516678]">Appointment record not found.</p>
      </Modal>
    );
  }

  const clinic = getClinic(appointment.clinicId);
  const doctor = getDoctor(appointment.doctorId);
  const payment = getPaymentForAppointment(appointment.id);
  const amount = payment?.amountInr ?? appointment.feeInr ?? 0;
  const effectiveStatus = payment?.status ?? appointment.paymentStatus ?? 'Unpaid';
  const isRefundPending = payment?.refundStatus === 'Refund Pending';
  const isRefundFailed = payment?.refundStatus === 'Failed';
  const isRefunded = payment?.refundStatus === 'Refunded';
  const canSimulateRefund =
    payment &&
    payment.mode === 'demo' &&
    (payment.refundStatus === 'Refund Pending' || payment.refundStatus === 'Failed') &&
    (me?.role === 'Admin' || me?.role === 'Receptionist' || me?.role === 'Hospital Admin' || me?.role === 'Doctor');

  return (
    <Modal title="Payment Receipt" subtitle={`Appointment ${appointment.id}`} size="md" onClose={closeModal}>
      <div
        id="print-slip"
        className="rounded-xl border border-[#DCE5EE] bg-white p-4 text-[#193247] print:border-none print:shadow-none sm:p-6"
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DCE5EE] pb-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl theme-navy-bg text-white">
              <BrandMarkIcon className="h-5 w-5" />
            </span>
            <div>
              <h3 className="font-display text-lg font-bold leading-tight text-brand-primary">
                {clinic?.name || db.settings.name}
              </h3>
              <p className="text-xs text-[#516678]">
                Consultation Fee Receipt · {payment?.provider || 'Clinic Desk'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
              Amount
            </div>
            <div className="font-display text-2xl font-extrabold text-brand-primary tabular-nums">
              {formatInr(amount)}
            </div>
          </div>
        </div>

        {/* Mode honesty badge */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3 py-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-brand-primary">Payment Status</span>
            <PaymentStatusBadge status={effectiveStatus} />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[#516678]">Appointment</span>
            <StatusBadge status={appointment.status} />
          </div>
        </div>

        {payment?.mode === 'demo' && (
          <div className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
            <span>
              <strong>Demo Receipt:</strong> Recorded in local demonstration mode. No real money
              was charged or transferred.
            </span>
          </div>
        )}

        {/* Details */}
        <dl className="mt-5 grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs text-[#6E8294]">Receipt / Payment ID</dt>
            <dd className="font-mono text-xs font-semibold text-brand-primary">
              {payment?.id || 'Pending collection'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Appointment Reference</dt>
            <dd className="font-mono text-xs font-semibold text-brand-primary">
              {appointment.id} ({formatToken(appointment.token)})
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Patient</dt>
            <dd className="font-semibold text-brand-primary">{appointment.patientName}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Doctor</dt>
            <dd className="font-semibold text-brand-primary">{doctor?.name || 'Doctor'}</dd>
            <dd className="text-xs text-[#516678]">{doctor?.specialty}</dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Date &amp; Slot</dt>
            <dd className="font-semibold text-brand-primary tabular-nums">
              {formatDateReadable(appointment.date)} · {formatSlot24To12(appointment.time)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Funds Belong To</dt>
            <dd className="font-semibold text-brand-primary">{clinic?.name || 'Selected Clinic'}</dd>
            <dd className="text-xs text-[#516678]">
              {payment?.method === 'clinic'
                ? `Collected at clinic desk${payment.collectionMethodNote ? ` (${payment.collectionMethodNote})` : ''}`
                : 'Razorpay Route (separate from Smart Clinic subscriptions)'}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Payment Date</dt>
            <dd className="text-xs font-medium text-[#193247] tabular-nums">
              {formatTimestampShort(payment?.collectedAt || payment?.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#6E8294]">Booking Type</dt>
            <dd className="text-xs font-semibold text-[#193247]">
              {appointment.walkIn ? 'Walk-in Consultation' : 'Online Appointment'}
            </dd>
          </div>
          {payment?.orderId && (
            <div className="sm:col-span-2">
              <dt className="text-xs text-[#6E8294]">Order / Provider Payment Reference</dt>
              <dd className="font-mono text-[11px] text-[#516678] break-all">
                Order: {payment.orderId}
                {payment.providerPaymentId ? ` · Payment: ${payment.providerPaymentId}` : ''}
              </dd>
            </div>
          )}
        </dl>

        {/* Refund tracking box */}
        {(isRefundPending || isRefundFailed || isRefunded) && (
          <div
            className={`mt-5 rounded-xl border p-4 text-xs ${
              isRefunded
                ? 'border-blue-200 bg-blue-50 text-blue-950'
                : isRefundFailed
                  ? 'border-rose-200 bg-rose-50 text-rose-950'
                  : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            <div className="flex items-start gap-2.5">
              {isRefunded ? (
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
              ) : isRefundFailed ? (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
              ) : (
                <Clock className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="font-bold">
                  {isRefunded
                    ? 'Refund Confirmed by Provider'
                    : isRefundFailed
                      ? 'Refund Request Failed — Admin Follow-Up Required'
                      : 'Appointment Cancelled — Refund Being Processed'}
                </div>
                <p className="leading-relaxed">
                  {isRefunded
                    ? `Full refund of ${formatInr(payment?.refundAmountInr || amount)} was confirmed on ${formatTimestampShort(payment?.refundConfirmedAt)}.`
                    : isRefundFailed
                      ? payment?.refundFailureReason || 'The provider could not complete the refund.'
                      : 'Your appointment could not be accepted. Your refund is being processed. Funds have not yet reached your bank account until the provider confirms settlement.'}
                </p>
                <div className="font-mono text-[11px]">
                  Original Amount: {formatInr(amount)} · Appointment: {appointment.id}
                  {payment?.refundId ? ` · Refund Ref: ${payment.refundId}` : ''}
                </div>
              </div>
            </div>

            {canSimulateRefund && (
              <div className="no-print mt-3 flex flex-wrap gap-2 border-t border-black/10 pt-3">
                <button
                  type="button"
                  onClick={() => confirmRefundResult(payment.id, 'Refunded')}
                  className="sc-btn sc-btn-sm bg-blue-600 text-white hover:bg-blue-700"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Simulate Provider Refund Confirmed
                </button>
                {payment.refundStatus === 'Refund Pending' && (
                  <button
                    type="button"
                    onClick={() => confirmRefundResult(payment.id, 'Failed')}
                    className="sc-btn sc-btn-danger sc-btn-sm"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Simulate Refund Failed
                  </button>
                )}
                {payment.refundStatus === 'Failed' && me?.role === 'Admin' && (
                  <button
                    type="button"
                    onClick={() => retryRefundRequest(payment.id)}
                    className="sc-btn sc-btn-secondary sc-btn-sm"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Retry Refund
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <div className="no-print mt-4 flex flex-wrap justify-end gap-2.5">
        <button
          type="button"
          onClick={() => openSlip(appointment.id)}
          className="sc-btn sc-btn-secondary"
        >
          View Appointment Slip
        </button>
        <button type="button" onClick={closeModal} className="sc-btn sc-btn-secondary">
          Close
        </button>
        <button type="button" onClick={() => window.print()} className="sc-btn sc-btn-primary">
          <Printer className="h-4 w-4" />
          Print Receipt
        </button>
      </div>
    </Modal>
  );
};
