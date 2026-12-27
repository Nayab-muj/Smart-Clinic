import { auth } from '../firebase/client';
import type {
  Account,
  Appointment,
  AppointmentEvent,
  AppointmentStatus,
  Clinic,
  ClinicNotification,
  ClinicPaymentSetup,
  ClinicSubscription,
  ClinicType,
  ContactInfo,
  Doctor,
  NotificationCategory,
  PaymentMethod,
  PaymentMode,
  PaymentRecord,
  PaymentStatus,
  RefundStatus,
  Role,
  SettlementStatus,
  SiteSettings,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../types/clinic';
import type {
  CloudClinicRecord,
  CloudDoctorRecord,
  CloudStaffMembership,
  CloudUserProfile,
  PublicCatalogData,
  UserCloudData,
} from '../firebase/cloudSync';

async function getBearerHeader(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) return {};
  const token = await user.getIdToken();
  return { Authorization: `Bearer ${token}` };
}

function mapClinicRow(r: Record<string, unknown>): CloudClinicRecord {
  const specialties = Array.isArray(r.specialties)
    ? r.specialties.map((s) => String(s)).filter(Boolean)
    : undefined;
  const psRaw =
    r.payment_setup && typeof r.payment_setup === 'object'
      ? (r.payment_setup as ClinicPaymentSetup)
      : undefined;

  return {
    id: String(r.id || ''),
    ownerUid: String(r.owner_uid || ''),
    name: String(r.name || ''),
    type: (r.type as ClinicType) || 'Small Clinic',
    city: String(r.city || ''),
    area: r.area ? String(r.area) : undefined,
    address: String(r.address || ''),
    specialty: String(r.specialty || 'General Medicine'),
    specialties: specialties && specialties.length > 0 ? specialties : undefined,
    timings: String(r.timings || ''),
    status: (r.status as Clinic['status']) || 'Open',
    receptionist: Boolean(r.receptionist),
    receptionistName: r.receptionist_name ? String(r.receptionist_name) : undefined,
    receptionistPhone: r.receptionist_phone ? String(r.receptionist_phone) : undefined,
    phone: r.phone ? String(r.phone) : undefined,
    whatsappPhone: r.whatsapp_phone ? String(r.whatsapp_phone) : undefined,
    email: r.email ? String(r.email) : undefined,
    desc: String(r.description || ''),
    lat: typeof r.lat === 'number' ? r.lat : undefined,
    lon: typeof r.lon === 'number' ? r.lon : undefined,
    paymentSetup: psRaw,
    active: r.active !== false,
  };
}

function mapDoctorRow(r: Record<string, unknown>): CloudDoctorRecord {
  return {
    id: String(r.id || ''),
    clinicId: String(r.clinic_id || ''),
    userUid: r.user_uid ? String(r.user_uid) : undefined,
    name: String(r.name || ''),
    specialty: String(r.specialty || 'General Medicine'),
    qualification: String(r.qualification || 'MBBS'),
    experience: String(r.experience || '5 years'),
    reg: String(r.reg || ''),
    languages: String(r.languages || 'English'),
    fee: String(r.fee || '₹500'),
    days: String(r.days || 'Mon–Sat'),
    hours: String(r.hours || '9:00 AM–1:00 PM'),
    intro: String(r.intro || ''),
    city: String(r.city || ''),
    gender: r.gender ? (String(r.gender) as Doctor['gender']) : undefined,
    photoRemoved: Boolean(r.photo_removed),
    photoConsent: r.photo_consent !== false,
    today: Boolean(r.today),
    active: r.active !== false,
  };
}

function mapAppointmentRow(r: Record<string, unknown>): Appointment {
  return {
    id: String(r.id || ''),
    patientId: String(r.patient_uid || ''),
    patientName: String(r.patient_name || ''),
    age: String(r.age || ''),
    gender: String(r.gender || 'Other'),
    mobile: String(r.mobile || ''),
    doctorId: String(r.doctor_id || ''),
    clinicId: String(r.clinic_id || ''),
    date: String(r.date || ''),
    time: String(r.time || ''),
    visitType: String(r.visit_type || 'In-clinic Consultation'),
    reason: r.reason ? String(r.reason) : undefined,
    status: (r.status as AppointmentStatus) || 'Pending',
    token: Number(r.token || 0),
    route: (r.route as Appointment['route']) || 'Doctor',
    created: String(r.created_at || new Date().toISOString()),
    acceptedDate: r.accepted_date ? String(r.accepted_date) : undefined,
    walkIn: Boolean(r.walk_in) || r.booking_source === 'walk_in',
    bookingSource: (r.booking_source as 'online' | 'walk_in') || 'online',
    feeInr: Number(r.fee_inr || 0),
    paymentStatus: (r.payment_status as PaymentStatus) || 'Unpaid',
    paymentMethod: (r.payment_method as PaymentMethod) || 'clinic',
    paymentId: r.payment_id ? String(r.payment_id) : undefined,
    confirmationDeadlineAt: r.confirmation_deadline_at
      ? String(r.confirmation_deadline_at)
      : undefined,
    slotExpiredProcessed: Boolean(r.slot_expired_processed),
    events: Array.isArray(r.events) ? (r.events as AppointmentEvent[]) : [],
    cancellationReason: r.cancellation_reason ? String(r.cancellation_reason) : undefined,
    adminNote: r.admin_note ? String(r.admin_note) : undefined,
  };
}

function mapNotificationRow(r: Record<string, unknown>, viewerUid: string): ClinicNotification {
  const roles = Array.isArray(r.target_roles)
    ? (r.target_roles as Role[])
    : (['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'] as Role[]);
  return {
    id: String(r.id || ''),
    category: (r.category as NotificationCategory) || 'booking',
    title: String(r.title || ''),
    message: String(r.message || ''),
    createdAt: String(r.created_at || new Date().toISOString()),
    readBy: r.read ? [viewerUid] : [],
    targetRoles: roles,
    clinicId: r.clinic_id ? String(r.clinic_id) : undefined,
    doctorId: r.doctor_id ? String(r.doctor_id) : undefined,
    patientId: r.recipient_uid ? String(r.recipient_uid) : undefined,
    appointmentId: r.appointment_id ? String(r.appointment_id) : undefined,
  };
}

function mapPaymentRow(r: Record<string, unknown>): PaymentRecord {
  const method = (r.method as PaymentMethod) || 'clinic';
  return {
    id: String(r.id || ''),
    appointmentId: String(r.appointment_id || ''),
    clinicId: String(r.clinic_id || ''),
    doctorId: r.doctor_id ? String(r.doctor_id) : '',
    patientId: String(r.patient_uid || ''),
    patientName: r.patient_name ? String(r.patient_name) : '',
    amountInr: Number(r.amount_inr || 0),
    method,
    provider: r.provider === 'Razorpay' || method === 'razorpay' ? 'Razorpay' : 'Clinic Desk',
    mode: (r.mode as PaymentMode) || 'demo',
    status: (r.status as PaymentStatus) || 'Unpaid',
    orderId: r.order_id ? String(r.order_id) : undefined,
    providerPaymentId: r.provider_payment_id ? String(r.provider_payment_id) : undefined,
    idempotencyKey: r.idempotency_key ? String(r.idempotency_key) : undefined,
    collectedAt: r.collected_at ? String(r.collected_at) : undefined,
    collectedBy: r.collected_by ? String(r.collected_by) : undefined,
    collectionMethodNote: r.collection_method_note ? String(r.collection_method_note) : undefined,
    refundStatus: (r.refund_status as RefundStatus) || 'None',
    refundId: r.refund_id ? String(r.refund_id) : undefined,
    refundAmountInr: typeof r.refund_amount_inr === 'number' ? r.refund_amount_inr : undefined,
    refundRequestedAt: r.refund_requested_at ? String(r.refund_requested_at) : undefined,
    refundConfirmedAt: r.refund_confirmed_at ? String(r.refund_confirmed_at) : undefined,
    refundFailureReason: r.refund_failure_reason ? String(r.refund_failure_reason) : undefined,
    routeTransferId: r.route_transfer_id ? String(r.route_transfer_id) : undefined,
    settlementStatus:
      (r.settlement_status as SettlementStatus) ||
      (method === 'clinic' ? 'Settled' : 'Pending Onboarding'),
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

function mapSubscriptionPlanRow(r: Record<string, unknown>): SubscriptionPlan {
  return {
    id: String(r.id || ''),
    code: (r.code as SubscriptionPlan['code']) || 'small_clinic',
    name: String(r.name || ''),
    priceInr: Number(r.price_inr || 0),
    billingCycle: (r.billing_cycle as 'monthly' | 'yearly') || 'monthly',
    eligibleClinicType: (r.eligible_clinic_type as ClinicType) || 'Small Clinic',
    requiresReceptionist:
      typeof r.requires_receptionist === 'boolean' ? r.requires_receptionist : undefined,
    description: String(r.description || ''),
    features: Array.isArray(r.features) ? r.features.map((f) => String(f)) : [],
    active: r.active !== false,
  };
}

function mapSubscriptionRow(r: Record<string, unknown>): ClinicSubscription {
  const created = String(r.created_at || new Date().toISOString());
  return {
    id: String(r.id || ''),
    clinicId: String(r.clinic_id || ''),
    planId: String(r.plan_id || ''),
    planName: String(r.plan_name || ''),
    amountInr: Number(r.amount_inr || 0),
    billingCycle: (r.billing_cycle as 'monthly' | 'yearly') || 'monthly',
    status: (r.status as SubscriptionStatus) || 'Active',
    autoRenew: Boolean(r.auto_renew),
    consentAccepted:
      typeof r.consent_accepted === 'boolean' ? r.consent_accepted : Boolean(r.auto_renew),
    adminApproved:
      typeof r.admin_approved === 'boolean' ? r.admin_approved : r.status === 'Active',
    mode: (r.mode as PaymentMode) || 'demo',
    startedAt: r.started_at ? String(r.started_at) : created,
    currentPeriodEnd: r.current_period_end ? String(r.current_period_end) : created,
    nextRenewalDate: r.next_renewal_date ? String(r.next_renewal_date) : undefined,
    cancelledAt: r.cancelled_at ? String(r.cancelled_at) : undefined,
    lastFailureReason: r.last_failure_reason ? String(r.last_failure_reason) : undefined,
    paymentHistory: Array.isArray(r.payment_history)
      ? (r.payment_history as ClinicSubscription['paymentHistory'])
      : [],
  };
}

export async function checkSupabaseStatus(): Promise<boolean> {
  try {
    const res = await fetch('/api/supabase/status');
    if (!res.ok) return false;
    const data = (await res.json()) as { configured?: boolean; schemaReady?: boolean };
    return Boolean(data.configured && data.schemaReady !== false);
  } catch {
    return false;
  }
}

export async function fetchSupabasePublicCatalog(): Promise<
  (PublicCatalogData & { subscriptionPlans?: SubscriptionPlan[] }) | null
> {
  const res = await fetch('/api/supabase/catalog');
  if (res.status === 503) return null;
  if (!res.ok) throw new Error('Unable to load clinic directory from Supabase.');
  const data = (await res.json()) as {
    settings?: Record<string, unknown> | null;
    clinics?: Record<string, unknown>[];
    doctors?: Record<string, unknown>[];
    subscriptionPlans?: Record<string, unknown>[];
  };

  const s = data.settings;
  const settingsPatch: Partial<SiteSettings> | null = s
    ? {
        name: s.name ? String(s.name) : undefined,
        heroHeading: s.hero_heading ? String(s.hero_heading) : undefined,
        heroDescription: s.hero_description ? String(s.hero_description) : undefined,
        palette: s.palette as SiteSettings['palette'],
        primaryColor: s.primary_color ? String(s.primary_color) : undefined,
        secondaryColor: s.secondary_color ? String(s.secondary_color) : undefined,
        accentColor: s.accent_color ? String(s.accent_color) : undefined,
        backgroundColor: s.background_color ? String(s.background_color) : undefined,
        featuredClinicIds: Array.isArray(s.featured_clinic_ids)
          ? s.featured_clinic_ids.map((x) => String(x))
          : undefined,
        featuredDoctorIds: Array.isArray(s.featured_doctor_ids)
          ? s.featured_doctor_ids.map((x) => String(x))
          : undefined,
        contactInfo:
          s.contact_info && typeof s.contact_info === 'object'
            ? (s.contact_info as ContactInfo)
            : undefined,
        contact: typeof s.contact === 'boolean' ? s.contact : undefined,
        availability: typeof s.availability === 'boolean' ? s.availability : undefined,
      }
    : null;

  return {
    clinics: (data.clinics || []).map(mapClinicRow),
    doctors: (data.doctors || []).map(mapDoctorRow),
    settingsPatch,
    subscriptionPlans: (data.subscriptionPlans || []).map(mapSubscriptionPlanRow),
  };
}

export async function syncSupabaseAccount(viewerUid: string): Promise<{
  profile: CloudUserProfile;
  isAdmin: boolean;
  data: UserCloudData;
  doctors: Doctor[];
  users: Account[];
  subscriptionPlans: SubscriptionPlan[];
} | null> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/me/sync', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
  });
  if (res.status === 503) return null;
  if (!res.ok) throw new Error('Unable to synchronize account with Supabase.');

  const json = (await res.json()) as {
    profile: Record<string, unknown>;
    isAdmin: boolean;
    staffMemberships: Record<string, unknown>[];
    ownedClinics: Record<string, unknown>[];
    doctors?: Record<string, unknown>[];
    users?: Record<string, unknown>[];
    appointments: Record<string, unknown>[];
    notifications: Record<string, unknown>[];
    payments: Record<string, unknown>[];
    subscriptions: Record<string, unknown>[];
    subscriptionPlans?: Record<string, unknown>[];
  };

  const profile: CloudUserProfile = {
    uid: String(json.profile.uid || viewerUid),
    name: String(json.profile.name || 'Patient'),
    email: String(json.profile.email || ''),
    phone: json.profile.phone ? String(json.profile.phone) : undefined,
    age: json.profile.age ? String(json.profile.age) : undefined,
    gender: json.profile.gender ? String(json.profile.gender) : undefined,
    role: (json.profile.role as Role) || 'Patient',
    active: json.profile.active !== false,
  };

  const staffMemberships: CloudStaffMembership[] = (json.staffMemberships || []).map((s) => ({
    uid: String(s.uid || ''),
    clinicId: String(s.clinic_id || ''),
    role: (s.role as CloudStaffMembership['role']) || 'Doctor',
    doctorId: s.doctor_id ? String(s.doctor_id) : undefined,
    name: String(s.name || ''),
    active: s.active !== false,
  }));

  const users: Account[] = (json.users || []).map((u) => ({
    id: String(u.uid || ''),
    name: String(u.name || ''),
    role: (u.role as Role) || 'Patient',
    email: u.email ? String(u.email) : undefined,
    phone: u.phone ? String(u.phone) : undefined,
    age: u.age ? String(u.age) : undefined,
    gender: u.gender ? String(u.gender) : undefined,
    active: u.active !== false,
  }));

  return {
    profile,
    isAdmin: Boolean(json.isAdmin),
    data: {
      staffMemberships,
      ownedClinics: (json.ownedClinics || []).map(mapClinicRow),
      appointments: (json.appointments || []).map(mapAppointmentRow),
      notifications: (json.notifications || []).map((n) => mapNotificationRow(n, viewerUid)),
      payments: (json.payments || []).map(mapPaymentRow),
      subscriptions: (json.subscriptions || []).map(mapSubscriptionRow),
    },
    doctors: (json.doctors || []).map(mapDoctorRow),
    users,
    subscriptionPlans: (json.subscriptionPlans || []).map(mapSubscriptionPlanRow),
  };
}

export async function updateSupabaseProfile(fields: {
  name: string;
  phone?: string;
  age?: string;
  gender?: string;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/me/profile', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(fields),
  });
  if (!res.ok) throw new Error('Unable to update profile in Supabase.');
}

export async function createSupabaseClinic(params: {
  clinic: Clinic;
  ownerName: string;
  optionalDoctor?: Doctor;
  optionalSubscription?: ClinicSubscription;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/clinics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Unable to save clinic to Supabase.');
}

export async function updateSupabaseClinic(clinic: Clinic): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/clinics/${encodeURIComponent(clinic.id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(clinic),
  });
  if (!res.ok) throw new Error('Unable to update clinic in Supabase.');
}

export async function toggleSupabaseClinicActive(clinicId: string, active: boolean): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/clinics/${encodeURIComponent(clinicId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ active }),
  });
  if (!res.ok) throw new Error('Unable to update clinic active status in Supabase.');
}

export async function updateSupabaseClinicPaymentSetup(
  clinicId: string,
  patch: Partial<ClinicPaymentSetup>
): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/clinics/${encodeURIComponent(clinicId)}/payment-setup`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(patch),
  });
  if (!res.ok) throw new Error('Unable to update clinic payment setup in Supabase.');
}

export async function assignSupabaseClinicStaff(params: {
  clinicId: string;
  id?: string;
  name: string;
  email: string;
  role: 'Hospital Admin' | 'Receptionist' | 'Doctor';
  doctorId?: string;
  phone?: string;
  active?: boolean;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/clinics/${encodeURIComponent(params.clinicId)}/staff`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Unable to assign clinic staff in Supabase.');
}

export async function saveSupabaseDoctor(doctor: Doctor, isNew: boolean): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(
    isNew ? '/api/supabase/doctors' : `/api/supabase/doctors/${encodeURIComponent(doctor.id)}`,
    {
      method: isNew ? 'POST' : 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(doctor),
    }
  );
  if (!res.ok) throw new Error('Unable to save doctor in Supabase.');
}

export async function toggleSupabaseDoctorActive(doctorId: string, active: boolean): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/doctors/${encodeURIComponent(doctorId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify({ active }),
  });
  if (!res.ok) throw new Error('Unable to update doctor status in Supabase.');
}

export async function updateSupabaseDoctorAvailability(params: {
  doctorId: string;
  days: string;
  hours: string;
  today: boolean;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/doctors/${encodeURIComponent(params.doctorId)}/availability`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Unable to update doctor availability in Supabase.');
}

export async function createSupabaseAppointment(params: {
  appointment: Appointment;
  payment?: PaymentRecord | null;
  notification?: ClinicNotification;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/appointments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Unable to save appointment in Supabase.');
}

export async function updateSupabaseAppointmentStatus(params: {
  appointmentId: string;
  status: AppointmentStatus;
  actor?: string;
  token?: number;
  cancellationReason?: string;
  adminNote?: string;
  paymentStatus?: PaymentStatus;
  slotExpiredProcessed?: boolean;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(
    `/api/supabase/appointments/${encodeURIComponent(params.appointmentId)}/status`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(params),
    }
  );
  if (!res.ok) throw new Error('Unable to update appointment status in Supabase.');
}

export async function recordSupabasePayment(payment: PaymentRecord): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/payments', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(payment),
  });
  if (!res.ok) throw new Error('Unable to record payment in Supabase.');
}

export async function updateSupabaseRefundStatus(params: {
  paymentId: string;
  refundStatus: 'Refund Pending' | 'Refunded' | 'Failed';
  refundId?: string;
  refundFailureReason?: string;
}): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/payments/${encodeURIComponent(params.paymentId)}/refund`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(params),
  });
  if (!res.ok) throw new Error('Unable to update refund status in Supabase.');
}

export async function saveSupabaseSubscriptionPlan(plan: SubscriptionPlan): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(`/api/supabase/subscription-plans/${encodeURIComponent(plan.id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(plan),
  });
  if (!res.ok) throw new Error('Unable to save subscription plan in Supabase.');
}

export async function saveSupabaseSubscription(subscription: ClinicSubscription): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(
    `/api/supabase/subscriptions/${encodeURIComponent(subscription.clinicId)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(subscription),
    }
  );
  if (!res.ok) throw new Error('Unable to save clinic subscription in Supabase.');
}

export async function markSupabaseNotificationRead(notificationId: string): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch(
    `/api/supabase/notifications/${encodeURIComponent(notificationId)}/read`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...headers },
    }
  );
  if (!res.ok) throw new Error('Unable to mark notification read in Supabase.');
}

export async function updateSupabaseSettings(settings: SiteSettings): Promise<void> {
  const headers = await getBearerHeader();
  const res = await fetch('/api/supabase/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: JSON.stringify(settings),
  });
  if (!res.ok) throw new Error('Unable to save site settings in Supabase.');
}
