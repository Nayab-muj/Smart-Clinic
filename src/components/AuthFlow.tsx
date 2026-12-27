import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  Info,
  Loader2,
  PlusCircle,
  ShieldAlert,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { BENGALURU_AREAS, SPECIALTIES } from '../data/seedData';
import { ClinicType, EntryGroup, PaymentMode } from '../types/clinic';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  formatInr,
  getEligiblePlansForClinic,
  loadRazorpayCheckoutScript,
  requestBackendCreateOrder,
  requestBackendVerifyPayment,
} from '../utils/payments';
import {
  DemoRazorpayCheckoutModal,
  RazorpayCheckoutResult,
} from './DemoRazorpayCheckoutModal';
import { WorkspaceCards } from './WorkspaceCards';
import { HospitalIcon, MedicalClipboardIcon, StethoscopeIcon } from './MedicalIcons';

interface AuthFlowProps {
  mode: 'signin' | 'signup';
  initialGroup?: EntryGroup | null;
  initialClinicType?: ClinicType | null;
}

export const AuthFlow: React.FC<AuthFlowProps> = ({
  mode,
  initialGroup = null,
  initialClinicType = null,
}) => {
  const {
    db,
    loginAs,
    openAuth,
    createPatientAccount,
    createAdminAccount,
    registerClinicWithAccounts,
    paymentConfig,
    authUser,
    isGoogleSigningIn,
    cloudSyncing,
    signInWithGoogle,
  } = useClinic();

  const [group, setGroup] = useState<EntryGroup | null>(initialGroup);
  const [clinicType, setClinicType] = useState<ClinicType | null>(initialClinicType);
  const [patientMode, setPatientMode] = useState<'demo' | 'register'>(
    mode === 'signup' ? 'register' : 'demo'
  );

  // Patient lookup / registration
  const [patientLookup, setPatientLookup] = useState('');
  const [patientName, setPatientName] = useState('');
  const [patientAge, setPatientAge] = useState('');
  const [patientGender, setPatientGender] = useState('Female');
  const [patientEmail, setPatientEmail] = useState('');
  const [patientPhone, setPatientPhone] = useState('');

  // Admin signup
  const [adminName, setAdminName] = useState('');
  const [adminEmail, setAdminEmail] = useState('');

  // Clinic registration
  const [clinicName, setClinicName] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [area, setArea] = useState('Indiranagar');
  const [address, setAddress] = useState('');
  const [specialty, setSpecialty] = useState('Family Medicine');
  const [selectedSpecialties, setSelectedSpecialties] = useState<string[]>([
    'Cardiology',
    'General Medicine',
  ]);
  const [timings, setTimings] = useState('Mon–Sat, 8:00 AM–8:00 PM');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [desc, setDesc] = useState('');
  const [hasReceptionist, setHasReceptionist] = useState(false);
  const [receptionistName, setReceptionistName] = useState('');
  const [headName, setHeadName] = useState('');
  const [addFirstDoctor, setAddFirstDoctor] = useState(false);
  const [doctorName, setDoctorName] = useState('');
  const [doctorSpecialty, setDoctorSpecialty] = useState('General Medicine');
  const [doctorQualification, setDoctorQualification] = useState('MBBS, MD');
  const [doctorFee, setDoctorFee] = useState('₹500');
  const [doctorDays, setDoctorDays] = useState('Mon–Sat');
  const [doctorHours, setDoctorHours] = useState('9:00 AM–1:00 PM');

  const [clinicStep, setClinicStep] = useState<'details' | 'plan'>('details');
  const [selectedPlanId, setSelectedPlanId] = useState<string>('');
  const [autoRenewConsent, setAutoRenewConsent] = useState(false);
  const [showSubDemoCheckout, setShowSubDemoCheckout] = useState(false);
  const [isPayingSub, setIsPayingSub] = useState(false);
  const [error, setError] = useState('');

  const toggleSpecialty = (sp: string) => {
    setSelectedSpecialties((prev) =>
      prev.includes(sp) ? prev.filter((item) => item !== sp) : [...prev, sp]
    );
  };

  // Reset local step state cleanly when switching between Sign In / Sign Up or receiving new preselection
  useEffect(() => {
    setGroup(initialGroup);
    setClinicType(initialClinicType);
    setClinicStep('details');
    setPatientMode(mode === 'signup' ? 'register' : 'demo');
    setError('');
  }, [mode, initialGroup, initialClinicType]);

  const patientAccounts = db.accounts.filter((a) => a.role === 'Patient' && a.active);
  const adminAccounts = db.accounts.filter((a) => a.role === 'Admin' && a.active);

  const filteredPatients = patientLookup.trim()
    ? patientAccounts.filter((a) => {
        const q = patientLookup.trim().toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          (a.email?.toLowerCase().includes(q) ?? false) ||
          (a.phone?.toLowerCase().includes(q) ?? false)
        );
      })
    : patientAccounts;

  const handleSelectGroup = (next: EntryGroup) => {
    setGroup(next);
    setError('');
    if (next !== 'clinic') {
      setClinicType(null);
    }
    if (next === 'patient') {
      setPatientMode(mode === 'signup' ? 'register' : 'demo');
    }
  };

  const handlePatientSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientName.trim()) {
      setError('Please enter your full name to create a patient profile.');
      return;
    }
    const ageNum = Number(patientAge);
    if (!patientAge.trim() || Number.isNaN(ageNum) || ageNum < 0 || ageNum > 120) {
      setError('Please enter a valid age between 0 and 120.');
      return;
    }
    if (!patientGender) {
      setError('Please select your gender.');
      return;
    }
    if (!/^\d{8,15}$/.test(patientPhone.replace(/\D/g, ''))) {
      setError('Please enter a valid contact number (8–15 digits).');
      return;
    }
    if (!patientEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(patientEmail.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setError('');
    createPatientAccount({
      name: patientName,
      age: String(Math.round(ageNum)),
      gender: patientGender,
      email: patientEmail,
      phone: patientPhone,
    });
  };

  const handleAdminSignup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminName.trim()) {
      setError('Please enter an administrator name.');
      return;
    }
    setError('');
    createAdminAccount({
      name: adminName,
      email: adminEmail,
    });
  };

  const handleClinicRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clinicType) {
      setError('Please select Large Hospital or Small Clinic first.');
      return;
    }

    const isLarge = clinicType === 'Large Hospital';

    if (!clinicName.trim()) {
      setError('Please enter the clinic name.');
      return;
    }

    if (isLarge) {
      if (!city.trim() || !area.trim() || !address.trim()) {
        setError('Please provide city, locality, and full address.');
        return;
      }
      if (!phone.trim() || !email.trim()) {
        setError('Please provide both contact number and email address.');
        return;
      }
      if (!timings.trim()) {
        setError('Please specify opening hours.');
        return;
      }
      if (selectedSpecialties.length === 0) {
        setError('Please select at least one medical specialty.');
        return;
      }
      if (!headName.trim()) {
        setError('Please enter the Clinic Head name.');
        return;
      }
      if (!receptionistName.trim()) {
        setError('A Large Clinic must always have a receptionist. Please enter the Receptionist name.');
        return;
      }
    } else {
      if (!address.trim() || !city.trim() || !area.trim()) {
        setError('Please provide address, city, and locality for your Small Clinic.');
        return;
      }
      if (!phone.trim()) {
        setError('Please provide a contact number.');
        return;
      }
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError('Please provide a valid email address.');
        return;
      }
      if (!timings.trim()) {
        setError('Please enter opening hours.');
        return;
      }
      if (!doctorName.trim()) {
        setError('A Small Clinic requires exactly one doctor. Please enter the doctor name.');
        return;
      }
      if (!doctorSpecialty.trim()) {
        setError('Please select the doctor specialty.');
        return;
      }
      if (hasReceptionist && !receptionistName.trim()) {
        setError('Please enter the receptionist name, or select "No" if you do not have a receptionist.');
        return;
      }
    }

    const eligible = getEligiblePlansForClinic(
      db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS,
      clinicType,
      isLarge ? true : hasReceptionist
    );
    if (eligible.length > 0 && !eligible.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(eligible[0].id);
    }
    setAutoRenewConsent(false);
    setError('');
    setClinicStep('plan');
  };

  const eligibleSubscriptionPlans = clinicType
    ? getEligiblePlansForClinic(
        db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS,
        clinicType,
        clinicType === 'Large Hospital' ? true : hasReceptionist
      )
    : [];
  const chosenSubscriptionPlan =
    eligibleSubscriptionPlans.find((p) => p.id === selectedPlanId) ||
    eligibleSubscriptionPlans[0];

  const completeClinicRegistrationWithPayment = (
    orderId: string,
    paymentId: string,
    payMode: PaymentMode
  ) => {
    if (!clinicType || !chosenSubscriptionPlan) return;
    const isLarge = clinicType === 'Large Hospital';
    registerClinicWithAccounts({
      clinicName,
      type: clinicType,
      city: city.trim() || 'Bengaluru',
      area: area.trim() || 'Indiranagar',
      address: address.trim() || `${area.trim()}, ${city.trim()}`,
      specialty: isLarge
        ? selectedSpecialties.length > 1
          ? 'Multispeciality'
          : selectedSpecialties[0]
        : doctorSpecialty,
      specialties: isLarge ? selectedSpecialties : [doctorSpecialty],
      timings: timings.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      desc,
      hasReceptionist: isLarge ? true : hasReceptionist,
      receptionistName: isLarge || hasReceptionist ? receptionistName.trim() : undefined,
      headName: isLarge ? headName.trim() : undefined,
      doctorName: !isLarge || addFirstDoctor ? doctorName.trim() : undefined,
      doctorSpecialty: !isLarge || addFirstDoctor ? doctorSpecialty : undefined,
      doctorFee: !isLarge || addFirstDoctor ? doctorFee : undefined,
      doctorDays: !isLarge || addFirstDoctor ? doctorDays : undefined,
      doctorHours: !isLarge || addFirstDoctor ? doctorHours : undefined,
      doctorQualification: !isLarge || addFirstDoctor ? doctorQualification : undefined,
      selectedPlanId: chosenSubscriptionPlan.id,
      subscriptionPayment: {
        orderId,
        paymentId,
        amountInr: chosenSubscriptionPlan.priceInr,
        mode: payMode,
        autoRenew: autoRenewConsent,
        consentAccepted: autoRenewConsent,
      },
    });
  };

  const handlePaySubscriptionAndRegister = async () => {
    if (!chosenSubscriptionPlan || isPayingSub) return;
    setError('');
    setIsPayingSub(true);
    try {
      const orderRes = await requestBackendCreateOrder({
        amountInr: chosenSubscriptionPlan.priceInr,
        purpose: 'subscription',
        referenceId: `signup_${clinicName.trim().slice(0, 12)}_${chosenSubscriptionPlan.id}`,
        idempotencyKey: `idem_sub_signup_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      });

      if (orderRes.ok && orderRes.orderId && orderRes.keyId) {
        const scriptReady = await loadRazorpayCheckoutScript();
        if (!scriptReady) {
          setIsPayingSub(false);
          setError('Unable to load Razorpay Checkout script. Please try again.');
          return;
        }
        const RazorpayCtor = (
          window as unknown as {
            Razorpay: new (opts: Record<string, unknown>) => { open: () => void };
          }
        ).Razorpay;
        const rzp = new RazorpayCtor({
          key: orderRes.keyId,
          amount: orderRes.amountPaise,
          currency: 'INR',
          name: 'Smart Clinic Platform',
          description: `${chosenSubscriptionPlan.name} Subscription`,
          order_id: orderRes.orderId,
          theme: { color: '#102B46' },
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
            setIsPayingSub(false);
            if (verify.ok && verify.verified) {
              completeClinicRegistrationWithPayment(
                resp.razorpay_order_id,
                resp.razorpay_payment_id,
                'live'
              );
            } else {
              setError(verify.error || 'Subscription payment verification failed.');
            }
          },
        });
        rzp.open();
        return;
      }

      if (orderRes.demoRequired) {
        setIsPayingSub(false);
        setShowSubDemoCheckout(true);
        return;
      }

      setIsPayingSub(false);
      setError(orderRes.error || 'Unable to start subscription payment.');
    } catch {
      setIsPayingSub(false);
      setError('Payment service unavailable.');
    }
  };

  const handleSubDemoResult = (res: RazorpayCheckoutResult) => {
    setShowSubDemoCheckout(false);
    if (res.outcome === 'success' && res.paymentId) {
      completeClinicRegistrationWithPayment(res.orderId, res.paymentId, 'demo');
    } else if (res.outcome === 'processing') {
      setError('Subscription payment is still processing. Workspace will not activate until payment succeeds.');
    } else if (res.outcome === 'failed') {
      setError(res.failureReason || 'Payment not completed — please retry.');
    }
  };

  const categoryCards: Array<{
    id: EntryGroup;
    title: string;
    subtitle: string;
    cta: string;
    icon: React.FC<{ className?: string }>;
    accent: 'navy' | 'teal' | 'slate';
  }> = [
    {
      id: 'clinic',
      title: 'Hospital / Clinic',
      subtitle: 'Choose Large Hospital or Small Clinic for staff sign-in or facility onboarding.',
      cta: 'Select clinic type',
      icon: HospitalIcon,
      accent: 'navy',
    },
    {
      id: 'patient',
      title: 'Patient',
      subtitle: 'Register a local patient profile or open a clearly labeled demo patient account.',
      cta: mode === 'signup' ? 'Register as patient' : 'Open patient access',
      icon: UserRound,
      accent: 'teal',
    },
    {
      id: 'admin',
      title: 'Website Admin',
      subtitle: 'Access the clearly labeled local demo administrator console for platform controls.',
      cta: 'Open demo admin access',
      icon: ShieldCheck,
      accent: 'slate',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Live Cloud Account (Google Sign-In) */}
      <div className="flex flex-col gap-4 rounded-2xl border border-[#CFE0EB] bg-white p-5 shadow-[0_8px_24px_rgba(16,43,70,0.06)] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-accent">
            <ShieldCheck className="h-5 w-5" strokeWidth={1.9} />
          </span>
          <div>
            <h2 className="font-display text-base font-bold text-brand-primary">
              {authUser
                ? 'Connected to Smart Clinic Cloud'
                : 'Sign in with Google for live cloud sync'}
            </h2>
            <p className="mt-0.5 text-xs leading-relaxed text-[#516678]">
              {authUser
                ? `Signed in as ${authUser.displayName || authUser.email}. Your clinics, doctors, and bookings sync securely across devices.`
                : 'Save clinics, doctors, staff roles, appointments, and notifications permanently across devices using Firebase Auth & Cloud Firestore.'}
            </p>
          </div>
        </div>
        <div className="shrink-0">
          {authUser ? (
            <span className="inline-flex items-center gap-2 rounded-xl border border-brand-accent/30 bg-brand-accent-soft px-3.5 py-2 text-xs font-semibold text-brand-primary">
              <CheckCircle2 className="h-4 w-4 text-brand-accent" strokeWidth={1.9} />
              {cloudSyncing ? 'Syncing...' : 'Cloud Active'}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              disabled={isGoogleSigningIn}
              className="sc-btn sc-btn-navy inline-flex w-full items-center justify-center gap-2 sm:w-auto"
            >
              {isGoogleSigningIn ? (
                <Loader2 className="h-4 w-4 animate-spin" strokeWidth={1.9} />
              ) : (
                <UserRound className="h-4 w-4" strokeWidth={1.9} />
              )}
              {isGoogleSigningIn ? 'Signing in...' : 'Continue with Google'}
            </button>
          )}
        </div>
      </div>

      {/* Exactly three main selectable entry category cards */}
      <div>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-brand-primary">
            {mode === 'signin' ? '1. Choose how you want to sign in' : '1. Choose your account category'}
          </h2>
          {group && (
            <button
              type="button"
              onClick={() => {
                setGroup(null);
                setClinicType(null);
                setError('');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#516678] cursor-pointer transition hover:text-brand-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Change category
            </button>
          )}
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {categoryCards.map(({ id, title, subtitle, cta, icon: Icon, accent }) => {
            const selected = group === id;
            const iconBg =
              accent === 'teal'
                ? selected
                  ? 'bg-brand-accent text-white'
                  : 'bg-brand-accent-soft text-brand-accent'
                : accent === 'navy'
                ? selected
                  ? 'bg-brand-primary text-white'
                  : 'bg-[#EAF0F6] text-brand-primary'
                : selected
                ? 'bg-brand-secondary text-white'
                : 'bg-brand-accent-soft text-brand-secondary';

            return (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectGroup(id)}
                aria-pressed={selected}
                className={`group flex h-full flex-col rounded-2xl border p-5 text-left cursor-pointer transition ${
                  selected
                    ? 'border-brand-accent bg-brand-accent-soft/35 shadow-[0_10px_26px_rgba(13,155,145,0.14)] ring-2 ring-brand-accent/25'
                    : 'border-[#DCE5EE] bg-white shadow-[0_2px_10px_rgba(16,43,70,0.04)] hover:border-brand-accent/70 hover:shadow-[0_10px_24px_rgba(16,43,70,0.08)]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <span
                    className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl transition ${iconBg}`}
                  >
                    <Icon className="h-6 w-6" />
                  </span>
                  {selected && (
                    <span className="inline-flex items-center gap-1 rounded-lg bg-brand-accent px-2.5 py-1 text-[11px] font-bold text-white">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Selected
                    </span>
                  )}
                </div>

                <h3 className="mt-4 font-display text-lg font-bold text-brand-primary">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-[#516678]">{subtitle}</p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-bold theme-teal-text">
                  {selected ? 'Active category' : cta}
                  <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Account mode notice */}
      <div className="flex items-start gap-3 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-xs leading-relaxed text-[#516678]">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" strokeWidth={1.9} />
        <p>
          {authUser ? (
            <>
              <strong className="font-semibold text-brand-primary">Cloud Sync Active:</strong>{' '}
              Signed-in Google accounts save new clinics, doctors, profile updates, bookings, and
              status changes to Cloud Firestore.
            </>
          ) : (
            <>
              <strong className="font-semibold text-brand-primary">Demo Preview & Live Accounts:</strong>{' '}
              Use <strong className="font-semibold text-brand-primary">Continue with Google</strong>{' '}
              above to save real data across devices. The workspace cards below remain available for
              local browser preview.
            </>
          )}
        </p>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"
        >
          {error}
        </div>
      )}

      {/* Prompt when no category selected yet */}
      {!group && (
        <div className="rounded-2xl border border-dashed border-[#C6D4E1] bg-white px-6 py-10 text-center">
          <p className="font-display text-base font-bold text-brand-primary">
            Select one of the three entry cards above to continue
          </p>
          <p className="mt-1 text-sm text-[#516678]">
            Choose Hospital / Clinic, Patient, or Website Admin to open the corresponding{' '}
            {mode === 'signin' ? 'demo workspace sign-in' : 'local registration'} flow.
          </p>
        </div>
      )}

      {/* 1. HOSPITAL / CLINIC FLOW */}
      {group === 'clinic' && (
        <div className="sc-card p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-brand-primary">
                {clinicType ? `2. ${clinicType} — ${mode === 'signin' ? 'Demo Workspace Access' : 'Register Facility'}` : '2. Select clinic type'}
              </h3>
              <p className="mt-0.5 text-sm text-[#516678]">
                {clinicType
                  ? mode === 'signin'
                    ? 'Open a clearly labeled local demo workspace for this facility type.'
                    : 'Register a new fictional facility and generate its role workspaces locally.'
                  : 'Choose whether you are accessing or registering a Large Hospital or a Small Clinic.'}
              </p>
            </div>
            {clinicType && (
              <button
                type="button"
                onClick={() => {
                  setClinicType(null);
                  setError('');
                }}
                className="sc-btn sc-btn-secondary sc-btn-sm"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Change clinic type
              </button>
            )}
          </div>

          {/* Clinic type selection cards */}
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {(
              [
                {
                  type: 'Large Hospital' as ClinicType,
                  title: 'Large Hospital',
                  desc: 'Includes Clinic Head overview, compulsory Receptionist front desk, and multi-doctor schedules.',
                  badge: 'Head + Receptionist + Doctors',
                  icon: HospitalIcon,
                },
                {
                  type: 'Small Clinic' as ClinicType,
                  title: 'Small Clinic',
                  desc: 'Built for a single neighbourhood doctor with an optional Receptionist desk toggle.',
                  badge: 'Direct Doctor or Optional Desk',
                  icon: StethoscopeIcon,
                },
              ] as const
            ).map(({ type, title, desc: typeDesc, badge, icon: Icon }) => {
              const active = clinicType === type;
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => {
                    setClinicType(type);
                    setHasReceptionist(type === 'Large Hospital');
                    setError('');
                  }}
                  aria-pressed={active}
                  className={`flex flex-col rounded-xl border p-5 text-left cursor-pointer transition ${
                    active
                      ? 'border-brand-accent bg-brand-accent-soft/45 ring-2 ring-brand-accent/20'
                      : 'border-[#DCE5EE] bg-brand-bg hover:border-brand-accent hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <span
                      className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                        active ? 'bg-brand-accent text-white' : 'bg-white text-brand-primary shadow-xs'
                      }`}
                    >
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-md bg-white px-2 py-1 text-[11px] font-semibold text-[#516678] border border-[#DCE5EE]">
                      {badge}
                    </span>
                  </div>
                  <div className="mt-3 font-display text-base font-bold text-brand-primary">
                    {title}
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#516678]">{typeDesc}</p>
                </button>
              );
            })}
          </div>

          {/* After clinic type is selected */}
          {clinicType && (
            <div className="mt-6 border-t border-[#DCE5EE] pt-6">
              {mode === 'signin' ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h4 className="text-sm font-bold text-brand-primary">
                        Available {clinicType} Demo Workspaces
                      </h4>
                      <p className="text-xs text-[#6E8294]">
                        Click any role card to enter its dashboard immediately.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openAuth('clinic', clinicType, 'signup')}
                      className="sc-btn sc-btn-soft sc-btn-sm"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      Register a new {clinicType.toLowerCase()}
                    </button>
                  </div>
                  <WorkspaceCards categoryFilter={clinicType} />
                </div>
              ) : clinicStep === 'details' ? (
                <form onSubmit={handleClinicRegister} className="space-y-5">
                  {clinicType === 'Large Hospital' ? (
                    <>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="auth-clinic-name" className="sc-label">
                            Clinic name *
                          </label>
                          <input
                            id="auth-clinic-name"
                            type="text"
                            required
                            value={clinicName}
                            onChange={(e) => setClinicName(e.target.value)}
                            placeholder="e.g., Horizon Multispeciality Hospital"
                            className="sc-input"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-clinic-type-ro" className="sc-label">
                            Clinic type *
                          </label>
                          <input
                            id="auth-clinic-type-ro"
                            type="text"
                            readOnly
                            value="Large Clinic (Large Hospital)"
                            className="sc-input bg-brand-bg font-semibold text-brand-primary"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-clinic-city" className="sc-label">
                            City *
                          </label>
                          <input
                            id="auth-clinic-city"
                            type="text"
                            required
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="e.g., Bengaluru"
                            className="sc-input"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-clinic-area" className="sc-label">
                            Locality *
                          </label>
                          <input
                            id="auth-clinic-area"
                            list="smart-clinic-localities"
                            type="text"
                            required
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            placeholder="e.g., Indiranagar"
                            className="sc-input"
                          />
                          <datalist id="smart-clinic-localities">
                            {BENGALURU_AREAS.map((a) => (
                              <option key={a.area} value={a.area} />
                            ))}
                          </datalist>
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-clinic-address" className="sc-label">
                            Full address *
                          </label>
                          <textarea
                            id="auth-clinic-address"
                            rows={2}
                            required
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="Building number, street, landmark, postal code"
                            className="sc-textarea"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-clinic-phone" className="sc-label">
                            Contact number *
                          </label>
                          <input
                            id="auth-clinic-phone"
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="080-4000-0000"
                            className="sc-input tabular-nums"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-clinic-email" className="sc-label">
                            Email *
                          </label>
                          <input
                            id="auth-clinic-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="admin@hospital-demo.example"
                            className="sc-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-clinic-timings" className="sc-label">
                            Opening hours *
                          </label>
                          <input
                            id="auth-clinic-timings"
                            type="text"
                            required
                            value={timings}
                            onChange={(e) => setTimings(e.target.value)}
                            placeholder="Mon–Sat, 8:00 AM–8:00 PM"
                            className="sc-input"
                          />
                        </div>
                      </div>

                      {/* Multi-select Medical Specialties */}
                      <div>
                        <div className="mb-2 flex items-center justify-between gap-2">
                          <span className="sc-label mb-0">Medical specialties *</span>
                          <span className="text-xs text-[#6E8294] tabular-nums">
                            {selectedSpecialties.length} selected
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                          {SPECIALTIES.map((sp) => {
                            const active = selectedSpecialties.includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() => toggleSpecialty(sp)}
                                aria-pressed={active}
                                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs font-semibold cursor-pointer transition ${
                                  active
                                    ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                                    : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent/60 hover:text-brand-primary'
                                }`}
                              >
                                <span className="truncate">{sp}</span>
                                {active && (
                                  <CheckCircle2 className="ml-1.5 h-3.5 w-3.5 shrink-0 text-brand-accent" />
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Required Clinic Head + Compulsory Receptionist */}
                      <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-bold text-brand-primary">
                            <MedicalClipboardIcon className="h-4 w-4 text-brand-accent" />
                            Required Leadership & Front Desk Setup
                          </div>
                          <span className="rounded-md border border-brand-accent/30 bg-brand-accent-soft px-2 py-0.5 text-[11px] font-semibold text-brand-accent">
                            Receptionist always required
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-[#516678]">
                          A Large Clinic must always have a receptionist. After registration, your
                          workspace opens with three dashboards: Clinic Head, Receptionist, and
                          Doctor.
                        </p>
                        <div className="mt-3.5 grid gap-3.5 sm:grid-cols-2">
                          <div>
                            <label htmlFor="auth-head-name" className="sc-label">
                              Clinic Head name *
                            </label>
                            <input
                              id="auth-head-name"
                              type="text"
                              required
                              value={headName}
                              onChange={(e) => setHeadName(e.target.value)}
                              placeholder="e.g., Dr. Kavita Menon"
                              className="sc-input bg-white"
                            />
                          </div>
                          <div>
                            <label htmlFor="auth-rec-name" className="sc-label">
                              Receptionist name *
                            </label>
                            <input
                              id="auth-rec-name"
                              type="text"
                              required
                              value={receptionistName}
                              onChange={(e) => setReceptionistName(e.target.value)}
                              placeholder="e.g., Priya Front Desk"
                              className="sc-input bg-white"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Optional initial doctor toggle */}
                      <div className="rounded-xl border border-[#DCE5EE] bg-white p-4">
                        <label className="flex cursor-pointer items-center justify-between gap-3">
                          <div>
                            <span className="text-sm font-bold text-brand-primary">
                              Add an initial doctor profile now (optional)
                            </span>
                            <p className="text-xs text-[#516678]">
                              You can also add doctors anytime from the Clinic Head Dashboard.
                            </p>
                          </div>
                          <input
                            type="checkbox"
                            checked={addFirstDoctor}
                            onChange={(e) => setAddFirstDoctor(e.target.checked)}
                            className="h-4 w-4 accent-brand-accent"
                          />
                        </label>

                        {addFirstDoctor && (
                          <div className="mt-4 grid gap-4 border-t border-[#DCE5EE] pt-4 sm:grid-cols-2">
                            <div>
                              <label htmlFor="auth-doc-name" className="sc-label">
                                Doctor full name *
                              </label>
                              <input
                                id="auth-doc-name"
                                type="text"
                                required={addFirstDoctor}
                                value={doctorName}
                                onChange={(e) => setDoctorName(e.target.value)}
                                placeholder="Dr. Full Name"
                                className="sc-input"
                              />
                            </div>
                            <div>
                              <label htmlFor="auth-doc-spec" className="sc-label">
                                Specialty
                              </label>
                              <select
                                id="auth-doc-spec"
                                value={doctorSpecialty}
                                onChange={(e) => setDoctorSpecialty(e.target.value)}
                                className="sc-select"
                              >
                                {SPECIALTIES.map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label htmlFor="auth-doc-qual" className="sc-label">
                                Qualification
                              </label>
                              <input
                                id="auth-doc-qual"
                                type="text"
                                value={doctorQualification}
                                onChange={(e) => setDoctorQualification(e.target.value)}
                                placeholder="MBBS, MD"
                                className="sc-input"
                              />
                            </div>
                            <div>
                              <label htmlFor="auth-doc-fee" className="sc-label">
                                Consultation fee
                              </label>
                              <input
                                id="auth-doc-fee"
                                type="text"
                                value={doctorFee}
                                onChange={(e) => setDoctorFee(e.target.value)}
                                placeholder="₹600"
                                className="sc-input tabular-nums"
                              />
                            </div>
                            <div>
                              <label htmlFor="auth-doc-days" className="sc-label">
                                Working days
                              </label>
                              <input
                                id="auth-doc-days"
                                type="text"
                                value={doctorDays}
                                onChange={(e) => setDoctorDays(e.target.value)}
                                placeholder="Mon–Sat"
                                className="sc-input"
                              />
                            </div>
                            <div>
                              <label htmlFor="auth-doc-hours" className="sc-label">
                                Consulting hours
                              </label>
                              <input
                                id="auth-doc-hours"
                                type="text"
                                value={doctorHours}
                                onChange={(e) => setDoctorHours(e.target.value)}
                                placeholder="9:00 AM–1:00 PM"
                                className="sc-input"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex items-start gap-2.5 rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-xs text-[#516678]">
                        <StethoscopeIcon className="mt-0.5 h-4 w-4 shrink-0 text-brand-accent" />
                        <p>
                          <strong className="font-semibold text-brand-primary">Single-Doctor Small Clinic:</strong>{' '}
                          A Small Clinic contains exactly one doctor and never creates a Clinic Head
                          Dashboard.
                        </p>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-small-clinic-name" className="sc-label">
                            Clinic name *
                          </label>
                          <input
                            id="auth-small-clinic-name"
                            type="text"
                            required
                            value={clinicName}
                            onChange={(e) => setClinicName(e.target.value)}
                            placeholder="e.g., Koramangala Family Clinic"
                            className="sc-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-small-address" className="sc-label">
                            Address *
                          </label>
                          <input
                            id="auth-small-address"
                            type="text"
                            required
                            value={address}
                            onChange={(e) => setAddress(e.target.value)}
                            placeholder="e.g., 14, 100 Feet Road, near Metro Station"
                            className="sc-input"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-small-city" className="sc-label">
                            City *
                          </label>
                          <input
                            id="auth-small-city"
                            type="text"
                            required
                            value={city}
                            onChange={(e) => setCity(e.target.value)}
                            placeholder="e.g., Bengaluru"
                            className="sc-input"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-small-area" className="sc-label">
                            Locality *
                          </label>
                          <input
                            id="auth-small-area"
                            list="smart-clinic-small-localities"
                            type="text"
                            required
                            value={area}
                            onChange={(e) => setArea(e.target.value)}
                            placeholder="e.g., Indiranagar"
                            className="sc-input"
                          />
                          <datalist id="smart-clinic-small-localities">
                            {BENGALURU_AREAS.map((a) => (
                              <option key={a.area} value={a.area} />
                            ))}
                          </datalist>
                        </div>
                        <div>
                          <label htmlFor="auth-small-phone" className="sc-label">
                            Contact number *
                          </label>
                          <input
                            id="auth-small-phone"
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="080-4000-0000"
                            className="sc-input tabular-nums"
                          />
                        </div>
                        <div>
                          <label htmlFor="auth-small-email" className="sc-label">
                            Email *
                          </label>
                          <input
                            id="auth-small-email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="clinic@example.com"
                            className="sc-input"
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label htmlFor="auth-small-timings" className="sc-label">
                            Opening hours *
                          </label>
                          <input
                            id="auth-small-timings"
                            type="text"
                            required
                            value={timings}
                            onChange={(e) => setTimings(e.target.value)}
                            placeholder="Mon–Sat, 9:00 AM–7:00 PM"
                            className="sc-input"
                          />
                        </div>
                      </div>

                      {/* Single Doctor Section */}
                      <div className="border-t border-[#DCE5EE] pt-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-brand-primary">
                            Clinic Doctor (Exactly One Doctor)
                          </h4>
                          <span className="rounded-md bg-brand-accent-soft px-2 py-0.5 text-[11px] font-semibold text-brand-accent">
                            1 Doctor Practice
                          </span>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <label htmlFor="auth-doc-name" className="sc-label">
                              Doctor name *
                            </label>
                            <input
                              id="auth-doc-name"
                              type="text"
                              required
                              value={doctorName}
                              onChange={(e) => setDoctorName(e.target.value)}
                              placeholder="Dr. Full Name"
                              className="sc-input"
                            />
                          </div>
                          <div>
                            <label htmlFor="auth-doc-spec" className="sc-label">
                              Doctor specialty *
                            </label>
                            <select
                              id="auth-doc-spec"
                              value={doctorSpecialty}
                              onChange={(e) => setDoctorSpecialty(e.target.value)}
                              className="sc-select"
                            >
                              {SPECIALTIES.map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label htmlFor="auth-doc-qual" className="sc-label">
                              Qualification (optional)
                            </label>
                            <input
                              id="auth-doc-qual"
                              type="text"
                              value={doctorQualification}
                              onChange={(e) => setDoctorQualification(e.target.value)}
                              placeholder="MBBS, MD"
                              className="sc-input"
                            />
                          </div>
                          <div>
                            <label htmlFor="auth-doc-fee" className="sc-label">
                              Consultation fee (optional)
                            </label>
                            <input
                              id="auth-doc-fee"
                              type="text"
                              value={doctorFee}
                              onChange={(e) => setDoctorFee(e.target.value)}
                              placeholder="₹500"
                              className="sc-input tabular-nums"
                            />
                          </div>
                          <div>
                            <label htmlFor="auth-doc-days" className="sc-label">
                              Working days (optional)
                            </label>
                            <input
                              id="auth-doc-days"
                              type="text"
                              value={doctorDays}
                              onChange={(e) => setDoctorDays(e.target.value)}
                              placeholder="Mon–Sat"
                              className="sc-input"
                            />
                          </div>
                          <div>
                            <label htmlFor="auth-doc-hours" className="sc-label">
                              Consulting hours (optional)
                            </label>
                            <input
                              id="auth-doc-hours"
                              type="text"
                              value={doctorHours}
                              onChange={(e) => setDoctorHours(e.target.value)}
                              placeholder="9:00 AM–1:00 PM"
                              className="sc-input"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Required Question: Does your clinic have a receptionist? */}
                      <div className="rounded-xl border border-brand-accent/35 bg-brand-bg p-4 sm:p-5">
                        <p className="font-display text-sm font-bold text-brand-primary">
                          Does your clinic have a receptionist? *
                        </p>
                        <p className="mt-1 text-xs text-[#516678]">
                          Choose Yes to create both Doctor and Receptionist dashboards, or No to
                          create only the Doctor Dashboard. A Clinic Head Dashboard is never created
                          for Small Clinics.
                        </p>

                        <div className="mt-3.5 grid gap-3 sm:grid-cols-2">
                          <label
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm font-semibold transition ${
                              hasReceptionist
                                ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                                : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent/60'
                            }`}
                          >
                            <input
                              type="radio"
                              name="clinicHasReceptionist"
                              checked={hasReceptionist}
                              onChange={() => setHasReceptionist(true)}
                              className="h-4 w-4 accent-brand-accent"
                            />
                            <div>
                              <div>Yes</div>
                              <div className="text-[11px] font-normal text-[#516678]">
                                Doctor + Receptionist Dashboards
                              </div>
                            </div>
                          </label>

                          <label
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3.5 text-sm font-semibold transition ${
                              !hasReceptionist
                                ? 'border-brand-accent bg-brand-accent-soft text-brand-primary'
                                : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent/60'
                            }`}
                          >
                            <input
                              type="radio"
                              name="clinicHasReceptionist"
                              checked={!hasReceptionist}
                              onChange={() => setHasReceptionist(false)}
                              className="h-4 w-4 accent-brand-accent"
                            />
                            <div>
                              <div>No</div>
                              <div className="text-[11px] font-normal text-[#516678]">
                                Only Doctor Dashboard
                              </div>
                            </div>
                          </label>
                        </div>

                        {hasReceptionist && (
                          <div className="mt-4 max-w-sm">
                            <label htmlFor="auth-small-rec-name" className="sc-label">
                              Receptionist name *
                            </label>
                            <input
                              id="auth-small-rec-name"
                              type="text"
                              required={hasReceptionist}
                              value={receptionistName}
                              onChange={(e) => setReceptionistName(e.target.value)}
                              placeholder="e.g., Priya Front Desk"
                              className="sc-input bg-white"
                            />
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openAuth('clinic', clinicType, 'login')}
                      className="text-xs font-semibold text-[#516678] cursor-pointer hover:text-brand-primary"
                    >
                      Already have a demo clinic? Sign In
                    </button>
                    <button type="submit" className="sc-btn sc-btn-primary w-full sm:w-auto">
                      <PlusCircle className="h-4 w-4 shrink-0" />
                      <span>Continue to Subscription Plan</span>
                    </button>
                  </div>
                </form>
              ) : null}

              {mode === 'signup' && clinicStep === 'plan' && chosenSubscriptionPlan && (
                <div className="space-y-5">
                  {showSubDemoCheckout && (
                    <DemoRazorpayCheckoutModal
                      title="Hospital Subscription Payment"
                      recipientLabel="Smart Clinic Platform"
                      subtitle={`Separate from patient consultation fees · ${clinicName}`}
                      amountInr={chosenSubscriptionPlan.priceInr}
                      lineItems={[
                        { label: 'Plan', value: chosenSubscriptionPlan.name },
                        { label: 'Billing Cycle', value: chosenSubscriptionPlan.billingCycle },
                        { label: 'Facility', value: `${clinicName} (${clinicType})` },
                        { label: 'Payment Rule', value: 'Pay Online Only (No Pay at Clinic)' },
                      ]}
                      onResult={handleSubDemoResult}
                      onClose={() => setShowSubDemoCheckout(false)}
                    />
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-bold text-brand-primary">
                        3. Select Eligible Subscription Plan (Pay Online Only)
                      </h4>
                      <p className="text-xs text-[#516678]">
                        Subscription fees belong to <strong>Smart Clinic</strong> and are separate
                        from patient consultation payments.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setClinicStep('details')}
                      className="sc-btn sc-btn-secondary sc-btn-sm"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                      Edit Facility Details
                    </button>
                  </div>

                  <div className="grid gap-4 md:grid-cols-2">
                    {eligibleSubscriptionPlans.map((plan) => {
                      const active = chosenSubscriptionPlan.id === plan.id;
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          onClick={() => setSelectedPlanId(plan.id)}
                          className={`rounded-2xl border p-5 text-left transition cursor-pointer ${
                            active
                              ? 'border-brand-accent bg-brand-accent-soft/40 ring-2 ring-brand-accent/20'
                              : 'border-[#DCE5EE] bg-white hover:border-brand-accent'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-display text-lg font-bold text-brand-primary">
                                {plan.name}
                              </div>
                              <div className="text-xs text-[#516678]">{plan.description}</div>
                            </div>
                            <div className="text-right shrink-0">
                              <div className="font-display text-xl font-extrabold text-brand-primary tabular-nums">
                                {formatInr(plan.priceInr)}
                              </div>
                              <div className="text-[11px] text-[#6E8294]">/{plan.billingCycle}</div>
                            </div>
                          </div>
                          <ul className="mt-3 space-y-1 text-xs text-[#193247]">
                            {plan.features.map((f) => (
                              <li key={f} className="flex items-center gap-1.5">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-brand-accent" />
                                <span>{f}</span>
                              </li>
                            ))}
                          </ul>
                        </button>
                      );
                    })}
                  </div>

                  <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg p-4 space-y-3 text-xs">
                    <div className="flex items-start gap-2 text-amber-950">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <span>
                        {paymentConfig.mode === 'demo'
                          ? 'Demo Payment Mode: Live Razorpay keys are not connected. No real money is transferred.'
                          : 'Live Razorpay Checkout: Your workspace activates after payment confirmation and admin approval.'}
                      </span>
                    </div>
                    <label className="flex cursor-pointer items-start gap-2.5 text-[#193247]">
                      <input
                        type="checkbox"
                        checked={autoRenewConsent}
                        onChange={(e) => setAutoRenewConsent(e.target.checked)}
                        className="mt-0.5 accent-brand-accent"
                      />
                      <span>
                        Optional: I consent to automatic {chosenSubscriptionPlan.billingCycle}{' '}
                        renewal at {formatInr(chosenSubscriptionPlan.priceInr)} until cancelled.
                        (Unchecked by default; cancel anytime without deleting records.)
                      </span>
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-3">
                    <button
                      type="button"
                      disabled={isPayingSub}
                      onClick={handlePaySubscriptionAndRegister}
                      className="sc-btn sc-btn-primary w-full sm:w-auto"
                    >
                      {isPayingSub ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4" />
                      )}
                      Pay {formatInr(chosenSubscriptionPlan.priceInr)} Online &amp; Activate Workspace
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 2. PATIENT FLOW */}
      {group === 'patient' && (
        <div className="sc-card p-4 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-4">
            <div>
              <h3 className="font-display text-lg font-bold text-brand-primary">
                2. Patient Access
              </h3>
              <p className="mt-0.5 text-sm text-[#516678]">
                Create a local patient profile or open a clearly labeled demo patient account.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-[#DCE5EE] bg-brand-bg p-1">
              <button
                type="button"
                onClick={() => {
                  setPatientMode('demo');
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                  patientMode === 'demo'
                    ? 'bg-brand-primary text-white'
                    : 'text-[#516678] hover:text-brand-primary'
                }`}
              >
                Demo sign-in
              </button>
              <button
                type="button"
                onClick={() => {
                  setPatientMode('register');
                  setError('');
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                  patientMode === 'register'
                    ? 'bg-brand-primary text-white'
                    : 'text-[#516678] hover:text-brand-primary'
                }`}
              >
                New registration
              </button>
            </div>
          </div>

          {patientMode === 'demo' ? (
            <div className="mt-5 space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-[#516678]">
                  Showing locally saved patient profiles. Click any profile to open the Patient
                  dashboard.
                </p>
                {patientAccounts.length > 2 && (
                  <input
                    type="text"
                    value={patientLookup}
                    onChange={(e) => setPatientLookup(e.target.value)}
                    placeholder="Filter by name, email, or phone..."
                    className="sc-input sm:max-w-xs"
                  />
                )}
              </div>

              {filteredPatients.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg p-6 text-center text-sm text-[#516678]">
                  No local patient profiles match “{patientLookup}”.
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {filteredPatients.map((acc) => (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => loginAs(acc.id)}
                      className="group flex items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3.5 text-left cursor-pointer transition hover:border-brand-accent hover:bg-white hover:shadow-[0_4px_12px_rgba(16,43,70,0.06)]"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="sc-icon-tile h-10 w-10 shrink-0">
                          <UserRound className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-brand-primary">{acc.name}</div>
                          <div className="truncate text-xs text-[#516678]">
                            {acc.email || acc.phone || 'Demo patient workspace'}
                          </div>
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-[#6E8294] transition group-hover:translate-x-0.5 group-hover:text-brand-accent" />
                    </button>
                  ))}
                </div>
              )}

              <div className="rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3 text-xs text-[#516678]">
                Password reset, OTP login, and SMS sign-in are not available in this local demo.
              </div>
            </div>
          ) : (
            <form onSubmit={handlePatientSignup} noValidate className="mt-5 max-w-xl space-y-4">
              <div>
                <label htmlFor="auth-patient-name" className="sc-label">
                  Full name *
                </label>
                <input
                  id="auth-patient-name"
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Your full name"
                  className="sc-input"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="auth-patient-age" className="sc-label">
                    Age *
                  </label>
                  <input
                    id="auth-patient-age"
                    type="number"
                    min={0}
                    max={120}
                    required
                    value={patientAge}
                    onChange={(e) => setPatientAge(e.target.value)}
                    placeholder="e.g., 28"
                    className="sc-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="auth-patient-gender" className="sc-label">
                    Gender *
                  </label>
                  <select
                    id="auth-patient-gender"
                    value={patientGender}
                    onChange={(e) => setPatientGender(e.target.value)}
                    className="sc-select"
                  >
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                    <option value="Other">Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="auth-patient-phone" className="sc-label">
                    Contact number *
                  </label>
                  <input
                    id="auth-patient-phone"
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="9876543210"
                    className="sc-input tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="auth-patient-email" className="sc-label">
                    Email *
                  </label>
                  <input
                    id="auth-patient-email"
                    type="email"
                    required
                    value={patientEmail}
                    onChange={(e) => setPatientEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="sc-input"
                  />
                </div>
              </div>
              <p className="text-xs text-[#6E8294]">
                This creates a local demo patient profile in your browser and opens the Patient
                Dashboard immediately. No password or email verification is required.
              </p>
              <button type="submit" className="sc-btn sc-btn-primary w-full sm:w-auto">
                Register & Open Patient Dashboard
                <ArrowRight className="h-4 w-4 shrink-0" />
              </button>
            </form>
          )}
        </div>
      )}

      {/* 3. WEBSITE ADMIN FLOW */}
      {group === 'admin' && (
        <div className="sc-card p-4 sm:p-7">
          <div className="border-b border-[#DCE5EE] pb-4">
            <h3 className="font-display text-lg font-bold text-brand-primary">
              2. Website Admin — Demo Administrator Access
            </h3>
            <p className="mt-0.5 text-sm text-[#516678]">
              Explore platform-wide clinic management, staff controls, palettes, overrides, and the
              issue tracker.
            </p>
          </div>

          <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs leading-relaxed text-amber-900">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <span className="font-bold">Demo Administrator Workspace Only:</span> This entry
              opens a local demonstration administrator view in your browser. It is not secured by
              real server-side authentication, SSO, or MFA.
            </div>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <div>
              <h4 className="text-sm font-bold text-brand-primary">
                Open existing demo administrator
              </h4>
              <p className="mt-1 text-xs text-[#516678]">
                Instant one-click access to the pre-seeded Website Admin console.
              </p>
              <div className="mt-3 space-y-2.5">
                {adminAccounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => loginAs(acc.id)}
                    className="group flex w-full items-center justify-between rounded-xl border border-[#DCE5EE] bg-brand-bg px-4 py-3.5 text-left cursor-pointer transition hover:border-brand-accent hover:bg-white hover:shadow-[0_4px_12px_rgba(16,43,70,0.06)]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-accent-soft text-brand-secondary">
                        <ShieldCheck className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-brand-primary">{acc.name}</div>
                        <div className="truncate text-xs text-[#516678]">
                          Demo Platform Administrator
                        </div>
                      </div>
                    </div>
                    <ArrowRight className="h-4 w-4 shrink-0 text-[#6E8294] transition group-hover:translate-x-0.5 group-hover:text-brand-accent" />
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={handleAdminSignup}
              className="space-y-3.5 border-t border-[#DCE5EE] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0"
            >
              <h4 className="text-sm font-bold text-brand-primary">
                Create local demo admin profile
              </h4>
              <p className="text-xs text-[#516678]">
                Adds a labeled demo administrator profile to your local browser storage.
              </p>
              <div>
                <label htmlFor="auth-admin-name" className="sc-label">
                  Administrator name *
                </label>
                <input
                  id="auth-admin-name"
                  type="text"
                  required
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  placeholder="Demo Admin Name"
                  className="sc-input"
                />
              </div>
              <div>
                <label htmlFor="auth-admin-email" className="sc-label">
                  Email address (optional)
                </label>
                <input
                  id="auth-admin-email"
                  type="email"
                  value={adminEmail}
                  onChange={(e) => setAdminEmail(e.target.value)}
                  placeholder="admin@smartclinic-demo.example"
                  className="sc-input"
                />
              </div>
              <button type="submit" className="sc-btn sc-btn-navy w-full">
                Create demo admin profile
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
