export const ID_RE = /^[a-zA-Z0-9_-]{1,128}$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_RE = /^\d{2}:\d{2}$/;
export const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export type WorkflowClinicType = 'Large Hospital' | 'Small Clinic';
export type WorkflowApptStatus = 'Pending' | 'Accepted' | 'Completed' | 'Cancelled';
export type WorkflowRole = 'Admin' | 'Hospital Admin' | 'Receptionist' | 'Doctor' | 'Patient';

export const ALLOWED_TRANSITIONS: Record<WorkflowApptStatus, Set<WorkflowApptStatus>> = {
  Pending: new Set(['Accepted', 'Cancelled']),
  Accepted: new Set(['Completed', 'Cancelled']),
  Completed: new Set(),
  Cancelled: new Set(),
};

export function safeStr(val: unknown, maxLen: number): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

export function optStr(val: unknown, maxLen: number): string | null {
  if (typeof val !== 'string') return null;
  const trimmed = val.trim().slice(0, maxLen);
  return trimmed ? trimmed : null;
}

export function safeId(val: unknown): string | null {
  const s = safeStr(val, 128);
  return ID_RE.test(s) ? s : null;
}

export function normalizeInviteEmail(val: unknown): string {
  const email = safeStr(val, 180).toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return '';
  return email;
}

export function computeAcceptanceRoute(clinic: {
  type: string;
  receptionist?: boolean;
}): 'Receptionist' | 'Doctor' {
  if (clinic.type === 'Large Hospital') return 'Receptionist';
  return clinic.receptionist ? 'Receptionist' : 'Doctor';
}

export function authorizeAppointmentTransition(params: {
  clinic: { type: WorkflowClinicType; receptionist: boolean };
  currentStatus: WorkflowApptStatus;
  nextStatus: WorkflowApptStatus;
  callerRole: WorkflowRole;
  isOwnerPatient?: boolean;
  isClinicOwner?: boolean;
}): { allowed: boolean; reason?: string } {
  const { clinic, currentStatus, nextStatus, callerRole, isOwnerPatient, isClinicOwner } = params;

  if (currentStatus === nextStatus) {
    return { allowed: false, reason: `Appointment is already marked ${nextStatus}.` };
  }

  if (callerRole !== 'Admin' && !ALLOWED_TRANSITIONS[currentStatus]?.has(nextStatus)) {
    return {
      allowed: false,
      reason: `Cannot transition appointment from ${currentStatus} to ${nextStatus}.`,
    };
  }

  const route = computeAcceptanceRoute(clinic);

  if (callerRole === 'Patient') {
    if (!isOwnerPatient) {
      return { allowed: false, reason: 'Not authorized to change another patient’s appointment.' };
    }
    if (nextStatus !== 'Cancelled') {
      return { allowed: false, reason: 'Patients can only cancel their own appointments.' };
    }
    return { allowed: true };
  }

  if (callerRole === 'Admin') {
    if (currentStatus === 'Pending' && nextStatus === 'Accepted') {
      return {
        allowed: false,
        reason:
          'Website Admin cannot mark a Pending appointment Accepted directly. Clinic receptionist or doctor must accept it.',
      };
    }
    return { allowed: true };
  }

  if (currentStatus === 'Pending' && nextStatus === 'Accepted') {
    if (route === 'Receptionist' && callerRole === 'Doctor' && !isClinicOwner) {
      return {
        allowed: false,
        reason: 'Clinics with a receptionist require Receptionist or Clinic Head approval first.',
      };
    }
    if (
      callerRole === 'Receptionist' ||
      callerRole === 'Hospital Admin' ||
      (route === 'Doctor' && callerRole === 'Doctor') ||
      isClinicOwner
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Not authorized to accept this appointment.' };
  }

  if (currentStatus === 'Pending' && nextStatus === 'Cancelled') {
    if (
      callerRole === 'Receptionist' ||
      callerRole === 'Hospital Admin' ||
      (route === 'Doctor' && callerRole === 'Doctor') ||
      isClinicOwner
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Not authorized to decline this request.' };
  }

  if (currentStatus === 'Accepted' && nextStatus === 'Completed') {
    if (
      callerRole === 'Doctor' ||
      callerRole === 'Hospital Admin' ||
      callerRole === 'Receptionist' ||
      isClinicOwner
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Not authorized to complete this consultation.' };
  }

  if (currentStatus === 'Accepted' && nextStatus === 'Cancelled') {
    if (
      callerRole === 'Doctor' ||
      callerRole === 'Hospital Admin' ||
      callerRole === 'Receptionist' ||
      isClinicOwner
    ) {
      return { allowed: true };
    }
    return { allowed: false, reason: 'Not authorized to cancel this appointment.' };
  }

  return { allowed: false, reason: 'Transition is not permitted for your role.' };
}

export function computeNextServerToken(
  existingRows: Array<{ doctor_id: string; date: string; token?: number | null }>,
  doctorId: string,
  date: string
): number {
  let maxToken = 0;
  for (const r of existingRows) {
    if (r.doctor_id === doctorId && r.date === date) {
      const val = Number(r.token || 0);
      if (Number.isFinite(val) && val > maxToken) maxToken = val;
    }
  }
  return maxToken + 1;
}

export function hasActiveSlotConflict(
  existingRows: Array<{ doctor_id: string; date: string; time: string; status: string }>,
  doctorId: string,
  date: string,
  time: string
): boolean {
  return existingRows.some(
    (r) =>
      r.doctor_id === doctorId &&
      r.date === date &&
      r.time === time &&
      r.status !== 'Cancelled'
  );
}

export function resolveCancellationRefundDecision(params: {
  paymentStatus?: string | null;
  paymentMethod?: string | null;
  refundStatus?: string | null;
}): { nextPaymentStatus: string; shouldInitiateRefund: boolean } {
  const payStatus = params.paymentStatus || 'Unpaid';
  const payMethod = params.paymentMethod || 'clinic';
  const refStatus = params.refundStatus || 'None';

  if (payStatus === 'Paid' && payMethod === 'razorpay' && refStatus === 'None') {
    return { nextPaymentStatus: 'Refund Pending', shouldInitiateRefund: true };
  }
  return { nextPaymentStatus: payStatus, shouldInitiateRefund: false };
}

export function mapClinicPayloadToDbRow(
  c: Record<string, unknown>,
  ownerUid: string
): Record<string, unknown> {
  const type = safeStr(c.type, 40) === 'Large Hospital' ? 'Large Hospital' : 'Small Clinic';
  const receptionist = type === 'Large Hospital' ? true : Boolean(c.receptionist);
  const rawSpecialties = Array.isArray(c.specialties)
    ? c.specialties.map((s) => safeStr(s, 80)).filter(Boolean).slice(0, 20)
    : [];
  const primarySpecialty = safeStr(c.specialty, 80) || rawSpecialties[0] || 'General Medicine';

  const paymentSetupRaw =
    c.paymentSetup && typeof c.paymentSetup === 'object'
      ? (c.paymentSetup as Record<string, unknown>)
      : null;

  const payment_setup = paymentSetupRaw
    ? {
        onboardingStatus: safeStr(paymentSetupRaw.onboardingStatus, 32) || 'Not Started',
        settlementStatus: safeStr(paymentSetupRaw.settlementStatus, 32) || 'Pending Onboarding',
        linkedAccountId: optStr(paymentSetupRaw.linkedAccountId, 80) || undefined,
        liveCollectionEnabled: Boolean(paymentSetupRaw.liveCollectionEnabled),
        acceptanceDeadlineMinutes: Math.max(
          5,
          Math.min(180, Math.round(Number(paymentSetupRaw.acceptanceDeadlineMinutes) || 15))
        ),
        bankSummary: optStr(paymentSetupRaw.bankSummary, 160) || undefined,
        updatedAt: safeStr(paymentSetupRaw.updatedAt, 64) || new Date().toISOString(),
      }
    : undefined;

  return {
    id: safeId(c.id),
    owner_uid: ownerUid,
    name: safeStr(c.name, 140),
    type,
    city: safeStr(c.city, 80),
    area: optStr(c.area, 80),
    address: safeStr(c.address, 260),
    specialty: primarySpecialty,
    specialties: rawSpecialties.length > 0 ? rawSpecialties : [primarySpecialty],
    timings: safeStr(c.timings, 120),
    status: safeStr(c.status, 40) === 'Temporarily Closed' ? 'Temporarily Closed' : 'Open',
    receptionist,
    receptionist_name: receptionist ? optStr(c.receptionistName, 120) : null,
    receptionist_phone: receptionist ? optStr(c.receptionistPhone, 40) : null,
    phone: optStr(c.phone, 40),
    whatsapp_phone: optStr(c.whatsappPhone, 40),
    email: optStr(c.email, 180),
    description: safeStr(c.desc, 600),
    lat: typeof c.lat === 'number' && Number.isFinite(c.lat) ? c.lat : null,
    lon: typeof c.lon === 'number' && Number.isFinite(c.lon) ? c.lon : null,
    payment_setup,
    active: c.active !== false,
  };
}

export function mapDoctorAvailabilityRow(d: {
  id: string;
  clinicId: string;
  days?: unknown;
  hours?: unknown;
  today?: unknown;
  blockedDates?: unknown;
  slotDurationMins?: unknown;
}): Record<string, unknown> {
  const blocked = Array.isArray(d.blockedDates)
    ? d.blockedDates.map((x) => safeStr(x, 10)).filter((x) => DATE_RE.test(x)).slice(0, 60)
    : [];
  const duration = Number(d.slotDurationMins);
  return {
    doctor_id: d.id,
    clinic_id: d.clinicId,
    working_days: safeStr(d.days, 80) || 'Mon–Sat',
    working_hours: safeStr(d.hours, 80) || '9:00 AM–1:00 PM',
    available_today: d.today !== false,
    blocked_dates: blocked,
    slot_duration_mins: Number.isFinite(duration) && duration >= 10 && duration <= 120 ? Math.round(duration) : 30,
    updated_at: new Date().toISOString(),
  };
}

export function mapAppointmentPayloadToDbRow(
  a: Record<string, unknown>,
  clinic: { type: string; receptionist?: boolean },
  patientUid: string,
  patientFallbackName: string,
  assignedToken: number
): Record<string, unknown> {
  const isWalkIn = a.bookingSource === 'walk_in' || Boolean(a.walkIn);
  const route = computeAcceptanceRoute(clinic);
  const status: WorkflowApptStatus = isWalkIn ? 'Accepted' : 'Pending';
  const rawEvents = Array.isArray(a.events) ? a.events.slice(-30) : [];

  return {
    id: safeId(a.id),
    patient_uid: patientUid,
    patient_name: safeStr(a.patientName, 120) || patientFallbackName || 'Patient',
    age: optStr(a.age, 10),
    gender: optStr(a.gender, 24),
    mobile: optStr(a.mobile, 30),
    doctor_id: safeId(a.doctorId),
    clinic_id: safeId(a.clinicId),
    date: safeStr(a.date, 10),
    time: safeStr(a.time, 5),
    visit_type: safeStr(a.visitType, 60) || 'In-clinic Consultation',
    reason: safeStr(a.reason, 400),
    status,
    token: isWalkIn ? Math.max(1, assignedToken) : 0,
    route,
    booking_source: isWalkIn ? 'walk_in' : 'online',
    walk_in: isWalkIn,
    fee_inr: Math.max(0, Math.min(500000, Math.round(Number(a.feeInr) || 0))),
    payment_status: safeStr(a.paymentStatus, 24) || 'Unpaid',
    payment_method: safeStr(a.paymentMethod, 16) || 'clinic',
    payment_id: optStr(a.paymentId, 128),
    accepted_date: isWalkIn ? optStr(a.acceptedDate, 64) || new Date().toISOString() : null,
    confirmation_deadline_at: optStr(a.confirmationDeadlineAt, 64),
    slot_expired_processed: Boolean(a.slotExpiredProcessed),
    events: rawEvents,
  };
}

export interface ResolvedSupabaseConfig {
  url: string;
  serviceRoleKey: string;
  target: 'test' | 'production';
}

function normalizeSupabaseHttpsOrigin(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:') return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Resolves server-side Supabase credentials safely.
 * - Always prefers explicit Smart Clinic Test variables (`SUPABASE_TEST_URL`, `SUPABASE_TEST_SERVICE_ROLE_KEY`).
 * - Normalizes Data API URLs ending with `/rest/v1/` down to the HTTPS project origin.
 * - Blocks accidental production database access whenever `SUPABASE_ENV === 'production'`
 *   unless `SUPABASE_TEST_ONLY` is explicitly set to `'false'`.
 */
export function resolveSupabaseConfigFromEnv(
  env: Record<string, string | undefined>
): ResolvedSupabaseConfig | null {
  const testUrlRaw = (env.SUPABASE_TEST_URL || '').trim();
  const testKey = (env.SUPABASE_TEST_SERVICE_ROLE_KEY || '').trim();

  if (testUrlRaw || testKey) {
    const normalizedTestUrl = normalizeSupabaseHttpsOrigin(testUrlRaw);
    if (!normalizedTestUrl || !testKey) return null;
    return { url: normalizedTestUrl, serviceRoleKey: testKey, target: 'test' };
  }

  const stdUrlRaw = (env.SUPABASE_URL || '').trim();
  const stdKey = (env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  const normalizedStdUrl = normalizeSupabaseHttpsOrigin(stdUrlRaw);
  if (!normalizedStdUrl || !stdKey) return null;

  const envMode = (env.SUPABASE_ENV || '').trim().toLowerCase();
  const testOnlyFlag = (env.SUPABASE_TEST_ONLY || '').trim().toLowerCase();

  if (envMode === 'production') {
    if (testOnlyFlag !== 'false') {
      return null;
    }
    return { url: normalizedStdUrl, serviceRoleKey: stdKey, target: 'production' };
  }

  return { url: normalizedStdUrl, serviceRoleKey: stdKey, target: 'test' };
}

export interface FictionalTestSeedBundle {
  ownerUser: Record<string, unknown>;
  clinics: Array<Record<string, unknown>>;
  doctors: Array<Record<string, unknown>>;
  availability: Array<Record<string, unknown>>;
  plans: Array<Record<string, unknown>>;
  settings: Record<string, unknown>;
}

export function buildFictionalTestSeedData(
  ownerUid = 'demo_test_owner'
): FictionalTestSeedBundle {
  const safeOwnerUid = safeId(ownerUid) || 'demo_test_owner';
  const nowIso = new Date().toISOString();

  const demoPaymentSetup = (clinicId: string) => ({
    onboardingStatus: clinicId === 'citycare' ? 'In Review' : 'Not Started',
    settlementStatus: 'Pending Onboarding',
    liveCollectionEnabled: false,
    acceptanceDeadlineMinutes: 30,
    updatedAt: nowIso,
  });

  const clinicsRaw: Array<Record<string, unknown>> = [
    {
      id: 'citycare',
      name: 'CityCare',
      type: 'Large Hospital',
      city: 'Bengaluru',
      area: 'Indiranagar',
      address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
      specialty: 'Multispeciality',
      specialties: [
        'Cardiology',
        'Dermatology',
        'General Medicine',
        'Paediatrics',
        'Orthopaedics',
        'Neurology',
        'ENT',
        'Gynaecology',
        'Ophthalmology',
        'Psychiatry',
        'Dental Care',
        'Urology',
        'Pulmonology',
      ],
      timings: 'Mon–Sat, 8:00 AM–8:00 PM',
      status: 'Open',
      receptionist: true,
      receptionistName: 'Sneha Nair',
      receptionistPhone: '080-4000-1000',
      phone: '080-4000-1000',
      whatsappPhone: '+91 98450 40000',
      email: 'desk@citycare-demo.example',
      desc: 'Fictional multispeciality large clinic in Indiranagar with specialist doctors, compulsory front-desk reception routing, and clinic head oversight.',
      lat: 12.978,
      lon: 77.64,
      paymentSetup: demoPaymentSetup('citycare'),
      active: true,
    },
    {
      id: 'littlecare',
      name: 'LittleCare',
      type: 'Small Clinic',
      city: 'Bengaluru',
      area: 'Koramangala',
      address: '80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka',
      specialty: 'Family Medicine',
      specialties: ['Family Medicine'],
      timings: 'Mon–Sat, 9:00 AM–6:00 PM',
      status: 'Open',
      receptionist: false,
      phone: '080-4000-2001',
      email: 'care@littlecare-demo.example',
      desc: 'Fictional neighbourhood small clinic in Koramangala with Dr. Riya Nair managing appointments and hours directly without a receptionist desk.',
      lat: 12.935,
      lon: 77.624,
      paymentSetup: demoPaymentSetup('littlecare'),
      active: true,
    },
    {
      id: 'sunrise-test',
      name: 'Sunrise Health Clinic',
      type: 'Small Clinic',
      city: 'Bengaluru',
      area: 'Whitefield',
      address: 'ITPL Main Road, Whitefield, Bengaluru, Karnataka',
      specialty: 'Dermatology',
      specialties: ['Dermatology', 'General Medicine'],
      timings: 'Mon–Sat, 9:00 AM–7:00 PM',
      status: 'Open',
      receptionist: true,
      receptionistName: 'Kavitha Rao',
      receptionistPhone: '080-4000-3001',
      phone: '080-4000-3001',
      email: 'desk@sunrise-test.example',
      desc: 'Fictional small clinic with a dedicated receptionist desk for appointment screening and walk-in registration.',
      lat: 12.969,
      lon: 77.75,
      paymentSetup: demoPaymentSetup('sunrise-test'),
      active: true,
    },
    {
      id: 'greencross-test',
      name: 'GreenCross Care Centre',
      type: 'Large Hospital',
      city: 'Bengaluru',
      area: 'Jayanagar',
      address: '11th Main Road, 4th Block, Jayanagar, Bengaluru, Karnataka',
      specialty: 'Multispeciality',
      specialties: ['General Medicine', 'Cardiology', 'Paediatrics'],
      timings: 'Mon–Sat, 8:30 AM–8:00 PM',
      status: 'Open',
      receptionist: true,
      receptionistName: 'Ramesh Iyer',
      receptionistPhone: '080-4000-4001',
      phone: '080-4000-4001',
      email: 'desk@greencross-test.example',
      desc: 'Fictional multi-department care centre for testing Clinic Head, Receptionist, Doctor, and Demo payment workflows.',
      lat: 12.93,
      lon: 77.583,
      paymentSetup: demoPaymentSetup('greencross-test'),
      active: true,
    },
  ];

  const doctorTuples: Array<{
    id: string;
    clinicId: string;
    name: string;
    specialty: string;
    qualification: string;
    experience: string;
    reg: string;
    languages: string;
    fee: string;
    days: string;
    hours: string;
    intro: string;
    gender: 'Male' | 'Female';
    today: boolean;
  }> = [
    {
      id: 'cc1',
      clinicId: 'citycare',
      name: 'Dr. Aarav Mehta',
      specialty: 'Cardiology',
      qualification: 'MBBS, MD, DM (Cardiology)',
      experience: '12 years',
      reg: 'KMC-DEMO-1001',
      languages: 'English, Hindi',
      fee: '₹700',
      days: 'Mon, Wed, Fri',
      hours: '9:00 AM–1:00 PM',
      intro: 'Focused on preventive heart care and patient education.',
      gender: 'Male',
      today: true,
    },
    {
      id: 'cc2',
      clinicId: 'citycare',
      name: 'Dr. Nisha Rao',
      specialty: 'Dermatology',
      qualification: 'MBBS, MD (Dermatology)',
      experience: '9 years',
      reg: 'KMC-DEMO-1002',
      languages: 'English, Kannada, Hindi',
      fee: '₹600',
      days: 'Mon–Sat',
      hours: '10:00 AM–2:00 PM',
      intro: 'Interested in evidence-based skin and hair care.',
      gender: 'Female',
      today: true,
    },
    {
      id: 'cc3',
      clinicId: 'citycare',
      name: 'Dr. Kabir Shah',
      specialty: 'General Medicine',
      qualification: 'MBBS, MD (Internal Medicine)',
      experience: '15 years',
      reg: 'KMC-DEMO-1003',
      languages: 'English, Hindi, Urdu',
      fee: '₹500',
      days: 'Mon–Sat',
      hours: '9:30 AM–1:30 PM',
      intro: 'Provides comprehensive adult primary medical care.',
      gender: 'Male',
      today: false,
    },
    {
      id: 'cc4',
      clinicId: 'citycare',
      name: 'Dr. Ananya Iyer',
      specialty: 'Paediatrics',
      qualification: 'MBBS, MD (Paediatrics)',
      experience: '11 years',
      reg: 'KMC-DEMO-1004',
      languages: 'English, Kannada, Tamil',
      fee: '₹650',
      days: 'Mon, Tue, Thu, Sat',
      hours: '10:00 AM–1:00 PM',
      intro: 'Supports child wellness, growth and preventive care.',
      gender: 'Female',
      today: true,
    },
    {
      id: 'cc5',
      clinicId: 'citycare',
      name: 'Dr. Rohan Kulkarni',
      specialty: 'Orthopaedics',
      qualification: 'MBBS, MS (Orthopaedics)',
      experience: '13 years',
      reg: 'KMC-DEMO-1005',
      languages: 'English, Kannada, Marathi',
      fee: '₹700',
      days: 'Tue–Sat',
      hours: '11:00 AM–3:00 PM',
      intro: 'Works with patients on mobility and joint health.',
      gender: 'Male',
      today: true,
    },
    {
      id: 'cc6',
      clinicId: 'citycare',
      name: 'Dr. Sara Thomas',
      specialty: 'Neurology',
      qualification: 'MBBS, MD, DM (Neurology)',
      experience: '10 years',
      reg: 'KMC-DEMO-1006',
      languages: 'English, Malayalam, Hindi',
      fee: '₹900',
      days: 'Mon, Wed, Fri',
      hours: '2:00 PM–5:00 PM',
      intro: 'Interested in patient-centred neurological care.',
      gender: 'Female',
      today: true,
    },
    {
      id: 'lc1',
      clinicId: 'littlecare',
      name: 'Dr. Riya Nair',
      specialty: 'Family Medicine',
      qualification: 'MBBS, DNB (Family Medicine)',
      experience: '8 years',
      reg: 'KMC-DEMO-2001',
      languages: 'English, Kannada, Malayalam',
      fee: '₹400',
      days: 'Mon–Sat',
      hours: '9:00 AM–1:00 PM',
      intro: 'A fictional family doctor providing primary care consultations at LittleCare.',
      gender: 'Female',
      today: true,
    },
    {
      id: 'sr1',
      clinicId: 'sunrise-test',
      name: 'Dr. Neha Verma',
      specialty: 'Dermatology',
      qualification: 'MBBS, MD (Dermatology)',
      experience: '7 years',
      reg: 'KMC-DEMO-3001',
      languages: 'English, Hindi',
      fee: '₹550',
      days: 'Mon–Sat',
      hours: '10:00 AM–2:00 PM',
      intro: 'Fictional dermatologist at Sunrise Health Clinic (Whitefield).',
      gender: 'Female',
      today: true,
    },
    {
      id: 'gc1',
      clinicId: 'greencross-test',
      name: 'Dr. Vikram Rao',
      specialty: 'General Medicine',
      qualification: 'MBBS, MD (General Medicine)',
      experience: '14 years',
      reg: 'KMC-DEMO-4001',
      languages: 'English, Kannada, Hindi',
      fee: '₹500',
      days: 'Mon–Sat',
      hours: '9:00 AM–1:00 PM',
      intro: 'Fictional general physician at GreenCross Care Centre (Jayanagar).',
      gender: 'Male',
      today: true,
    },
  ];

  const clinics = clinicsRaw.map((c) => mapClinicPayloadToDbRow(c, safeOwnerUid));

  const doctors = doctorTuples.map((d) => ({
    id: d.id,
    clinic_id: d.clinicId,
    name: d.name,
    specialty: d.specialty,
    qualification: d.qualification,
    experience: d.experience,
    reg: d.reg,
    languages: d.languages,
    fee: d.fee,
    days: d.days,
    hours: d.hours,
    intro: d.intro,
    city: 'Bengaluru',
    gender: d.gender,
    photo_removed: false,
    photo_consent: true,
    today: d.today,
    active: true,
  }));

  const availability = doctorTuples.map((d) =>
    mapDoctorAvailabilityRow({
      id: d.id,
      clinicId: d.clinicId,
      days: d.days,
      hours: d.hours,
      today: d.today,
    })
  );

  const plans: Array<Record<string, unknown>> = [
    {
      id: 'plan-small-clinic',
      code: 'small_clinic',
      name: 'Small Clinic',
      price_inr: 499,
      billing_cycle: 'monthly',
      eligible_clinic_type: 'Small Clinic',
      requires_receptionist: false,
      description: 'For independent solo doctors managing appointments and direct patient bookings.',
      features: [
        'Direct doctor appointment review',
        'Online booking & Razorpay-ready fee collection',
        'Interactive calendar & visit slips',
        'Walk-in registration & desk payment tracking',
      ],
      active: true,
    },
    {
      id: 'plan-small-receptionist',
      code: 'small_with_receptionist',
      name: 'Clinic with Receptionist',
      price_inr: 1499,
      billing_cycle: 'monthly',
      eligible_clinic_type: 'Small Clinic',
      requires_receptionist: true,
      description: 'For clinics with a dedicated front desk coordinating doctor schedules.',
      features: [
        'Receptionist request review & token desk',
        'Automated acceptance deadlines & refund tracking',
        'Walk-in online or clinic payment recording',
        'Shared calendar & patient receipts',
      ],
      active: true,
    },
    {
      id: 'plan-large-hospital',
      code: 'large_hospital',
      name: 'Large Hospital',
      price_inr: 4999,
      billing_cycle: 'monthly',
      eligible_clinic_type: 'Large Hospital',
      requires_receptionist: true,
      description:
        'For multispeciality hospitals with Clinic Head governance, receptionists, and multiple doctors.',
      features: [
        'Clinic Head overview & payment reports',
        'Multi-doctor scheduling & front desk workflows',
        'Provider-backed settlement status tracking',
        'Dedicated subscription & refund monitoring',
      ],
      active: true,
    },
  ];

  return {
    ownerUser: {
      uid: safeOwnerUid,
      name: 'Test Clinic Head (Fictional)',
      email: 'clinichead@smartclinic-test.example',
      role: 'Hospital Admin',
      active: true,
    },
    clinics,
    doctors,
    availability,
    plans,
    settings: {
      id: 'site',
      name: 'Smart Clinic',
      hero_heading: 'Clinic care, connected.',
      hero_description:
        'Find trusted doctors, discover nearby clinics and hospitals, and book appointments online with clear schedules, instant token numbers, and printable visit slips.',
      palette: 'Ocean',
      primary_color: '#102B46',
      secondary_color: '#173D5D',
      accent_color: '#0D9B91',
      background_color: '#EDF5FA',
      contact: true,
      availability: true,
      featured_clinic_ids: ['citycare', 'littlecare'],
      featured_doctor_ids: ['cc1', 'cc2', 'cc3', 'cc4', 'cc5', 'lc1'],
      contact_info: {
        address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
        phone: '080-4000-1000 (fictional)',
        email: 'support@smartclinic-demo.example',
        hours: 'Mon–Sat, 8:00 AM–8:00 PM',
      },
    },
  };
}

