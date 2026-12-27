import React, { useState } from 'react';
import {
  Ban,
  CheckCircle,
  ClipboardCheck,
  Clock,
  Eye,
  IndianRupee,
  Printer,
  Receipt,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { Appointment, Role } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { formatShortDate, formatSlot24To12, formatToken } from '../utils/storage';
import { formatInr, formatRemainingDeadline, isDeadlineExpired } from '../utils/payments';
import { StatusBadge } from './StatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { Modal } from './Modal';

interface AppointmentTableProps {
  appointments: Appointment[];
  role: Role;
  emptyMessage?: string;
  emptyActionLabel?: string;
  onEmptyAction?: () => void;
  onAdminManage?: (appointment: Appointment) => void;
}

export const AppointmentTable: React.FC<AppointmentTableProps> = ({
  appointments,
  role,
  emptyMessage = 'No appointments match this view yet.',
  emptyActionLabel,
  onEmptyAction,
  onAdminManage,
}) => {
  const {
    getClinic,
    getDoctor,
    getPaymentForAppointment,
    recordWalkInPayment,
    navigate,
    openSlip,
    openReceipt,
    updateAppointmentStatus,
    openConfirm,
    notify,
    me,
  } = useClinic();

  const [collectTarget, setCollectTarget] = useState<Appointment | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethodNote, setCollectMethodNote] = useState('Cash at Clinic Desk');

  if (appointments.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center shadow-[0_1px_4px_rgba(16,43,70,0.03)]">
        <p className="text-sm text-[#516678]">{emptyMessage}</p>
        {emptyActionLabel && onEmptyAction && (
          <button type="button" onClick={onEmptyAction} className="sc-btn sc-btn-primary mt-4">
            {emptyActionLabel}
          </button>
        )}
      </div>
    );
  }

  const openCollectModal = (a: Appointment) => {
    const payment = getPaymentForAppointment(a.id);
    setCollectTarget(a);
    setCollectAmount(String(payment?.amountInr ?? a.feeInr ?? 500));
    setCollectMethodNote('Cash at Clinic Desk');
  };

  const submitCollectFee = (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    const amt = Math.round(Number(collectAmount));
    if (!Number.isFinite(amt) || amt <= 0) {
      notify('Enter a valid amount collected.', 'error');
      return;
    }
    const res = recordWalkInPayment(collectTarget.id, {
      method: 'clinic',
      amountInr: amt,
      collectionMethodNote: collectMethodNote,
      collectedBy: me?.name || role,
    });
    if (!res.ok) {
      notify(res.error, 'error');
      return;
    }
    setCollectTarget(null);
    notify(`Recorded clinic desk payment of ${formatInr(amt)} (not Razorpay).`, 'success');
  };

  const renderActions = (a: Appointment) => {
    const clinic = getClinic(a.clinicId);
    const payment = getPaymentForAppointment(a.id);
    const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
    const expired = a.status === 'Pending' && isDeadlineExpired(a.confirmationDeadlineAt);
    const canAcceptDecline =
      (role === 'Receptionist' && a.status === 'Pending') ||
      (role === 'Doctor' && !clinic?.receptionist && a.status === 'Pending');
    const canComplete = role === 'Doctor' && a.status === 'Accepted';
    const canPatientCancel =
      role === 'Patient' && (a.status === 'Pending' || a.status === 'Accepted');
    const canReceptionCancel = role === 'Receptionist' && a.status === 'Accepted';
    const canCollectClinicFee =
      Boolean(a.walkIn) &&
      paymentStatus === 'Unpaid' &&
      a.status !== 'Cancelled' &&
      (role === 'Receptionist' || (role === 'Doctor' && !clinic?.receptionist));

    return (
      <div className="flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={() => navigate('appointment-detail', { appointmentId: a.id })}
          title="View details"
          className="sc-btn sc-btn-secondary sc-btn-sm"
        >
          <Eye className="h-3.5 w-3.5" />
          Details
        </button>
        <button
          type="button"
          onClick={() => openSlip(a.id)}
          title="Print appointment slip"
          className="sc-btn sc-btn-secondary sc-btn-sm"
        >
          <Printer className="h-3.5 w-3.5" />
          Slip
        </button>
        <button
          type="button"
          onClick={() => openReceipt(a.id)}
          title="View payment receipt"
          className="sc-btn sc-btn-secondary sc-btn-sm"
        >
          <Receipt className="h-3.5 w-3.5" />
          Receipt
        </button>

        {canCollectClinicFee && (
          <button
            type="button"
            onClick={() => openCollectModal(a)}
            className="sc-btn sc-btn-sm bg-teal-600 text-white hover:bg-teal-700"
          >
            <IndianRupee className="h-3.5 w-3.5" />
            Collect Fee
          </button>
        )}

        {canAcceptDecline && (
          <>
            <button
              type="button"
              disabled={expired}
              title={expired ? 'Confirmation deadline has passed' : 'Accept appointment request'}
              onClick={() => {
                const res = updateAppointmentStatus(a.id, 'Accepted', role, `Accepted by ${role}`);
                if (!res.ok) notify(res.error, 'error');
              }}
              className={`sc-btn sc-btn-sm ${
                expired
                  ? 'cursor-not-allowed bg-slate-200 text-slate-500'
                  : 'bg-emerald-600 text-white hover:bg-emerald-700'
              }`}
            >
              <CheckCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              Accept
            </button>
            <button
              type="button"
              onClick={() =>
                openConfirm({
                  title: 'Decline Appointment Request',
                  message:
                    paymentStatus === 'Paid' && payment?.method === 'razorpay'
                      ? `Decline ${a.patientName} on ${formatShortDate(a.date)} at ${formatSlot24To12(a.time)}? The slot will be released and a full refund will be initiated once (Refund Pending).`
                      : `Cancel the pending request for ${a.patientName} on ${formatShortDate(a.date)} at ${formatSlot24To12(a.time)}?`,
                  confirmLabel: 'Decline request',
                  danger: true,
                  onConfirm: () =>
                    updateAppointmentStatus(a.id, 'Cancelled', role, `Declined by ${role}`),
                })
              }
              className="sc-btn sc-btn-danger sc-btn-sm"
            >
              <XCircle className="h-4 w-4 shrink-0" strokeWidth={1.9} />
              Decline
            </button>
          </>
        )}

        {canComplete && (
          <button
            type="button"
            onClick={() =>
              updateAppointmentStatus(a.id, 'Completed', me?.role || 'Doctor', 'Consultation completed')
            }
            className="sc-btn sc-btn-sm bg-sky-600 text-white hover:bg-sky-700"
          >
            <ClipboardCheck className="h-4 w-4 shrink-0" strokeWidth={1.9} />
            Complete
          </button>
        )}

        {(canPatientCancel || canReceptionCancel) && (
          <button
            type="button"
            onClick={() =>
              openConfirm({
                title: 'Cancel Appointment',
                message:
                  paymentStatus === 'Paid' && payment?.method === 'razorpay'
                    ? `Cancel appointment ${a.token > 0 ? `token ${formatToken(a.token)}` : a.id}? A full refund will be initiated once (Refund Pending).`
                    : `Are you sure you want to cancel appointment ${a.token > 0 ? `token ${formatToken(a.token)}` : a.id} on ${formatShortDate(a.date)}?`,
                confirmLabel: 'Cancel appointment',
                danger: true,
                onConfirm: () =>
                  updateAppointmentStatus(a.id, 'Cancelled', role, `Cancelled by ${role}`),
              })
            }
            className="sc-btn sc-btn-danger sc-btn-sm"
          >
            <Ban className="h-3.5 w-3.5" />
            Cancel
          </button>
        )}

        {role === 'Admin' && onAdminManage && (
          <button
            type="button"
            onClick={() => onAdminManage(a)}
            className="sc-btn sc-btn-soft sc-btn-sm"
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            Manage
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3 md:space-y-0">
      {/* Mobile Card List */}
      <div className="space-y-3 md:hidden">
        {appointments.map((a) => {
          const doc = getDoctor(a.doctorId);
          const clinic = getClinic(a.clinicId);
          const payment = getPaymentForAppointment(a.id);
          const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
          return (
            <article key={`mob-${a.id}`} className="sc-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#EEF3F7] pb-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-brand-primary tabular-nums">
                      {formatToken(a.token)}
                    </span>
                    <span className="font-mono text-[11px] text-[#6E8294]">{a.id}</span>
                    {a.walkIn && (
                      <span className="rounded bg-[#E7F7F5] px-1.5 py-0.5 text-[10px] font-semibold theme-teal-text">
                        Walk-in
                      </span>
                    )}
                  </div>
                  <div className="mt-1 text-sm font-bold text-brand-primary">{a.patientName}</div>
                  <div className="text-xs text-[#516678] tabular-nums">
                    {a.age}y · {a.gender} · {a.mobile}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatusBadge status={a.status} />
                  <PaymentStatusBadge status={paymentStatus} />
                </div>
              </div>

              <div className="mt-2.5 space-y-1 text-xs text-[#193247]">
                <div className="font-semibold text-brand-primary">{doc?.name || 'Doctor'}</div>
                <div className="text-[#516678]">
                  {clinic?.name || 'Clinic'} · {a.visitType || 'In-clinic Consultation'}
                </div>
                <div className="font-medium tabular-nums text-[#193247]">
                  {formatShortDate(a.date)} · {formatSlot24To12(a.time)} ·{' '}
                  {formatInr(payment?.amountInr ?? a.feeInr ?? 0)}
                </div>
                {a.status === 'Pending' && paymentStatus === 'Paid' && a.confirmationDeadlineAt && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                    <Clock className="h-3 w-3" />
                    {formatRemainingDeadline(a.confirmationDeadlineAt)}
                  </div>
                )}
                {a.status === 'Cancelled' && a.cancellationReason && (
                  <div className="text-[11px] text-rose-700">{a.cancellationReason}</div>
                )}
              </div>

              <div className="mt-3 border-t border-[#EEF3F7] pt-3 [&>div]:justify-start">
                {renderActions(a)}
              </div>
            </article>
          );
        })}
      </div>

      {/* Desktop / Tablet Table */}
      <div className="sc-card hidden overflow-hidden md:block">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#DCE5EE] bg-brand-bg text-xs font-semibold uppercase tracking-wide text-[#516678]">
                <th className="px-4 py-3">Token</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor &amp; Clinic</th>
                <th className="px-4 py-3">Date &amp; Slot</th>
                <th className="px-4 py-3">Status / Payment</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E9EFF5]">
              {appointments.map((a) => {
                const doc = getDoctor(a.doctorId);
                const clinic = getClinic(a.clinicId);
                const payment = getPaymentForAppointment(a.id);
                const paymentStatus = payment?.status ?? a.paymentStatus ?? 'Unpaid';
                return (
                  <tr key={a.id} className="transition hover:bg-brand-bg/75">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-brand-primary tabular-nums">
                      <div>{formatToken(a.token)}</div>
                      <div className="mt-0.5 font-mono text-[10px] font-medium text-[#6E8294]">{a.id}</div>
                      {a.walkIn && (
                        <div className="mt-0.5 font-sans text-[11px] font-semibold theme-teal-text">
                          Walk-in
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-primary">{a.patientName}</div>
                      <div className="text-xs text-[#516678] tabular-nums">
                        {a.age}y · {a.gender} · {a.mobile}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-brand-primary">{doc?.name || 'Doctor'}</div>
                      <div className="text-xs text-[#516678]">
                        {clinic?.name || 'Clinic'} · {a.visitType || 'In-clinic Consultation'}
                      </div>
                    </td>
                    <td className="px-4 py-3 tabular-nums">
                      <div className="font-medium text-[#193247]">{formatShortDate(a.date)}</div>
                      <div className="text-xs text-[#516678]">
                        {formatSlot24To12(a.time)} · {formatInr(payment?.amountInr ?? a.feeInr ?? 0)}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={a.status} />
                        <PaymentStatusBadge status={paymentStatus} />
                      </div>
                      <div className="mt-1 text-[11px] text-[#6E8294]">
                        via {a.route}
                        {payment?.method === 'clinic' ? ' · Clinic Desk' : ''}
                      </div>
                      {a.status === 'Pending' && paymentStatus === 'Paid' && a.confirmationDeadlineAt && (
                        <div className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800">
                          <Clock className="h-3 w-3" />
                          {formatRemainingDeadline(a.confirmationDeadlineAt)}
                        </div>
                      )}
                      {a.status === 'Cancelled' && a.cancellationReason && (
                        <div
                          className="mt-0.5 max-w-[200px] truncate text-[11px] text-rose-700"
                          title={a.cancellationReason}
                        >
                          {a.cancellationReason}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{renderActions(a)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Collect Clinic Desk Fee Modal */}
      {collectTarget && (
        <Modal
          title="Record Walk-in Fee Collection"
          subtitle={`Clinic Desk Payment (never recorded as Razorpay) · ${collectTarget.patientName}`}
          size="sm"
          onClose={() => setCollectTarget(null)}
        >
          <form onSubmit={submitCollectFee} className="space-y-4">
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-950">
              This records payment collected directly at the clinic counter for walk-in appointment{' '}
              <strong className="font-mono">{collectTarget.id}</strong>.
            </div>
            <div>
              <label className="sc-label">Amount Collected (INR) *</label>
              <input
                type="number"
                required
                min={1}
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Collection Method Note *</label>
              <select
                value={collectMethodNote}
                onChange={(e) => setCollectMethodNote(e.target.value)}
                className="sc-select"
              >
                <option value="Cash at Clinic Desk">Cash at Clinic Desk</option>
                <option value="UPI at Clinic Desk">UPI at Clinic Desk</option>
                <option value="Card POS at Clinic Desk">Card POS at Clinic Desk</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="sc-btn sc-btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="sc-btn sc-btn-primary">
                Confirm Collected
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};
