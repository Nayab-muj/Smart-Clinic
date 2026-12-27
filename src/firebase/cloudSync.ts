import { User } from 'firebase/auth';
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  Appointment,
  AppointmentStatus,
  Clinic,
  ClinicNotification,
  ClinicSubscription,
  ClinicType,
  Doctor,
  NotificationCategory,
  PaymentMethod,
  PaymentMode,
  PaymentRecord,
  PaymentStatus,
  RefundStatus,
  Role,
  SiteSettings,
  SubscriptionStatus,
} from '../types/clinic';
import { db, handleFirestoreError, OperationType, RUNTIME_ADMIN_EMAIL } from './client';

export interface CloudUserProfile {
  uid: string;
  name: string;
  email: string;
  phone?: string;
  age?: string;
  gender?: string;
  role: Role;
  active: boolean;
}

export interface CloudStaffMembership {
  uid: string;
  clinicId: string;
  role: 'Hospital Admin' | 'Receptionist' | 'Doctor';
  doctorId?: string;
  name: string;
  active: boolean;
}

export interface CloudClinicRecord extends Clinic {
  ownerUid: string;
}

export interface CloudDoctorRecord extends Doctor {
  userUid?: string;
}

export interface PublicCatalogData {
  clinics: CloudClinicRecord[];
  doctors: CloudDoctorRecord[];
  settingsPatch: Partial<SiteSettings> | null;
}

export interface UserCloudData {
  staffMemberships: CloudStaffMembership[];
  ownedClinics: CloudClinicRecord[];
  appointments: Appointment[];
  notifications: ClinicNotification[];
  payments: PaymentRecord[];
  subscriptions: ClinicSubscription[];
}

function sanitizeId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || `${fallbackPrefix}-${Date.now().toString(36)}`;
}

function clip(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function optionalClip(val: string | undefined, maxLen: number): string | undefined {
  const trimmed = (val || '').trim().slice(0, maxLen);
  return trimmed ? trimmed : undefined;
}

function safeHex(val: string | undefined, fallback: string): string {
  return val && /^#[0-9a-fA-F]{6}$/.test(val) ? val : fallback;
}

function safeDateStr(val: string | undefined): string {
  if (val && /^\d{4}-\d{2}-\d{2}$/.test(val)) return val;
  return new Date().toISOString().slice(0, 10);
}

function safeTimeStr(val: string | undefined): string {
  if (val && /^\d{2}:\d{2}$/.test(val)) return val;
  return '09:00';
}

function tsToIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function omitUndefined<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export async function ensureUserProfile(
  user: User
): Promise<{ profile: CloudUserProfile; isAdmin: boolean }> {
  const uid = sanitizeId(user.uid, 'user');
  const userPath = `users/${uid}`;
  let profile: CloudUserProfile;

  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (snap.exists()) {
      const data = snap.data();
      profile = {
        uid: String(data.uid || uid),
        name: String(data.name || user.displayName || 'Smart Clinic User'),
        email: String(data.email || user.email || ''),
        phone: data.phone ? String(data.phone) : undefined,
        age: data.age ? String(data.age) : undefined,
        gender: data.gender ? String(data.gender) : undefined,
        role: (data.role as Role) || 'Patient',
        active: data.active !== false,
      };
    } else {
      const name = clip(user.displayName || user.email?.split('@')[0] || 'Patient', 120);
      const email = clip(user.email || `${uid}@users.local`, 180);
      const payload = {
        uid,
        name: name.length >= 1 ? name : 'Patient',
        email: email.length >= 3 ? email : `${uid}@users.local`,
        role: 'Patient' as Role,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'users', uid), payload);
      profile = {
        uid,
        name: payload.name,
        email: payload.email,
        role: 'Patient',
        active: true,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  let isAdmin =
    Boolean(user.emailVerified) &&
    user.email?.toLowerCase() === RUNTIME_ADMIN_EMAIL.toLowerCase();

  if (!isAdmin && user.emailVerified) {
    try {
      const adminDoc = await getDoc(doc(db, 'admins', uid));
      if (adminDoc.exists()) {
        isAdmin = true;
      }
    } catch {
      // Non-admins receive permission-denied or missing doc; treat safely as false
      isAdmin = false;
    }
  }

  if (isAdmin) {
    profile = { ...profile, role: 'Admin' };
  }

  return { profile, isAdmin };
}

export async function updateCloudUserProfile(
  uid: string,
  fields: { name: string; phone?: string; age?: string; gender?: string }
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const path = `users/${safeUid}`;
  try {
    const payload = omitUndefined({
      name: clip(fields.name, 120) || 'Patient',
      phone: optionalClip(fields.phone, 30),
      age: optionalClip(fields.age, 10),
      gender: optionalClip(fields.gender, 24),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', safeUid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function loadPublicCatalog(): Promise<PublicCatalogData> {
  const clinics: CloudClinicRecord[] = [];
  const doctors: CloudDoctorRecord[] = [];
  let settingsPatch: Partial<SiteSettings> | null = null;

  try {
    const settingsSnap = await getDoc(doc(db, 'public_settings', 'site'));
    if (settingsSnap.exists()) {
      const d = settingsSnap.data();
      settingsPatch = {
        name: d.name ? String(d.name) : undefined,
        heroHeading: d.heroHeading ? String(d.heroHeading) : undefined,
        heroDescription: d.heroDescription ? String(d.heroDescription) : undefined,
        palette: d.palette as SiteSettings['palette'],
        primaryColor: d.primaryColor ? String(d.primaryColor) : undefined,
        secondaryColor: d.secondaryColor ? String(d.secondaryColor) : undefined,
        accentColor: d.accentColor ? String(d.accentColor) : undefined,
        backgroundColor: d.backgroundColor ? String(d.backgroundColor) : undefined,
        contact: typeof d.contact === 'boolean' ? d.contact : undefined,
        availability: typeof d.availability === 'boolean' ? d.availability : undefined,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'public_settings/site');
  }

  try {
    const q = query(collection(db, 'clinics'), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      clinics.push({
        id: String(d.id || docSnap.id),
        ownerUid: String(d.ownerUid || ''),
        name: String(d.name || ''),
        type: (d.type as ClinicType) || 'Small Clinic',
        city: String(d.city || ''),
        area: d.area ? String(d.area) : undefined,
        address: String(d.address || ''),
        specialty: String(d.specialty || 'General Medicine'),
        timings: String(d.timings || ''),
        status: (d.status as Clinic['status']) || 'Open',
        receptionist: Boolean(d.receptionist),
        phone: d.phone ? String(d.phone) : undefined,
        whatsappPhone: d.whatsappPhone ? String(d.whatsappPhone) : undefined,
        email: d.email ? String(d.email) : undefined,
        desc: String(d.desc || ''),
        active: d.active !== false,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clinics');
  }

  try {
    const q = query(collection(db, 'doctors'), where('active', '==', true), limit(50));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      doctors.push({
        id: String(d.id || docSnap.id),
        clinicId: String(d.clinicId || ''),
        userUid: d.userUid ? String(d.userUid) : undefined,
        name: String(d.name || ''),
        specialty: String(d.specialty || 'General Medicine'),
        qualification: String(d.qualification || 'MBBS'),
        experience: String(d.experience || '5 years'),
        reg: String(d.reg || ''),
        languages: String(d.languages || 'English'),
        fee: String(d.fee || '₹500'),
        days: String(d.days || 'Mon–Sat'),
        hours: String(d.hours || '9:00 AM–1:00 PM'),
        intro: String(d.intro || ''),
        city: String(d.city || ''),
        gender: d.gender as Doctor['gender'],
        today: Boolean(d.today),
        active: d.active !== false,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'doctors');
  }

  return { clinics, doctors, settingsPatch };
}

function mapDocToAppointment(id: string, d: Record<string, unknown>): Appointment {
  return {
    id: String(d.id || id),
    patientId: String(d.patientUid || ''),
    patientName: String(d.patientName || ''),
    age: String(d.age || ''),
    gender: String(d.gender || 'Other'),
    mobile: String(d.mobile || ''),
    doctorId: String(d.doctorId || ''),
    clinicId: String(d.clinicId || ''),
    date: String(d.date || ''),
    time: String(d.time || ''),
    visitType: String(d.visitType || 'In-clinic Consultation'),
    reason: d.reason ? String(d.reason) : undefined,
    status: (d.status as AppointmentStatus) || 'Pending',
    token: Number(d.token || 0),
    route: (d.route as Appointment['route']) || 'Doctor',
    created: tsToIso(d.createdAt),
    walkIn: d.bookingSource === 'walk_in',
    bookingSource: (d.bookingSource as 'online' | 'walk_in') || 'online',
    feeInr: Number(d.feeInr || 0),
    paymentStatus: (d.paymentStatus as PaymentStatus) || 'Unpaid',
    paymentMethod: (d.paymentMethod as PaymentMethod) || 'clinic',
    paymentId: d.paymentId ? String(d.paymentId) : undefined,
    cancellationReason: d.cancellationReason ? String(d.cancellationReason) : undefined,
    adminNote: d.adminNote ? String(d.adminNote) : undefined,
  };
}

function mapDocToNotification(
  id: string,
  d: Record<string, unknown>,
  viewerUid: string
): ClinicNotification {
  return {
    id: String(d.id || id),
    category: (d.category as NotificationCategory) || 'booking',
    title: String(d.title || ''),
    message: String(d.message || ''),
    createdAt: tsToIso(d.createdAt),
    readBy: d.read ? [viewerUid] : [],
    targetRoles: ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'],
    clinicId: d.clinicId ? String(d.clinicId) : undefined,
    patientId: d.recipientUid ? String(d.recipientUid) : undefined,
    appointmentId: d.appointmentId ? String(d.appointmentId) : undefined,
  };
}

function mapDocToPayment(id: string, d: Record<string, unknown>): PaymentRecord {
  const method = (d.method as PaymentMethod) || 'clinic';
  return {
    id: String(d.id || id),
    appointmentId: String(d.appointmentId || ''),
    clinicId: String(d.clinicId || ''),
    doctorId: '',
    patientId: String(d.patientUid || ''),
    patientName: '',
    amountInr: Number(d.amountInr || 0),
    method,
    provider: method === 'razorpay' ? 'Razorpay' : 'Clinic Desk',
    mode: (d.mode as PaymentMode) || 'demo',
    status: (d.status as PaymentStatus) || 'Unpaid',
    orderId: d.orderId ? String(d.orderId) : undefined,
    providerPaymentId: d.providerPaymentId ? String(d.providerPaymentId) : undefined,
    refundStatus: (d.refundStatus as RefundStatus) || 'None',
    refundId: d.refundId ? String(d.refundId) : undefined,
    refundAmountInr: typeof d.refundAmountInr === 'number' ? d.refundAmountInr : undefined,
    settlementStatus: method === 'clinic' ? 'Settled' : 'Pending Onboarding',
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapDocToSubscription(id: string, d: Record<string, unknown>): ClinicSubscription {
  const created = tsToIso(d.createdAt);
  return {
    id: String(d.id || id),
    clinicId: String(d.clinicId || ''),
    planId: String(d.planId || ''),
    planName: String(d.planName || ''),
    amountInr: Number(d.amountInr || 0),
    billingCycle: (d.billingCycle as 'monthly' | 'yearly') || 'monthly',
    status: (d.status as SubscriptionStatus) || 'Active',
    autoRenew: Boolean(d.autoRenew),
    consentAccepted: Boolean(d.autoRenew),
    adminApproved: d.status === 'Active',
    mode: (d.mode as PaymentMode) || 'demo',
    startedAt: created,
    currentPeriodEnd: created,
    paymentHistory: [],
  };
}

export async function loadUserCloudData(uid: string, isAdmin: boolean): Promise<UserCloudData> {
  const safeUid = sanitizeId(uid, 'user');
  const staffMemberships: CloudStaffMembership[] = [];
  const ownedClinics: CloudClinicRecord[] = [];
  const apptMap = new Map<string, Appointment>();
  const notifMap = new Map<string, ClinicNotification>();
  const payMap = new Map<string, PaymentRecord>();
  const subMap = new Map<string, ClinicSubscription>();

  // 1. Discover staff memberships via collectionGroup('staff')
  try {
    const q = isAdmin
      ? query(collectionGroup(db, 'staff'), limit(50))
      : query(collectionGroup(db, 'staff'), where('uid', '==', safeUid), limit(25));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      if (d.active !== false) {
        staffMemberships.push({
          uid: String(d.uid || docSnap.id),
          clinicId: String(d.clinicId || ''),
          role: (d.role as CloudStaffMembership['role']) || 'Doctor',
          doctorId: d.doctorId ? String(d.doctorId) : undefined,
          name: String(d.name || ''),
          active: true,
        });
      }
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff');
  }

  // 2. Discover clinics owned by user (or all for admin)
  try {
    const q = isAdmin
      ? query(collection(db, 'clinics'), limit(50))
      : query(collection(db, 'clinics'), where('ownerUid', '==', safeUid), limit(25));
    const snap = await getDocs(q);
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      ownedClinics.push({
        id: String(d.id || docSnap.id),
        ownerUid: String(d.ownerUid || ''),
        name: String(d.name || ''),
        type: (d.type as ClinicType) || 'Small Clinic',
        city: String(d.city || ''),
        area: d.area ? String(d.area) : undefined,
        address: String(d.address || ''),
        specialty: String(d.specialty || 'General Medicine'),
        timings: String(d.timings || ''),
        status: (d.status as Clinic['status']) || 'Open',
        receptionist: Boolean(d.receptionist),
        phone: d.phone ? String(d.phone) : undefined,
        whatsappPhone: d.whatsappPhone ? String(d.whatsappPhone) : undefined,
        email: d.email ? String(d.email) : undefined,
        desc: String(d.desc || ''),
        active: d.active !== false,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'clinics');
  }

  const memberClinicIds = Array.from(
    new Set([
      ...ownedClinics.map((c) => c.id),
      ...staffMemberships.map((s) => s.clinicId).filter(Boolean),
    ])
  ).slice(0, 5);
  const ownedClinicIds = Array.from(new Set(ownedClinics.map((c) => c.id))).slice(0, 5);

  // 3. Appointments
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'appointments'), limit(100)));
      snap.forEach((s) => apptMap.set(s.id, mapDocToAppointment(s.id, s.data())));
    } else {
      const mySnap = await getDocs(
        query(collection(db, 'appointments'), where('patientUid', '==', safeUid), limit(50))
      );
      mySnap.forEach((s) => apptMap.set(s.id, mapDocToAppointment(s.id, s.data())));
      for (const clinicId of memberClinicIds) {
        const cSnap = await getDocs(
          query(collection(db, 'appointments'), where('clinicId', '==', clinicId), limit(50))
        );
        cSnap.forEach((s) => apptMap.set(s.id, mapDocToAppointment(s.id, s.data())));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'appointments');
  }

  // 4. Notifications
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'notifications'), limit(100)));
      snap.forEach((s) => notifMap.set(s.id, mapDocToNotification(s.id, s.data(), safeUid)));
    } else {
      const mySnap = await getDocs(
        query(collection(db, 'notifications'), where('recipientUid', '==', safeUid), limit(50))
      );
      mySnap.forEach((s) => notifMap.set(s.id, mapDocToNotification(s.id, s.data(), safeUid)));
      for (const clinicId of memberClinicIds) {
        const cSnap = await getDocs(
          query(collection(db, 'notifications'), where('clinicId', '==', clinicId), limit(30))
        );
        cSnap.forEach((s) => notifMap.set(s.id, mapDocToNotification(s.id, s.data(), safeUid)));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'notifications');
  }

  // 5. Payments
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'payments'), limit(100)));
      snap.forEach((s) => payMap.set(s.id, mapDocToPayment(s.id, s.data())));
    } else {
      const mySnap = await getDocs(
        query(collection(db, 'payments'), where('patientUid', '==', safeUid), limit(50))
      );
      mySnap.forEach((s) => payMap.set(s.id, mapDocToPayment(s.id, s.data())));
      for (const clinicId of ownedClinicIds) {
        const cSnap = await getDocs(
          query(collection(db, 'payments'), where('clinicId', '==', clinicId), limit(50))
        );
        cSnap.forEach((s) => payMap.set(s.id, mapDocToPayment(s.id, s.data())));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'payments');
  }

  // 6. Subscriptions
  try {
    if (isAdmin) {
      const snap = await getDocs(query(collection(db, 'subscriptions'), limit(100)));
      snap.forEach((s) => subMap.set(s.id, mapDocToSubscription(s.id, s.data())));
    } else {
      for (const clinicId of ownedClinicIds) {
        const cSnap = await getDocs(
          query(collection(db, 'subscriptions'), where('clinicId', '==', clinicId), limit(10))
        );
        cSnap.forEach((s) => subMap.set(s.id, mapDocToSubscription(s.id, s.data())));
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subscriptions');
  }

  return {
    staffMemberships,
    ownedClinics,
    appointments: Array.from(apptMap.values()),
    notifications: Array.from(notifMap.values()),
    payments: Array.from(payMap.values()),
    subscriptions: Array.from(subMap.values()),
  };
}

export async function createCloudClinicWithStaff(params: {
  ownerUid: string;
  ownerName: string;
  clinic: Clinic;
  optionalDoctor?: Doctor;
  optionalSubscription?: ClinicSubscription;
}): Promise<void> {
  const safeOwnerUid = sanitizeId(params.ownerUid, 'owner');
  const safeClinicId = sanitizeId(params.clinic.id, 'clinic');
  const path = `clinics/${safeClinicId}`;

  try {
    const batch = writeBatch(db);

    const clinicPayload = omitUndefined({
      id: safeClinicId,
      ownerUid: safeOwnerUid,
      name: clip(params.clinic.name, 140) || 'Clinic',
      type: params.clinic.type,
      city: clip(params.clinic.city, 80) || 'Bengaluru',
      area: optionalClip(params.clinic.area, 80),
      address: clip(params.clinic.address, 260) || 'Main Street',
      specialty: clip(params.clinic.specialty, 80) || 'General Medicine',
      timings: clip(params.clinic.timings, 120) || 'Mon–Sat, 9:00 AM–6:00 PM',
      status: params.clinic.status || 'Open',
      receptionist: Boolean(params.clinic.receptionist),
      phone: optionalClip(params.clinic.phone, 40),
      whatsappPhone: optionalClip(params.clinic.whatsappPhone, 40),
      email: optionalClip(params.clinic.email, 180),
      desc: optionalClip(params.clinic.desc, 600),
      active: params.clinic.active !== false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'clinics', safeClinicId), clinicPayload);

    const staffPayload = {
      uid: safeOwnerUid,
      clinicId: safeClinicId,
      role: 'Hospital Admin',
      name: clip(params.ownerName, 120) || 'Clinic Head',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    batch.set(doc(db, 'clinics', safeClinicId, 'staff', safeOwnerUid), staffPayload);

    if (params.optionalDoctor) {
      const safeDocId = sanitizeId(params.optionalDoctor.id, 'doc');
      const doctorPayload = omitUndefined({
        id: safeDocId,
        clinicId: safeClinicId,
        name: clip(params.optionalDoctor.name, 120) || 'Doctor',
        specialty: clip(params.optionalDoctor.specialty, 80) || 'General Medicine',
        qualification: optionalClip(params.optionalDoctor.qualification, 140),
        experience: optionalClip(params.optionalDoctor.experience, 40),
        reg: optionalClip(params.optionalDoctor.reg, 60),
        languages: optionalClip(params.optionalDoctor.languages, 120),
        fee: clip(params.optionalDoctor.fee, 30) || '₹500',
        days: clip(params.optionalDoctor.days, 80) || 'Mon–Sat',
        hours: clip(params.optionalDoctor.hours, 80) || '9:00 AM–1:00 PM',
        intro: optionalClip(params.optionalDoctor.intro, 600),
        city: clip(params.optionalDoctor.city, 80) || 'Bengaluru',
        gender: params.optionalDoctor.gender,
        today: Boolean(params.optionalDoctor.today),
        active: params.optionalDoctor.active !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'doctors', safeDocId), doctorPayload);
    }

    await batch.commit();

    if (params.optionalSubscription) {
      const safeSubId = sanitizeId(params.optionalSubscription.id, 'sub');
      const subPayload = {
        id: safeSubId,
        clinicId: safeClinicId,
        planId: clip(params.optionalSubscription.planId, 80) || 'plan_small',
        planName: clip(params.optionalSubscription.planName, 120) || 'Clinic Plan',
        amountInr: Math.max(0, Math.min(500000, Number(params.optionalSubscription.amountInr) || 0)),
        billingCycle: params.optionalSubscription.billingCycle,
        status: params.optionalSubscription.status,
        autoRenew: Boolean(params.optionalSubscription.autoRenew),
        mode: params.optionalSubscription.mode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'subscriptions', safeSubId), subPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudClinic(clinic: Clinic): Promise<void> {
  const safeId = sanitizeId(clinic.id, 'clinic');
  const path = `clinics/${safeId}`;
  try {
    const payload = omitUndefined({
      name: clip(clinic.name, 140) || 'Clinic',
      type: clinic.type,
      city: clip(clinic.city, 80) || 'Bengaluru',
      area: optionalClip(clinic.area, 80),
      address: clip(clinic.address, 260) || 'Main Street',
      specialty: clip(clinic.specialty, 80) || 'General Medicine',
      timings: clip(clinic.timings, 120) || 'Mon–Sat',
      status: clinic.status || 'Open',
      receptionist: Boolean(clinic.receptionist),
      phone: optionalClip(clinic.phone, 40),
      whatsappPhone: optionalClip(clinic.whatsappPhone, 40),
      email: optionalClip(clinic.email, 180),
      desc: optionalClip(clinic.desc, 600),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'clinics', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function saveCloudDoctor(doctor: Doctor, isNew: boolean): Promise<void> {
  const safeId = sanitizeId(doctor.id, 'doc');
  const safeClinicId = sanitizeId(doctor.clinicId, 'clinic');
  const path = `doctors/${safeId}`;
  try {
    if (isNew) {
      const payload = omitUndefined({
        id: safeId,
        clinicId: safeClinicId,
        name: clip(doctor.name, 120) || 'Doctor',
        specialty: clip(doctor.specialty, 80) || 'General Medicine',
        qualification: optionalClip(doctor.qualification, 140),
        experience: optionalClip(doctor.experience, 40),
        reg: optionalClip(doctor.reg, 60),
        languages: optionalClip(doctor.languages, 120),
        fee: clip(doctor.fee, 30) || '₹500',
        days: clip(doctor.days, 80) || 'Mon–Sat',
        hours: clip(doctor.hours, 80) || '9:00 AM–1:00 PM',
        intro: optionalClip(doctor.intro, 600),
        city: clip(doctor.city, 80) || 'Bengaluru',
        gender: doctor.gender,
        today: Boolean(doctor.today),
        active: doctor.active !== false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'doctors', safeId), payload);
    } else {
      const payload = omitUndefined({
        name: clip(doctor.name, 120) || 'Doctor',
        specialty: clip(doctor.specialty, 80) || 'General Medicine',
        qualification: optionalClip(doctor.qualification, 140),
        experience: optionalClip(doctor.experience, 40),
        reg: optionalClip(doctor.reg, 60),
        languages: optionalClip(doctor.languages, 120),
        fee: clip(doctor.fee, 30) || '₹500',
        days: clip(doctor.days, 80) || 'Mon–Sat',
        hours: clip(doctor.hours, 80) || '9:00 AM–1:00 PM',
        intro: optionalClip(doctor.intro, 600),
        city: clip(doctor.city, 80) || 'Bengaluru',
        gender: doctor.gender,
        today: Boolean(doctor.today),
        active: doctor.active !== false,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'doctors', safeId), payload);
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function createCloudAppointmentWithPayment(params: {
  appointment: Appointment;
  patientUid: string;
  payment?: PaymentRecord | null;
  notification?: ClinicNotification;
}): Promise<void> {
  const safeApptId = sanitizeId(params.appointment.id, 'SC');
  const safePatientUid = sanitizeId(params.patientUid, 'patient');
  const safeClinicId = sanitizeId(params.appointment.clinicId, 'clinic');
  const safeDoctorId = sanitizeId(params.appointment.doctorId, 'doc');
  const path = `appointments/${safeApptId}`;

  try {
    const batch = writeBatch(db);
    const apptPayload = omitUndefined({
      id: safeApptId,
      patientUid: safePatientUid,
      patientName: clip(params.appointment.patientName, 120) || 'Patient',
      age: optionalClip(params.appointment.age, 10),
      gender: optionalClip(params.appointment.gender, 24),
      mobile: optionalClip(params.appointment.mobile, 30),
      doctorId: safeDoctorId,
      clinicId: safeClinicId,
      date: safeDateStr(params.appointment.date),
      time: safeTimeStr(params.appointment.time),
      visitType: clip(params.appointment.visitType, 60) || 'In-clinic Consultation',
      reason: optionalClip(params.appointment.reason, 400),
      status: params.appointment.status,
      token: Math.max(0, Math.min(9999, Math.round(Number(params.appointment.token) || 0))),
      route: params.appointment.route,
      bookingSource: params.appointment.bookingSource || 'online',
      feeInr: Math.max(0, Math.min(500000, Math.round(Number(params.appointment.feeInr) || 0))),
      paymentStatus: params.appointment.paymentStatus || 'Unpaid',
      paymentMethod: params.appointment.paymentMethod || 'clinic',
      paymentId: optionalClip(params.appointment.paymentId, 128),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'appointments', safeApptId), apptPayload);

    if (params.notification) {
      const safeNotifId = sanitizeId(params.notification.id, 'notif');
      const notifPayload = omitUndefined({
        id: safeNotifId,
        senderUid: safePatientUid,
        recipientUid: safePatientUid,
        clinicId: safeClinicId,
        appointmentId: safeApptId,
        category: params.notification.category,
        title: clip(params.notification.title, 140) || 'Appointment update',
        message: clip(params.notification.message, 500) || 'Appointment updated.',
        read: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', safeNotifId), notifPayload);
    }

    await batch.commit();

    if (params.payment && params.payment.amountInr > 0) {
      const safePayId = sanitizeId(params.payment.id, 'PAY');
      const payPayload = omitUndefined({
        id: safePayId,
        appointmentId: safeApptId,
        clinicId: safeClinicId,
        patientUid: safePatientUid,
        amountInr: Math.max(1, Math.min(500000, Math.round(params.payment.amountInr))),
        method: params.payment.method,
        mode: params.payment.mode,
        status: params.payment.status,
        refundStatus: 'None',
        orderId: optionalClip(params.payment.orderId, 128),
        providerPaymentId: optionalClip(params.payment.providerPaymentId, 128),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'payments', safePayId), payPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function updateCloudAppointmentStatus(params: {
  appointmentId: string;
  status: AppointmentStatus;
  token?: number;
  cancellationReason?: string;
  adminNote?: string;
  paymentStatus?: PaymentStatus;
  isPatientCancel?: boolean;
}): Promise<void> {
  const safeId = sanitizeId(params.appointmentId, 'SC');
  const path = `appointments/${safeId}`;
  try {
    const payload = params.isPatientCancel
      ? omitUndefined({
          status: 'Cancelled',
          cancellationReason: optionalClip(params.cancellationReason, 300),
          updatedAt: serverTimestamp(),
        })
      : omitUndefined({
          status: params.status,
          token:
            typeof params.token === 'number'
              ? Math.max(0, Math.min(9999, Math.round(params.token)))
              : undefined,
          cancellationReason: optionalClip(params.cancellationReason, 300),
          adminNote: optionalClip(params.adminNote, 400),
          paymentStatus: params.paymentStatus,
          updatedAt: serverTimestamp(),
        });
    await updateDoc(doc(db, 'appointments', safeId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markCloudNotificationRead(notificationId: string): Promise<void> {
  const safeId = sanitizeId(notificationId, 'notif');
  const path = `notifications/${safeId}`;
  try {
    await updateDoc(doc(db, 'notifications', safeId), {
      read: true,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function updateCloudSiteSettings(settings: SiteSettings): Promise<void> {
  const path = 'public_settings/site';
  try {
    await setDoc(doc(db, 'public_settings', 'site'), {
      name: clip(settings.name, 100) || 'Smart Clinic',
      heroHeading: clip(settings.heroHeading, 160) || 'Find the Right Care, Instantly.',
      heroDescription: clip(settings.heroDescription, 400),
      palette: settings.palette,
      primaryColor: safeHex(settings.primaryColor, '#102B46'),
      secondaryColor: safeHex(settings.secondaryColor, '#1C4B78'),
      accentColor: safeHex(settings.accentColor, '#0D9B91'),
      backgroundColor: safeHex(settings.backgroundColor, '#EDF5FA'),
      contact: Boolean(settings.contact),
      availability: Boolean(settings.availability),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
