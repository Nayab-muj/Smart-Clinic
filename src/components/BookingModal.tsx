import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  CreditCard,
  Loader2,
  MessageCircle,
  Printer,
  Receipt,
  RefreshCw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { Appointment, BookingPrefill, PaymentMode } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import {
  buildWhatsAppLink,
  dayOffset,
  formatDateReadable,
  formatSlot24To12,
  formatToken,
  getClinicWhatsAppContact,
  slotList,
  todayKey,
  workingDay,
} from '../utils/storage';
import {
  DEFAULT_ACCEPTANCE_DEADLINE_MINUTES,
  formatInr,
  formatRemainingDeadline,
  loadRazorpayCheckoutScript,
  parseFeeToInr,
  requestBackendCreateOrder,
  requestBackendVerifyPayment,
  SLOT_RETRY_HOLD_MINUTES,
} from '../utils/payments';
import { Modal } from './Modal';
import { DoctorAvatar } from './DoctorAvatar';
import { StatusBadge } from './StatusBadge';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import {
  DemoRazorpayCheckoutModal,
  RazorpayCheckoutResult,
} from './DemoRazorpayCheckoutModal';
import { VISIT_TYPES } from './AppointmentPreviewCard';
import { getDoctorPortrait } from '../data/seedData';

interface BookingModalProps {
  prefill?: BookingPrefill;
}

interface PendingPaymentAttempt {
  state: 'failed' | 'dismissed' | 'processing';
  orderId: string;
  paymentId?: string;
  message: string;
  holdExpiresAt: string;
}

export const BookingModal: React.FC<BookingModalProps> = ({ prefill }) => {
  const {
    db,
    me,
    getClinic,
    getDoctor,
    createAppointment,
    paymentConfig,
    closeModal,
    openSlip,
    openReceipt,
    openEmergencyModal,
    navigate,
    loginAs,
    notify,
  } = useClinic();

  const activeClinics = useMemo(
    () => db.clinics.filter((c) => c.active !== false),
    [db.clinics]
  );

  const activeDoctors = useMemo(
    () => db.doctors.filter((d) => d.active !== false && getClinic(d.clinicId)?.active !== false),
    [db.doctors, getClinic]
  );

  const prefilledDoc =
    prefill?.doctorId && activeDoctors.some((d) => d.id === prefill.doctorId)
      ? getDoctor(prefill.doctorId)
      : undefined;

  const initialClinicId =
    (prefill?.clinicId && activeClinics.some((c) => c.id === prefill.clinicId)
      ? prefill.clinicId
      : prefilledDoc?.clinicId) ||
    activeClinics[0]?.id ||
    '';

  const initialDoctorId =
    (prefilledDoc && prefilledDoc.clinicId === initialClinicId ? prefilledDoc.id : undefined) ||
    activeDoctors.find((d) => d.clinicId === initialClinicId)?.id ||
    '';

  const [step, setStep] = useState<'form' | 'review' | 'done'>('form');
  const [clinicId, setClinicId] = useState(initialClinicId);
  const [doctorId, setDoctorId] = useState(initialDoctorId);
  const [visitType, setVisitType] = useState<string>(prefill?.visitType || VISIT_TYPES[0]);
  const [date, setDate] = useState(
    prefill?.date && prefill.date >= todayKey() ? prefill.date : todayKey()
  );
  const [time, setTime] = useState(prefill?.time || '');
  const [patientName, setPatientName] = useState(me?.role === 'Patient' ? me.name : '');
  const [age, setAge] = useState(me?.role === 'Patient' && me.age ? me.age : '30');
  const [gender, setGender] = useState(
    me?.role === 'Patient' && me.gender ? me.gender : 'Female'
  );
  const [mobile, setMobile] = useState(me?.phone || '');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);
  const [isPaying, setIsPaying] = useState(false);
  const [showDemoCheckout, setShowDemoCheckout] = useState(false);
  const [paymentAttempt, setPaymentAttempt] = useState<PendingPaymentAttempt | null>(null);
  const idempotencyKeyRef = useRef<string>('');

  const selectedClinic = getClinic(clinicId);

  const clinicDoctors = useMemo(
    () => activeDoctors.filter((d) => d.clinicId === clinicId),
    [activeDoctors, clinicId]
  );

  const selectedDoctor = useMemo(() => {
    const found = clinicDoctors.find((d) => d.id === doctorId);
    return found || clinicDoctors[0];
  }, [clinicDoctors, doctorId]);

  const effectiveDoctorId = selectedDoctor?.id || '';
  const feeInr = parseFeeToInr(selectedDoctor?.fee);
  const deadlineMinutes =
    selectedClinic?.paymentSetup?.acceptanceDeadlineMinutes || DEFAULT_ACCEPTANCE_DEADLINE_MINUTES;

  const isClinicTemporarilyClosed = selectedClinic?.status === 'Temporarily Closed';
  const isDatePast = Boolean(date && date < todayKey());
  const isDoctorUnavailableToday =
    Boolean(selectedDoctor) && date === todayKey() && selectedDoctor?.today === false;
  const isDoctorWorkingDay = selectedDoctor ? workingDay(selectedDoctor.days, date) : false;

  const isSlotScheduleOpen =
    Boolean(selectedClinic) &&
    Boolean(selectedDoctor) &&
    !isClinicTemporarilyClosed &&
    !isDatePast &&
    !isDoctorUnavailableToday &&
    isDoctorWorkingDay;

  const allSlots = useMemo(
    () => (selectedDoctor ? slotList(selectedDoctor.hours) : []),
    [selectedDoctor]
  );

  const bookedSlots = useMemo(() => {
    if (!selectedDoctor || !date) return new Set<string>();
    return new Set(
      db.appointments
        .filter(
          (a) =>
            a.doctorId === selectedDoctor.id &&
            a.date === date &&
            a.status !== 'Cancelled'
        )
        .map((a) => a.time)
    );
  }, [db.appointments, selectedDoctor, date]);

  const isSlotPast = (slotHHMM: string) => {
    if (date !== todayKey()) return false;
    const [hStr, mStr] = slotHHMM.split(':');
    const now = new Date();
    return (
      parseInt(hStr, 10) * 60 + parseInt(mStr, 10) <=
      now.getHours() * 60 + now.getMinutes()
    );
  };

  const nextWorkingDate = useMemo(() => {
    if (!selectedDoctor || isClinicTemporarilyClosed) return null;
    for (let offset = 1; offset <= 14; offset += 1) {
      const candidate = dayOffset(offset);
      if (!workingDay(selectedDoctor.days, candidate)) continue;
      const slots = slotList(selectedDoctor.hours);
      const taken = new Set(
        db.appointments
          .filter(
            (a) =>
              a.doctorId === selectedDoctor.id &&
              a.date === candidate &&
              a.status !== 'Cancelled'
          )
          .map((a) => a.time)
      );
      if (slots.some((s) => !taken.has(s))) {
        return candidate;
      }
    }
    return null;
  }, [selectedDoctor, isClinicTemporarilyClosed, db.appointments]);

  const effectiveTime =
    isSlotScheduleOpen &&
    allSlots.includes(time) &&
    !bookedSlots.has(time) &&
    !isSlotPast(time)
      ? time
      : '';

  const handleClinicChange = (newClinicId: string) => {
    setClinicId(newClinicId);
    const nextDoc = activeDoctors.find((d) => d.clinicId === newClinicId);
    setDoctorId(nextDoc?.id || '');
    setTime('');
    setPaymentAttempt(null);
    setError('');
  };

  const finalizePaidAppointment = (
    orderId: string,
    providerPaymentId: string,
    paymentMode: PaymentMode
  ) => {
    if (!effectiveDoctorId || !effectiveTime) {
      setError('The selected slot is no longer available. Please pick another time slot.');
      setPaymentAttempt(null);
      setStep('form');
      return;
    }

    const result = createAppointment({
      patientId: me?.role === 'Patient' ? me.id : undefined,
      patientName,
      age,
      gender,
      mobile,
      doctorId: effectiveDoctorId,
      date,
      time: effectiveTime,
      visitType,
      reason,
      walkIn: false,
      bookingSource: 'online',
      paymentStatus: 'Paid',
      paymentMethod: 'razorpay',
      paymentMode,
      feeInr,
      orderId,
      providerPaymentId,
      idempotencyKey: idempotencyKeyRef.current,
    });

    if (!result.ok) {
      setError(result.error);
      setPaymentAttempt(null);
      setStep('form');
      return;
    }

    setShowDemoCheckout(false);
    setPaymentAttempt(null);
    setConfirmed(result.appointment);
    setStep('done');
    notify(
      `Payment received (${formatInr(feeInr)}) — waiting for clinic confirmation.`,
      'success'
    );
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClinic) {
      setError('Step 1: Please select an active clinic.');
      return;
    }
    if (isClinicTemporarilyClosed) {
      setError(
        `${selectedClinic.name} is temporarily closed and not accepting online bookings right now.`
      );
      return;
    }
    if (!selectedDoctor) {
      setError('Step 2: Please select an available doctor at this clinic.');
      return;
    }
    if (!visitType) {
      setError('Step 3: Please select a visit type.');
      return;
    }
    if (!date || isDatePast) {
      setError('Step 4: Past dates cannot be booked. Please pick today or a future date.');
      return;
    }
    if (isDoctorUnavailableToday) {
      setError(
        `${selectedDoctor.name} is marked unavailable today. Please choose an upcoming working date.`
      );
      return;
    }
    if (!isDoctorWorkingDay) {
      setError(
        `Step 4: ${selectedDoctor.name} does not consult on that weekday (${selectedDoctor.days}).`
      );
      return;
    }
    if (!effectiveTime) {
      setError('Step 5: Please select an open, non-expired time slot.');
      return;
    }
    if (!patientName.trim()) {
      setError('Step 6: Please enter the patient’s full name.');
      return;
    }
    const parsedAge = Number(age);
    if (!age.trim() || Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
      setError('Step 7: Please enter a valid patient age (0–120).');
      return;
    }
    if (!['Female', 'Male', 'Other'].includes(gender)) {
      setError('Step 8: Please select patient gender.');
      return;
    }
    if (!/^\d{8,15}$/.test(mobile.replace(/\D/g, ''))) {
      setError('Step 9: Please enter a valid 8–15 digit contact number.');
      return;
    }
    setError('');
    setPaymentAttempt(null);
    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `idem_apt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }
    setStep('review');
  };

  const handlePayOnline = async () => {
    if (isPaying) return;
    if (!selectedDoctor || !selectedClinic) {
      setError('Please select a valid clinic and doctor.');
      setStep('form');
      return;
    }

    // Re-check live slot availability before creating order / retrying payment
    const slotTaken = db.appointments.some(
      (a) =>
        a.doctorId === selectedDoctor.id &&
        a.date === date &&
        a.time === time &&
        a.status !== 'Cancelled'
    );
    if (slotTaken || isSlotPast(time)) {
      setPaymentAttempt(null);
      setTime('');
      setError('That time slot is no longer available. Please pick another open slot before paying.');
      setStep('form');
      return;
    }

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `idem_apt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    }

    setError('');
    setIsPaying(true);
    try {
      const orderRes = await requestBackendCreateOrder({
        amountInr: feeInr,
        purpose: 'appointment',
        referenceId: `${selectedDoctor.id}_${date}_${time}`,
        idempotencyKey: idempotencyKeyRef.current,
        clinicId: selectedClinic.id,
        clinicLinkedAccountId: selectedClinic.paymentSetup?.linkedAccountId,
      });

      if (orderRes.ok && orderRes.orderId && orderRes.keyId) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (!scriptReady) {
          setError('Unable to load Razorpay Checkout script. Please check your connection and retry.');
          setIsPaying(false);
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
          name: selectedClinic.name,
          description: `Consultation with ${selectedDoctor.name}`,
          order_id: orderRes.orderId,
          prefill: {
            name: patientName.trim(),
            contact: mobile.replace(/\D/g, ''),
          },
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
              finalizePaidAppointment(resp.razorpay_order_id, resp.razorpay_payment_id, 'live');
            } else {
              setPaymentAttempt({
                state: 'failed',
                orderId: resp.razorpay_order_id,
                message: verify.error || 'Payment signature could not be verified.',
                holdExpiresAt: new Date(Date.now() + SLOT_RETRY_HOLD_MINUTES * 60 * 1000).toISOString(),
              });
            }
          },
          modal: {
            ondismiss: () => {
              setIsPaying(false);
              setPaymentAttempt({
                state: 'dismissed',
                orderId: orderRes.orderId!,
                message: 'Payment not completed — checkout was closed before confirming payment.',
                holdExpiresAt: new Date(Date.now() + SLOT_RETRY_HOLD_MINUTES * 60 * 1000).toISOString(),
              });
            },
          },
        });

        rzp.on('payment.failed', (resp) => {
          setIsPaying(false);
          setPaymentAttempt({
            state: 'failed',
            orderId: orderRes.orderId!,
            message: resp?.error?.description || 'Payment not completed — bank or UPI declined.',
            holdExpiresAt: new Date(Date.now() + SLOT_RETRY_HOLD_MINUTES * 60 * 1000).toISOString(),
          });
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
      setError(orderRes.error || 'Could not initiate online payment.');
    } catch {
      setIsPaying(false);
      setError('Payment service temporarily unavailable. Please try again.');
    }
  };

  const handleDemoCheckoutResult = (res: RazorpayCheckoutResult) => {
    setShowDemoCheckout(false);
    if (res.outcome === 'success' && res.paymentId) {
      finalizePaidAppointment(res.orderId, res.paymentId, 'demo');
      return;
    }
    if (res.outcome === 'processing') {
      setPaymentAttempt({
        state: 'processing',
        orderId: res.orderId,
        paymentId: res.paymentId,
        message: 'Payment is still processing with your bank/UPI app. Do not pay twice while confirmation is pending.',
        holdExpiresAt: new Date(Date.now() + SLOT_RETRY_HOLD_MINUTES * 60 * 1000).toISOString(),
      });
      return;
    }
    setPaymentAttempt({
      state: res.outcome === 'dismissed' ? 'dismissed' : 'failed',
      orderId: res.orderId,
      message:
        res.failureReason ||
        'Payment not completed. Your appointment has not been submitted yet.',
      holdExpiresAt: new Date(Date.now() + SLOT_RETRY_HOLD_MINUTES * 60 * 1000).toISOString(),
    });
  };

  const handleViewInPatientDashboard = () => {
    if (!confirmed) {
      closeModal();
      return;
    }
    if (me?.role === 'Patient') {
      closeModal();
      navigate('dashboard', { tab: 'My Appointments' });
      return;
    }
    if (
      confirmed.patientId &&
      db.accounts.some((a) => a.id === confirmed.patientId && a.role === 'Patient')
    ) {
      loginAs(confirmed.patientId, 'My Appointments');
      return;
    }
    closeModal();
    navigate('dashboard', { tab: 'My Appointments' });
  };

  if (showDemoCheckout && selectedClinic && selectedDoctor) {
    return (
      <DemoRazorpayCheckoutModal
        title="Online Consultation Payment"
        recipientLabel={selectedClinic.name}
        subtitle={`Doctor: ${selectedDoctor.name} · ${formatDateReadable(date)} at ${formatSlot24To12(effectiveTime)}`}
        amountInr={feeInr}
        lineItems={[
          { label: 'Doctor Consultation Fee', value: formatInr(feeInr) },
          { label: 'Patient', value: patientName.trim() },
          { label: 'Clinic Recipient', value: selectedClinic.name },
          { label: 'Appointment Type', value: 'Online (Pay Online Only)' },
        ]}
        onResult={handleDemoCheckoutResult}
        onClose={() => setShowDemoCheckout(false)}
      />
    );
  }

  if (step === 'done' && confirmed) {
    const doc = getDoctor(confirmed.doctorId);
    const cl = getClinic(confirmed.clinicId);
    const tokenDisplay = formatToken(confirmed.token);
    const waContact = getClinicWhatsAppContact(cl);
    const waMessage = `Hello ${cl?.name || 'Smart Clinic'}, I have paid online for my appointment request:\nAppointment ID: ${confirmed.id}\nPayment Status: ${confirmed.paymentStatus || 'Paid'}\nFee: ${formatInr(confirmed.feeInr || feeInr)}\nVisit Type: ${confirmed.visitType || visitType}\nPatient: ${confirmed.patientName}\nDoctor: ${doc?.name}\nDate: ${formatDateReadable(confirmed.date)}\nTime: ${formatSlot24To12(confirmed.time)}\nStatus: ${confirmed.status}`;
    const waLink = waContact ? buildWhatsAppLink(waContact, waMessage) : null;

    return (
      <Modal
        title="Payment Received — Waiting for clinic confirmation"
        subtitle={`Reference ID ${confirmed.id} · Appointment: ${confirmed.status} · Payment: ${confirmed.paymentStatus || 'Paid'}`}
        size="md"
        onClose={closeModal}
      >
        <div className="text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="mt-3 font-display text-lg font-bold text-brand-primary">
            Payment Received — Waiting for clinic confirmation
          </h3>
          <p className="mt-1 text-sm text-[#516678]">
            Appointment ID{' '}
            <span className="font-mono font-semibold text-brand-primary">{confirmed.id}</span> ·{' '}
            Routed to <span className="font-semibold text-[#193247]">{confirmed.route}</span>
          </p>
          {paymentConfig.mode === 'demo' && (
            <p className="mt-1.5 text-xs font-semibold text-amber-800">
              Demo Payment Mode — No real money was charged.
            </p>
          )}
        </div>

        {confirmed.confirmationDeadlineAt && (
          <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              <strong>Confirmation deadline:</strong>{' '}
              {formatRemainingDeadline(confirmed.confirmationDeadlineAt)}. If not accepted in time,
              the appointment is cancelled automatically and a full refund is initiated once.
            </span>
          </div>
        )}

        <div className="sc-card-soft mt-4 p-4 text-sm">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <dt className="text-xs text-[#6E8294]">Doctor</dt>
              <dd className="font-semibold text-brand-primary">{doc?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic</dt>
              <dd className="font-semibold text-brand-primary">{cl?.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Date</dt>
              <dd className="font-semibold text-brand-primary">
                {formatDateReadable(confirmed.date)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Time</dt>
              <dd className="font-semibold text-brand-primary tabular-nums">
                {formatSlot24To12(confirmed.time)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Appointment Status</dt>
              <dd className="mt-0.5">
                <StatusBadge status={confirmed.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Payment Status</dt>
              <dd className="mt-0.5">
                <PaymentStatusBadge status={confirmed.paymentStatus || 'Paid'} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Consultation Fee Paid</dt>
              <dd className="font-semibold text-brand-primary tabular-nums">
                {formatInr(confirmed.feeInr || feeInr)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Token</dt>
              <dd className="font-semibold text-brand-primary tabular-nums">
                {confirmed.token > 0 ? tokenDisplay : 'Assigned on confirmation'}
              </dd>
            </div>
          </dl>
        </div>

        <button
          type="button"
          onClick={handleViewInPatientDashboard}
          className="sc-btn sc-btn-primary mt-5 w-full"
        >
          View Appointment
        </button>

        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => openSlip(confirmed.id)}
            className="sc-btn sc-btn-navy w-full"
          >
            <Printer className="h-4 w-4" />
            View Appointment Slip
          </button>
          <button
            type="button"
            onClick={() => openReceipt(confirmed.id)}
            className="sc-btn sc-btn-secondary w-full"
          >
            <Receipt className="h-4 w-4" />
            View Payment Receipt
          </button>
        </div>

        {waLink && (
          <a
            href={waLink}
            target="_blank"
            rel="noopener noreferrer"
            className="sc-btn sc-btn-soft mt-2.5 w-full"
          >
            <MessageCircle className="h-4 w-4" />
            Open WhatsApp Chat
          </a>
        )}
      </Modal>
    );
  }

  return (
    <Modal
      title={step === 'review' ? 'Review & Pay Online' : 'Book an Appointment'}
      subtitle={
        step === 'review'
          ? 'Online appointments are Pay Online only — funds go to the selected clinic/hospital.'
          : 'Select clinic, doctor, date, time, and patient details. Pay once online at review.'
      }
      size="lg"
      onClose={closeModal}
    >
      {/* Progress indicator */}
      <div className="mb-4 grid grid-cols-1 gap-1.5 rounded-xl border border-[#DCE5EE] bg-brand-bg p-2 text-xs sm:grid-cols-3 sm:gap-2">
        <div
          className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold ${
            step === 'form' ? 'bg-white text-brand-primary shadow-xs' : 'text-brand-accent'
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-accent-soft text-[11px] font-bold text-brand-accent">
            1
          </span>
          <span className="truncate">Clinic, Doctor &amp; Slot</span>
        </div>
        <div
          className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold ${
            step === 'form' ? 'bg-white text-brand-primary shadow-xs' : 'text-brand-accent'
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-accent-soft text-[11px] font-bold text-brand-accent">
            2
          </span>
          <span className="truncate">Patient Details</span>
        </div>
        <div
          className={`flex items-center gap-2 rounded-lg px-2.5 py-1.5 font-semibold ${
            step === 'review' ? 'bg-white text-brand-primary shadow-xs' : 'text-[#6E8294]'
          }`}
        >
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-brand-accent-soft text-[11px] font-bold text-brand-accent">
            3
          </span>
          <span className="truncate">Review &amp; Pay Online</span>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/75 px-3.5 py-2 text-xs text-rose-900">
        <span>
          <strong>Routine care only:</strong> Do not submit online appointments for urgent medical
          emergencies.
        </span>
        <button
          type="button"
          onClick={openEmergencyModal}
          className="font-semibold text-rose-800 underline cursor-pointer hover:text-rose-950"
        >
          Emergency Info
        </button>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {step === 'review' && selectedDoctor && selectedClinic ? (
        <div className="space-y-4">
          <div className="sc-card-soft flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex items-center gap-3.5">
              <DoctorAvatar doctor={selectedDoctor} size="lg" />
              <div>
                <h3 className="font-display text-base font-bold text-brand-primary">
                  {selectedDoctor.name}
                </h3>
                <p className="text-sm font-semibold theme-teal-text">{selectedDoctor.specialty}</p>
                <p className="text-xs text-[#516678]">
                  {selectedClinic.name} · {selectedClinic.area}, {selectedClinic.city}
                </p>
                {getDoctorPortrait(selectedDoctor)?.isStock && (
                  <p className="mt-0.5 text-[11px] text-[#6E8294]">
                    Illustrative demo portrait (stock model)
                  </p>
                )}
              </div>
            </div>
            <div className="text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6E8294]">
                Total Payable
              </div>
              <div className="font-display text-2xl font-extrabold text-brand-primary tabular-nums">
                {formatInr(feeInr)}
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-1 gap-3.5 rounded-xl border border-[#DCE5EE] bg-white p-4 text-sm sm:grid-cols-3 sm:gap-4">
            <div>
              <dt className="text-xs text-[#6E8294]">Clinic (Payment Recipient)</dt>
              <dd className="font-semibold text-brand-primary">{selectedClinic.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Doctor</dt>
              <dd className="font-semibold text-brand-primary">{selectedDoctor.name}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Visit Type</dt>
              <dd className="font-semibold text-brand-primary">{visitType}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Date</dt>
              <dd className="font-semibold text-brand-primary">{formatDateReadable(date)}</dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Time Slot</dt>
              <dd className="font-semibold text-brand-primary tabular-nums">
                {formatSlot24To12(effectiveTime)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-[#6E8294]">Patient</dt>
              <dd className="font-semibold text-brand-primary">
                {patientName.trim()} ({age}y, {gender})
              </dd>
            </div>
            <div className="col-span-1 sm:col-span-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E6EEF5] pt-3 text-xs text-[#516678]">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-brand-accent" />
                Single consultation fee · Pay Online only (no Pay at Clinic for online bookings)
              </span>
              <span>
                Confirmation SLA:{' '}
                <strong className="text-brand-primary">{deadlineMinutes} min</strong> · Routed to{' '}
                <strong className="text-brand-primary">
                  {selectedClinic.receptionist ? 'Receptionist' : 'Doctor'}
                </strong>
              </span>
            </div>
          </dl>

          {/* Payment mode notice */}
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
            <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              {paymentConfig.mode === 'live' ? (
                <span>
                  <strong>Razorpay Live Checkout:</strong> Your consultation fee of{' '}
                  {formatInr(feeInr)} is paid once to {selectedClinic.name}.
                </span>
              ) : (
                <span>
                  <strong>Demo Payment Mode:</strong> Live Razorpay keys are not connected in this
                  preview. No real money is transferred when testing checkout.
                </span>
              )}
            </div>
          </div>

          {/* Failed / Dismissed / Processing Payment Notice */}
          {paymentAttempt && (
            <div
              className={`rounded-xl border p-4 text-xs ${
                paymentAttempt.state === 'processing'
                  ? 'border-sky-200 bg-sky-50 text-sky-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {paymentAttempt.state === 'processing' ? (
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                )}
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2 font-bold">
                    <span>
                      {paymentAttempt.state === 'processing'
                        ? 'Payment Processing'
                        : 'Payment not completed'}
                    </span>
                    <PaymentStatusBadge
                      status={paymentAttempt.state === 'processing' ? 'Processing' : 'Failed'}
                    />
                  </div>
                  <p className="leading-relaxed">{paymentAttempt.message}</p>
                  <p className="text-[11px] opacity-85">
                    Slot hold reminder: {formatRemainingDeadline(paymentAttempt.holdExpiresAt)} (re-checked
                    before retry).
                  </p>
                  {paymentAttempt.state === 'processing' && paymentConfig.mode === 'demo' && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() =>
                          finalizePaidAppointment(
                            paymentAttempt.orderId,
                            paymentAttempt.paymentId || `pay_demo_${Date.now().toString(36)}`,
                            'demo'
                          )
                        }
                        className="sc-btn sc-btn-sm bg-emerald-600 text-white hover:bg-emerald-700"
                      >
                        Simulate Bank Confirmed (Paid)
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setPaymentAttempt({
                            ...paymentAttempt,
                            state: 'failed',
                            message: 'Payment not completed — simulated bank timeout decline.',
                          })
                        }
                        className="sc-btn sc-btn-danger sc-btn-sm"
                      >
                        Simulate Bank Failed
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={isPaying}
              onClick={() => setStep('form')}
              className="sc-btn sc-btn-secondary"
            >
              <ArrowLeft className="h-4 w-4" />
              Edit Details
            </button>
            <button
              type="button"
              disabled={isPaying || paymentAttempt?.state === 'processing'}
              onClick={handlePayOnline}
              className="sc-btn sc-btn-primary flex-1"
            >
              {isPaying ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Initiating Payment...
                </>
              ) : paymentAttempt && paymentAttempt.state !== 'processing' ? (
                <>
                  <RefreshCw className="h-4 w-4" />
                  Retry Payment ({formatInr(feeInr)})
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4" />
                  Pay {formatInr(feeInr)} Online
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleReview} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="sc-label">1. Select Clinic *</label>
              <div className="relative">
                <Building2
                  className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <select
                  value={clinicId}
                  onChange={(e) => handleClinicChange(e.target.value)}
                  className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
                >
                  {activeClinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {c.area}, {c.city}
                      {c.status === 'Temporarily Closed' ? ' (Temporarily Closed)' : ''}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label className="sc-label">2. Select Doctor *</label>
              <div className="relative">
                <UserCheck
                  className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <select
                  value={effectiveDoctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    setTime('');
                    setError('');
                  }}
                  disabled={clinicDoctors.length === 0}
                  className="sc-select h-11 appearance-none cursor-pointer truncate pl-11 pr-10"
                >
                  {clinicDoctors.length === 0 ? (
                    <option value="">No active doctors at this clinic</option>
                  ) : (
                    clinicDoctors.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} — {d.specialty} ({d.fee})
                      </option>
                    ))
                  )}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label className="sc-label">3. Select Visit Type *</label>
              <div className="relative">
                <select
                  value={visitType}
                  onChange={(e) => setVisitType(e.target.value)}
                  className="sc-select h-11 appearance-none cursor-pointer pr-10"
                >
                  {VISIT_TYPES.map((vt) => (
                    <option key={vt} value={vt}>
                      {vt}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
              </div>
            </div>

            <div>
              <label className="sc-label">4. Select Date *</label>
              <div className="relative">
                <Calendar
                  className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <input
                  type="date"
                  min={todayKey()}
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTime('');
                    setError('');
                  }}
                  className="sc-input h-11 pl-11 pr-3 tabular-nums"
                />
              </div>
            </div>
          </div>

          {selectedDoctor && selectedClinic && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DCE5EE] bg-brand-bg px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <DoctorAvatar doctor={selectedDoctor} size="sm" />
                <div>
                  <span className="font-semibold text-brand-primary">{selectedDoctor.name}</span>
                  <span className="mx-1.5 text-[#8FA1B0]">·</span>
                  <span className="text-brand-accent font-semibold">{selectedDoctor.specialty}</span>
                  <span className="mx-1.5 text-[#8FA1B0]">·</span>
                  <span className="text-[#516678]">{selectedDoctor.qualification}</span>
                </div>
              </div>
              <div className="text-[#516678] tabular-nums">
                Fee <strong className="text-brand-primary">{formatInr(feeInr)}</strong> · Pay Online only
              </div>
            </div>
          )}

          {selectedDoctor && (
            <div>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <label className="sc-label mb-0">
                  5. Select Available Time ({selectedDoctor.hours}) *
                </label>
                <span
                  className={`text-xs font-semibold ${
                    isSlotScheduleOpen ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {isClinicTemporarilyClosed
                    ? 'Clinic Temporarily Closed'
                    : isDatePast
                      ? 'Past date not permitted'
                      : isDoctorUnavailableToday
                        ? 'Doctor marked unavailable today'
                        : isDoctorWorkingDay
                          ? `Consults ${selectedDoctor.days}`
                          : `Off day (${selectedDoctor.days})`}
                </span>
              </div>

              {isSlotScheduleOpen ? (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {allSlots.map((slot) => {
                    const taken = bookedSlots.has(slot);
                    const past = isSlotPast(slot);
                    const unavailable = taken || past;
                    const selected = effectiveTime === slot && !unavailable;
                    return (
                      <button
                        key={slot}
                        type="button"
                        disabled={unavailable}
                        onClick={() => {
                          setTime(slot);
                          setError('');
                        }}
                        title={
                          taken
                            ? 'Already booked for this doctor and date'
                            : past
                              ? 'Time slot has already passed'
                              : `Select ${formatSlot24To12(slot)}`
                        }
                        className={`inline-flex items-center justify-center gap-1 rounded-lg border px-2 py-2 text-xs font-semibold tabular-nums transition ${
                          unavailable
                            ? 'cursor-not-allowed border-[#DCE5EE] bg-brand-bg text-[#8FA1B0] line-through'
                            : selected
                              ? 'theme-teal-bg border-transparent text-white shadow-[0_2px_6px_rgba(13,155,145,0.28)] cursor-pointer'
                              : 'border-[#DCE5EE] bg-white text-[#193247] cursor-pointer hover:border-brand-accent hover:bg-brand-accent-soft/50'
                        }`}
                      >
                        <Clock className="h-3 w-3 shrink-0" />
                        <span>{formatSlot24To12(slot)}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                  <span className="inline-flex items-center gap-1.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                    {isClinicTemporarilyClosed
                      ? `${selectedClinic?.name} is temporarily closed. Switch to another clinic in Step 1.`
                      : isDoctorUnavailableToday
                        ? `${selectedDoctor.name} is not taking bookings for today (${formatDateReadable(date)}).`
                        : `${selectedDoctor.name} only consults ${selectedDoctor.days}. Pick another date.`}
                  </span>
                  {nextWorkingDate && !isClinicTemporarilyClosed && (
                    <button
                      type="button"
                      onClick={() => {
                        setDate(nextWorkingDate);
                        setTime('');
                        setError('');
                      }}
                      className="rounded-md bg-white px-2.5 py-1 font-semibold text-amber-900 shadow-xs ring-1 ring-amber-300 hover:bg-amber-100"
                    >
                      Jump to {formatDateReadable(nextWorkingDate)}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          <div className="grid gap-3.5 border-t border-[#DCE5EE] pt-4 sm:grid-cols-2">
            <div>
              <label className="sc-label">6. Patient Name *</label>
              <input
                type="text"
                required
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="e.g., Asha Verma"
                className="sc-input"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="sc-label">7. Age *</label>
                <input
                  type="number"
                  required
                  min="0"
                  max="120"
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="30"
                  className="sc-input tabular-nums"
                />
              </div>
              <div>
                <label className="sc-label">8. Gender *</label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="sc-select"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div>
              <label className="sc-label">9. Contact Number *</label>
              <input
                type="tel"
                required
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="e.g., 9876543210"
                className="sc-input tabular-nums"
              />
            </div>
            <div>
              <label className="sc-label">Reason for visit (optional)</label>
              <input
                type="text"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief symptoms or follow-up note"
                className="sc-input"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={closeModal} className="sc-btn sc-btn-secondary">
              Cancel
            </button>
            <button type="submit" className="sc-btn sc-btn-primary">
              Review &amp; Pay Online ({formatInr(feeInr)})
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
};
