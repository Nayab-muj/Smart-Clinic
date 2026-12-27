import React, { useMemo, useState } from 'react';
import { Building2, CreditCard, Loader2, UserPlus } from 'lucide-react';
import { Appointment, Clinic, Doctor, PaymentMode } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { formatSlot24To12, slotList, todayKey } from '../utils/storage';
import {
  formatInr,
  loadRazorpayCheckoutScript,
  parseFeeToInr,
  requestBackendCreateOrder,
  requestBackendVerifyPayment,
} from '../utils/payments';
import { Modal } from './Modal';
import {
  DemoRazorpayCheckoutModal,
  RazorpayCheckoutResult,
} from './DemoRazorpayCheckoutModal';

interface WalkInModalProps {
  clinic: Clinic;
  doctors: Doctor[];
  defaultDoctorId?: string;
  actorName: string;
  onClose: () => void;
  onCreated?: (appointment: Appointment) => void;
}

export const WalkInModal: React.FC<WalkInModalProps> = ({
  clinic,
  doctors,
  defaultDoctorId,
  actorName,
  onClose,
  onCreated,
}) => {
  const { db, createAppointment, paymentConfig, notify } = useClinic();
  const today = todayKey();
  const patientsList = useMemo(
    () => db.accounts.filter((a) => a.role === 'Patient' && a.active),
    [db.accounts]
  );

  const [patientMode, setPatientMode] = useState<'new' | 'existing'>('new');
  const [existingPatientId, setExistingPatientId] = useState(patientsList[0]?.id || '');
  const [wName, setWName] = useState('');
  const [wAge, setWAge] = useState('32');
  const [wGender, setWGender] = useState('Female');
  const [wMobile, setWMobile] = useState('');
  const [wDoctorId, setWDoctorId] = useState(defaultDoctorId || doctors[0]?.id || '');
  const [wDate, setWDate] = useState(today);
  const [wTime, setWTime] = useState('');
  const [wReason, setWReason] = useState('');
  const [paymentChoice, setPaymentChoice] = useState<'clinic' | 'razorpay'>('clinic');
  const [collectedNow, setCollectedNow] = useState(false);
  const [collectionMethodNote, setCollectionMethodNote] = useState('Cash at Clinic Desk');
  const [isPaying, setIsPaying] = useState(false);
  const [showDemoCheckout, setShowDemoCheckout] = useState(false);
  const [pendingDetails, setPendingDetails] = useState<{
    patientId?: string;
    patientName: string;
    mobile: string;
    doctor: Doctor;
    slot: string;
    feeInr: number;
    idemKey: string;
  } | null>(null);
  const [error, setError] = useState('');

  const selectedDoc = doctors.find((d) => d.id === wDoctorId) || doctors[0];
  const feeInr = parseFeeToInr(selectedDoc?.fee);
  const slots = useMemo(() => (selectedDoc ? slotList(selectedDoc.hours) : []), [selectedDoc]);
  const bookedSlots = useMemo(() => {
    if (!selectedDoc) return new Set<string>();
    return new Set(
      db.appointments
        .filter(
          (a) =>
            a.doctorId === selectedDoc.id &&
            a.date === wDate &&
            a.status !== 'Cancelled'
        )
        .map((a) => a.time)
    );
  }, [db.appointments, selectedDoc, wDate]);

  const finishCreate = (
    details: {
      patientId?: string;
      patientName: string;
      mobile: string;
      doctor: Doctor;
      slot: string;
      feeInr: number;
      idemKey: string;
    },
    paymentOpts:
      | { method: 'clinic'; paid: boolean }
      | { method: 'razorpay'; orderId: string; paymentId: string; mode: PaymentMode }
  ) => {
    const res = createAppointment({
      patientId: details.patientId,
      patientName: details.patientName,
      age: wAge,
      gender: wGender,
      mobile: details.mobile,
      doctorId: details.doctor.id,
      date: wDate,
      time: details.slot,
      visitType: 'Walk-in Consultation',
      reason: wReason || 'Walk-in desk registration',
      walkIn: true,
      bookingSource: 'walk_in',
      feeInr: details.feeInr,
      idempotencyKey: details.idemKey,
      ...(paymentOpts.method === 'clinic'
        ? {
            paymentStatus: paymentOpts.paid ? 'Paid' : 'Unpaid',
            paymentMethod: 'clinic',
            paymentMode: paymentConfig.mode,
            collectionMethodNote: paymentOpts.paid ? collectionMethodNote : undefined,
          }
        : {
            paymentStatus: 'Paid',
            paymentMethod: 'razorpay',
            paymentMode: paymentOpts.mode,
            orderId: paymentOpts.orderId,
            providerPaymentId: paymentOpts.paymentId,
          }),
    });

    if (!res.ok) {
      setError(res.error);
      return;
    }

    notify(
      `Walk-in accepted with Token #${res.appointment.token} (${
        paymentOpts.method === 'razorpay'
          ? 'Paid Online'
          : paymentOpts.paid
            ? `Paid at Clinic (${collectionMethodNote})`
            : 'Pay at Clinic — Unpaid'
      }).`,
      'success'
    );
    onCreated?.(res.appointment);
    onClose();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isPaying) return;
    const existing = patientsList.find((p) => p.id === existingPatientId);
    const resolvedName = patientMode === 'existing' ? existing?.name || '' : wName.trim();
    const resolvedMobile =
      patientMode === 'existing' ? existing?.phone || wMobile || '9000000099' : wMobile.trim();
    const chosenSlot = wTime || slots.find((s) => !bookedSlots.has(s)) || '';

    if (!selectedDoc || !resolvedName || !chosenSlot) {
      setError('Select a doctor, an available slot, and enter the patient name.');
      return;
    }

    const details = {
      patientId: patientMode === 'existing' ? existing?.id : undefined,
      patientName: resolvedName,
      mobile: resolvedMobile,
      doctor: selectedDoc,
      slot: chosenSlot,
      feeInr,
      idemKey: `idem_walkin_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    };

    if (paymentChoice === 'clinic') {
      finishCreate(details, { method: 'clinic', paid: collectedNow });
      return;
    }

    // Pay Online (Razorpay)
    setError('');
    setPendingDetails(details);
    setIsPaying(true);
    try {
      const orderRes = await requestBackendCreateOrder({
        amountInr: feeInr,
        purpose: 'walk_in',
        referenceId: `walkin_${selectedDoc.id}_${wDate}_${chosenSlot}`,
        idempotencyKey: details.idemKey,
        clinicId: clinic.id,
        clinicLinkedAccountId: clinic.paymentSetup?.linkedAccountId,
      });

      if (orderRes.ok && orderRes.orderId && orderRes.keyId) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (!scriptReady) {
          setIsPaying(false);
          setError('Unable to load Razorpay Checkout script. Please retry or choose Pay at Clinic.');
          return;
        }
        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => {
              open: () => void;
              on: (event: string, cb: (payload: { error?: { description?: string } }) => void) => void;
            };
          }
        ).Razorpay;
        const rzp = new RazorpayCtor({
          key: orderRes.keyId,
          amount: orderRes.amountPaise,
          currency: orderRes.currency || 'INR',
          name: clinic.name,
          description: `Walk-in with ${selectedDoc.name}`,
          order_id: orderRes.orderId,
          prefill: { name: resolvedName, contact: resolvedMobile.replace(/\D/g, '') },
          theme: { color: '#0D9B91' },
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            const verify = await requestBackendVerifyPayment({
              orderId: resp.razorpay_order_id,
              paymentId: resp.razorpay_payment_id,
              signature: resp.razorpay_signature,
            });
            setIsPaying(false);
            if (verify.ok && verify.verified) {
              finishCreate(details, {
                method: 'razorpay',
                orderId: resp.razorpay_order_id,
                paymentId: resp.razorpay_payment_id,
                mode: 'live',
              });
            } else {
              setError(verify.error || 'Online payment could not be verified.');
            }
          },
          modal: {
            ondismiss: () => {
              setIsPaying(false);
              setError('Payment not completed — checkout dismissed.');
            },
          },
        });
        rzp.on('payment.failed', (resp) => {
          setIsPaying(false);
          setError(resp?.error?.description || 'Online payment failed.');
        });
        rzp.open();
        return;
      }

      if (orderRes.demoRequired) {
        setIsPaying(false);
        setShowDemoCheckout(true);
        return;
      }

      setIsPaying(false);
      setError(orderRes.error || 'Could not start online payment.');
    } catch {
      setIsPaying(false);
      setError('Payment service unavailable.');
    }
  };

  const handleDemoResult = (res: RazorpayCheckoutResult) => {
    setShowDemoCheckout(false);
    if (res.outcome === 'success' && res.paymentId && pendingDetails) {
      finishCreate(pendingDetails, {
        method: 'razorpay',
        orderId: res.orderId,
        paymentId: res.paymentId,
        mode: 'demo',
      });
      return;
    }
    if (res.outcome === 'processing') {
      setError('Payment is processing — wait for confirmation or switch to Pay at Clinic.');
      return;
    }
    setError(res.failureReason || 'Payment not completed — you may retry or choose Pay at Clinic.');
  };

  if (showDemoCheckout && pendingDetails) {
    return (
      <DemoRazorpayCheckoutModal
        title="Walk-in Online Payment"
        recipientLabel={clinic.name}
        subtitle={`Walk-in with ${pendingDetails.doctor.name} · ${actorName}`}
        amountInr={pendingDetails.feeInr}
        lineItems={[
          { label: 'Patient', value: pendingDetails.patientName },
          { label: 'Consultation Fee', value: formatInr(pendingDetails.feeInr) },
          { label: 'Booking Type', value: 'Walk-in (Pay Online)' },
        ]}
        onResult={handleDemoResult}
        onClose={() => setShowDemoCheckout(false)}
      />
    );
  }

  return (
    <Modal
      title="Register Walk-in Patient"
      subtitle="Walk-in appointments support Pay Online or Pay at Clinic and are accepted immediately."
      size="md"
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
            {error}
          </div>
        )}

        <div className="flex gap-2">
          {(['new', 'existing'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setPatientMode(m)}
              className={`sc-btn sc-btn-sm ${
                patientMode === m ? 'sc-btn-navy' : 'sc-btn-secondary'
              }`}
            >
              {m === 'new' ? 'New walk-in patient' : 'Existing profile'}
            </button>
          ))}
        </div>

        {patientMode === 'existing' ? (
          <div>
            <label className="sc-label">Select patient</label>
            <select
              value={existingPatientId}
              onChange={(e) => setExistingPatientId(e.target.value)}
              className="sc-select"
            >
              {patientsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.phone || 'demo'})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="sc-label">Patient name *</label>
              <input
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Full name"
                className="sc-input"
              />
            </div>
            <div>
              <label className="sc-label">Mobile number *</label>
              <input
                type="tel"
                required
                value={wMobile}
                onChange={(e) => setWMobile(e.target.value)}
                placeholder="9876543210"
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Age</label>
              <input
                type="number"
                min="0"
                max="120"
                value={wAge}
                onChange={(e) => setWAge(e.target.value)}
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Gender</label>
              <select
                value={wGender}
                onChange={(e) => setWGender(e.target.value)}
                className="sc-select"
              >
                <option value="Female">Female</option>
                <option value="Male">Male</option>
                <option value="Other">Other</option>
              </select>
            </div>
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label className="sc-label">Doctor</label>
            <select
              value={selectedDoc?.id || ''}
              onChange={(e) => {
                setWDoctorId(e.target.value);
                setWTime('');
              }}
              className="sc-select"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name} ({d.fee})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="sc-label">Date</label>
            <input
              type="date"
              min={today}
              value={wDate}
              onChange={(e) => {
                setWDate(e.target.value);
                setWTime('');
              }}
              className="sc-input tabular-nums"
            />
          </div>
          <div>
            <label className="sc-label">Slot</label>
            <select
              value={wTime}
              onChange={(e) => setWTime(e.target.value)}
              className="sc-select tabular-nums"
            >
              <option value="">Next open slot</option>
              {slots.map((s) => (
                <option key={s} value={s} disabled={bookedSlots.has(s)}>
                  {formatSlot24To12(s)} {bookedSlots.has(s) ? '(Booked)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Walk-in payment choice: ONLY walk-ins offer Pay Online + Pay at Clinic */}
        <div className="space-y-2.5 rounded-xl border border-[#DCE5EE] bg-brand-bg p-3.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-brand-primary">Walk-in Payment Method *</span>
            <span className="font-mono font-bold text-brand-primary">{formatInr(feeInr)}</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setPaymentChoice('clinic')}
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-left text-xs transition cursor-pointer ${
                paymentChoice === 'clinic'
                  ? 'border-brand-accent bg-white shadow-xs ring-1 ring-brand-accent/30'
                  : 'border-[#DCE5EE] bg-white/60 hover:bg-white'
              }`}
            >
              <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" />
              <div>
                <div className="font-bold text-brand-primary">Pay at Clinic</div>
                <div className="text-[11px] text-[#516678]">Collect at desk (never Razorpay)</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setPaymentChoice('razorpay')}
              className={`flex items-start gap-2.5 rounded-lg border p-3 text-left text-xs transition cursor-pointer ${
                paymentChoice === 'razorpay'
                  ? 'border-brand-accent bg-white shadow-xs ring-1 ring-brand-accent/30'
                  : 'border-[#DCE5EE] bg-white/60 hover:bg-white'
              }`}
            >
              <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
              <div>
                <div className="font-bold text-brand-primary">Pay Online</div>
                <div className="text-[11px] text-[#516678]">
                  Razorpay ({paymentConfig.mode === 'demo' ? 'Demo Mode' : 'Live'})
                </div>
              </div>
            </button>
          </div>

          {paymentChoice === 'clinic' && (
            <div className="space-y-2 border-t border-[#DCE5EE] pt-2.5 text-xs">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-[#193247]">
                <input
                  type="checkbox"
                  checked={collectedNow}
                  onChange={(e) => setCollectedNow(e.target.checked)}
                  className="accent-brand-accent"
                />
                <span>Fee already collected at clinic desk right now</span>
              </label>
              {collectedNow && (
                <select
                  value={collectionMethodNote}
                  onChange={(e) => setCollectionMethodNote(e.target.value)}
                  className="sc-select text-xs"
                >
                  <option value="Cash at Clinic Desk">Cash at Clinic Desk</option>
                  <option value="UPI at Clinic Desk">UPI at Clinic Desk</option>
                  <option value="Card POS at Clinic Desk">Card POS at Clinic Desk</option>
                </select>
              )}
              {!collectedNow && (
                <p className="text-[11px] text-[#516678]">
                  Walk-in will be accepted with payment status <strong>Unpaid</strong>. Use Collect
                  Fee in the appointments table once collected.
                </p>
              )}
            </div>
          )}
        </div>

        <div>
          <label className="sc-label">Reason (optional)</label>
          <input
            type="text"
            value={wReason}
            onChange={(e) => setWReason(e.target.value)}
            placeholder="Brief consultation note"
            className="sc-input"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="sc-btn sc-btn-secondary">
            Cancel
          </button>
          <button type="submit" disabled={isPaying} className="sc-btn sc-btn-primary">
            {isPaying ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <UserPlus className="h-4 w-4" />
            )}
            {paymentChoice === 'razorpay'
              ? `Pay ${formatInr(feeInr)} & Accept Walk-in`
              : collectedNow
                ? 'Accept Walk-in (Paid at Clinic)'
                : 'Accept Walk-in (Unpaid)'}
          </button>
        </div>
      </form>
    </Modal>
  );
};
