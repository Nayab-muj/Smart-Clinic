import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  Account,
  Appointment,
  AppointmentEvent,
  AppointmentStatus,
  AuditLogEntry,
  BookingPrefill,
  Clinic,
  ClinicNotification,
  ClinicPaymentSetup,
  ClinicSubscription,
  ClinicType,
  DashboardTab,
  Database,
  Doctor,
  EntryGroup,
  Issue,
  NotificationCategory,
  PageId,
  PaymentMethod,
  PaymentMode,
  PaymentRecord,
  PaymentStatus,
  SiteSettings,
  SubscriptionPlan,
  ToastItem,
} from '../types/clinic';
import {
  BENGALURU_AREAS,
  createInitialDatabase,
  DEFAULT_SITE_SETTINGS,
  normalizeSiteSettings,
  PALETTES,
} from '../data/seedData';
import {
  clinicLocal,
  clinicPoint,
  clinicSession,
  distanceKm,
  formatDateReadable,
  formatSlot24To12,
  nextToken,
  SESSION_KEY,
  slotList,
  STORE_KEY,
  todayKey,
  uid,
  workingDay,
} from '../utils/storage';
import {
  AIChatSessionState,
  INITIAL_AI_CHAT_STATE,
  INITIAL_SEARCH_FILTERS,
} from '../utils/aiDoctorFinder';

import {
  addBillingPeriodIso,
  createDefaultPaymentSetup,
  createSeedSubscriptions,
  DEFAULT_ACCEPTANCE_DEADLINE_MINUTES,
  DEFAULT_SUBSCRIPTION_PLANS,
  fetchPaymentConfig,
  formatInr,
  formatPeriodLabel,
  isDeadlineExpired,
  parseFeeToInr,
  PaymentConfigResponse,
  requestBackendRefund,
} from '../utils/payments';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase/client';
import {
  createCloudAppointmentWithPayment,
  createCloudClinicWithStaff,
  ensureUserProfile,
  loadPublicCatalog,
  loadUserCloudData,
  markCloudNotificationRead,
  saveCloudDoctor,
  updateCloudAppointmentStatus,
  updateCloudClinic,
  updateCloudSiteSettings,
  updateCloudUserProfile,
} from '../firebase/cloudSync';
import {
  assignSupabaseClinicStaff,
  checkSupabaseStatus,
  createSupabaseAppointment,
  createSupabaseClinic,
  fetchSupabasePublicCatalog,
  markSupabaseNotificationRead,
  recordSupabasePayment,
  saveSupabaseDoctor,
  saveSupabaseSubscription,
  saveSupabaseSubscriptionPlan,
  syncSupabaseAccount,
  toggleSupabaseClinicActive,
  toggleSupabaseDoctorActive,
  updateSupabaseAppointmentStatus,
  updateSupabaseClinic,
  updateSupabaseClinicPaymentSetup,
  updateSupabaseProfile,
  updateSupabaseRefundStatus,
  updateSupabaseSettings,
} from '../lib/supabaseApi';

export type ActiveModal =
  | null
  | { type: 'auth'; group?: EntryGroup; clinicCategory?: 'Large Hospital' | 'Small Clinic'; mode?: 'login' | 'signup' }
  | { type: 'booking'; prefill?: BookingPrefill }
  | { type: 'slip'; appointmentId: string }
  | { type: 'receipt'; appointmentId: string }
  | { type: 'location' }
  | { type: 'emergency' }
  | { type: 'credits' }
  | { type: 'notifications' }
  | { type: 'history'; appointmentId: string }
  | { type: 'confirm'; title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void };

interface ClinicContextValue {
  db: Database;
  sessionId: string | null;
  me: Account | null;
  storageAvailable: boolean;
  page: PageId;
  activeTab: DashboardTab;
  authGroup: EntryGroup | null;
  authClinicType: ClinicType | null;
  selectedClinicId: string | null;
  selectedWorkspaceClinicId: string | null;
  selectedDoctorId: string | null;
  selectedAppointmentId: string | null;
  nearbyClinicIds: string[] | null;
  nearbyLabel: string | null;
  clinicSearch: string;
  doctorSearch: string;
  doctorSpecialty: string;
  doctorClinic: string;
  doctorLocation: string;
  doctorGender: string;
  doctorAvailableToday: boolean;
  modal: ActiveModal;
  toasts: ToastItem[];
  lastWebsitePage: PageId;
  aiChat: AIChatSessionState;
  setAiChat: React.Dispatch<React.SetStateAction<AIChatSessionState>>;
  resetAiChat: () => void;

  // Helpers
  getClinic: (id?: string) => Clinic | undefined;
  getDoctor: (id?: string) => Doctor | undefined;
  getActiveDoctors: (clinicId: string) => Doctor[];
  isAccountAvailable: (a?: Account | null) => boolean;
  canSwitchProfile: (account: Account) => boolean;
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;

  // Navigation
  navigate: (page: PageId, opts?: { clinicId?: string; doctorId?: string; appointmentId?: string; tab?: DashboardTab; specialty?: string; location?: string; search?: string; clearNearby?: boolean }) => void;
  setActiveTab: (tab: DashboardTab) => void;
  setClinicSearch: (v: string) => void;
  setDoctorSearch: (v: string) => void;
  setDoctorSpecialty: (v: string) => void;
  setDoctorClinic: (v: string) => void;
  setDoctorLocation: (v: string) => void;
  setDoctorGender: (v: string) => void;
  setDoctorAvailableToday: (v: boolean) => void;
  setNearbyFilter: (ids: string[] | null, label: string | null) => void;
  searchByCoords: (lat: number, lon: number, label: string, maxKm?: number) => void;

  // Modals
  openAuth: (group?: EntryGroup, clinicCategory?: 'Large Hospital' | 'Small Clinic', mode?: 'login' | 'signup') => void;
  openBooking: (prefill?: BookingPrefill) => void;
  openClinicWorkspace: (clinicId: string) => void;
  openSlip: (appointmentId: string) => void;
  openReceipt: (appointmentId: string) => void;
  openLocationModal: () => void;
  openEmergencyModal: () => void;
  openCreditsModal: () => void;
  openNotificationsModal: () => void;
  openHistoryModal: (appointmentId: string) => void;
  openConfirm: (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) => void;
  closeModal: () => void;
  paymentConfig: PaymentConfigResponse;
  getPaymentForAppointment: (appointmentId: string) => PaymentRecord | undefined;
  getSubscriptionForClinic: (clinicId?: string) => ClinicSubscription | undefined;

  // Notifications
  notificationsForMe: ClinicNotification[];
  unreadNotificationCount: number;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;

  // Auth / Sessions
  authUser: User | null;
  authReady: boolean;
  isGoogleSigningIn: boolean;
  isCloudAdmin: boolean;
  cloudSyncing: boolean;
  cloudClinicIds: string[];
  signInWithGoogle: () => Promise<void>;
  loginAs: (accountId: string, defaultTab?: DashboardTab) => void;
  logout: () => void;
  createPatientAccount: (input: {
    name: string;
    age?: string;
    gender?: string;
    email?: string;
    phone?: string;
  }) => Account;
  updatePatientProfile: (
    accountId: string,
    input: { name: string; age: string; gender: string; phone: string; email: string }
  ) => void;
  createAdminAccount: (input: { name: string; email?: string }) => Account;
  createStaffAccount: (input: { name: string; role: 'Hospital Admin' | 'Receptionist' | 'Doctor'; clinicId: string; doctorId?: string; email?: string }) => Account;
  registerClinicWithAccounts: (input: {
    clinicName: string;
    type: 'Large Hospital' | 'Small Clinic';
    city: string;
    area: string;
    address: string;
    specialty: string;
    specialties?: string[];
    timings: string;
    phone: string;
    email?: string;
    desc: string;
    hasReceptionist: boolean;
    receptionistName?: string;
    headName?: string;
    doctorName?: string;
    doctorSpecialty?: string;
    doctorFee?: string;
    doctorDays?: string;
    doctorHours?: string;
    doctorQualification?: string;
    selectedPlanId?: string;
    subscriptionPayment?: {
      orderId: string;
      paymentId: string;
      amountInr: number;
      mode: PaymentMode;
      autoRenew: boolean;
      consentAccepted: boolean;
    };
  }) => Account;

  // Appointments
  createAppointment: (input: {
    patientId?: string;
    patientName: string;
    age: string;
    gender: string;
    mobile: string;
    doctorId: string;
    date: string;
    time: string;
    visitType?: string;
    reason?: string;
    walkIn?: boolean;
    bookingSource?: 'online' | 'walk_in';
    paymentStatus?: PaymentStatus;
    paymentMethod?: PaymentMethod;
    paymentMode?: PaymentMode;
    feeInr?: number;
    orderId?: string;
    providerPaymentId?: string;
    idempotencyKey?: string;
    collectionMethodNote?: string;
  }) => { ok: true; appointment: Appointment } | { ok: false; error: string };
  updateAppointmentStatus: (
    appointmentId: string,
    status: AppointmentStatus,
    actor: string,
    note?: string,
    isAdminOverride?: boolean
  ) => { ok: true; appointment: Appointment } | { ok: false; error: string };

  // Payments, Refunds & Subscriptions
  recordWalkInPayment: (
    appointmentId: string,
    input: {
      method: PaymentMethod;
      amountInr: number;
      collectionMethodNote?: string;
      collectedBy?: string;
      orderId?: string;
      providerPaymentId?: string;
      mode?: PaymentMode;
    }
  ) => { ok: true; payment: PaymentRecord } | { ok: false; error: string };
  confirmRefundResult: (
    paymentId: string,
    outcome: 'Refunded' | 'Failed',
    refOrReason?: string
  ) => { ok: true; payment: PaymentRecord } | { ok: false; error: string };
  retryRefundRequest: (paymentId: string) => { ok: true; payment: PaymentRecord } | { ok: false; error: string };
  expireOverdueAppointments: () => number;
  updateClinicPaymentSetup: (clinicId: string, patch: Partial<ClinicPaymentSetup>) => void;
  saveSubscriptionPlan: (plan: Omit<SubscriptionPlan, 'id'> & { id?: string }) => SubscriptionPlan;
  payClinicSubscription: (
    clinicId: string,
    planId: string,
    input: {
      orderId: string;
      paymentId: string;
      mode: PaymentMode;
      autoRenew: boolean;
      consentAccepted: boolean;
    }
  ) => { ok: true; subscription: ClinicSubscription } | { ok: false; error: string };
  processSubscriptionRenewal: (
    clinicId: string,
    outcome: 'succeed' | 'fail'
  ) => { ok: true; subscription: ClinicSubscription } | { ok: false; error: string };
  toggleSubscriptionAutoRenew: (clinicId: string, autoRenew: boolean) => void;
  cancelClinicSubscription: (clinicId: string) => void;
  approveClinicSubscription: (clinicId: string) => void;

  // Clinics & Doctors
  saveClinic: (clinic: Omit<Clinic, 'id'> & { id?: string }) => Clinic;
  toggleClinicActive: (clinicId: string, active: boolean) => void;
  saveDoctor: (doctor: Omit<Doctor, 'id'> & { id?: string }) => Doctor;
  toggleDoctorActive: (doctorId: string, active: boolean) => void;
  saveAccount: (input: Omit<Account, 'id'> & { id?: string }) => Account;
  toggleAccountActive: (accountId: string, active: boolean) => void;

  // Settings & Issues
  updateSettings: (patch: Partial<SiteSettings>, opts?: { silent?: boolean; message?: string }) => void;
  resetThemeToDefault: () => void;
  resetDemoData: () => void;
  saveIssue: (issue: Omit<Issue, 'id' | 'created'> & { id?: string }) => void;
  deleteIssue: (issueId: string) => void;
}

const ClinicContext = createContext<ClinicContextValue | null>(null);

function normalizeDatabaseRecords(data: Database): Database {
  let changed = false;

  // Normalize existing appointment records to guarantee all shared fields are populated consistently
  const normalizedAppointments = (data.appointments || []).map((r) => {
    let itemChanged = false;
    const visitType = r.visitType?.trim() || 'In-clinic Consultation';
    if (visitType !== r.visitType) itemChanged = true;

    const acceptedEvent = (r.events || []).find((ev) => ev.status === 'Accepted');
    const acceptedDate =
      r.acceptedDate ||
      (r.status === 'Accepted' || r.status === 'Completed'
        ? acceptedEvent?.at || r.created
        : undefined);
    if (acceptedDate !== r.acceptedDate) itemChanged = true;

    const cancelEvent = [...(r.events || [])].reverse().find((ev) => ev.status === 'Cancelled');
    const cancellationReason =
      r.cancellationReason ||
      (r.status === 'Cancelled' ? cancelEvent?.note || r.adminNote || 'Cancelled' : undefined);
    if (cancellationReason !== r.cancellationReason) itemChanged = true;

    let token = Number(r.token) || 0;
    if (r.status === 'Pending' && token !== 0) {
      token = 0;
      itemChanged = true;
    }

    if (!itemChanged) return r;
    changed = true;
    return {
      ...r,
      visitType,
      token,
      acceptedDate,
      cancellationReason,
    };
  });

  // Ensure confirmed tokens per doctor & date are strictly unique even across older stored records
  const seenDoctorDateTokens = new Set<string>();
  const dedupedAppointments = normalizedAppointments.map((r) => {
    if (r.token > 0) {
      const key = `${r.doctorId}::${r.date}::${r.token}`;
      if (seenDoctorDateTokens.has(key)) {
        const freshToken = nextToken(normalizedAppointments, r.clinicId, r.doctorId, r.date);
        seenDoctorDateTokens.add(`${r.doctorId}::${r.date}::${freshToken}`);
        changed = true;
        return { ...r, token: freshToken };
      }
      seenDoctorDateTokens.add(key);
    }
    return r;
  });

  const hasNotificationsArray = Array.isArray(data.notifications);
  let notifications: ClinicNotification[] = hasNotificationsArray
    ? data.notifications.map((n) => ({
        ...n,
        readBy: Array.isArray(n.readBy) ? n.readBy : [],
        targetRoles: Array.isArray(n.targetRoles) ? n.targetRoles : [],
      }))
    : createInitialDatabase().notifications;

  let clinics = data.clinics;
  if (!hasNotificationsArray) {
    changed = true;
    clinics = data.clinics.map((c) =>
      c.id === 'citycare' && c.whatsappPhone === undefined
        ? { ...c, whatsappPhone: '+91 98450 40000' }
        : c
    );
  }

  const hasAuditLogsArray = Array.isArray(data.auditLogs);
  let auditLogs: AuditLogEntry[] = hasAuditLogsArray ? data.auditLogs : [];

  if (!hasAuditLogsArray && Array.isArray(data.appointments)) {
    changed = true;
    auditLogs = data.appointments.map((a) => ({
      id: uid('audit-'),
      appointmentId: a.id,
      eventType: a.status === 'Accepted' ? 'Accepted' : a.status === 'Completed' ? 'Completed' : a.status === 'Cancelled' ? 'Cancelled' : 'Booked',
      previousStatus: 'None',
      newStatus: a.status,
      appointmentDate: a.date,
      appointmentTime: a.time,
      timestamp: a.created,
      performedBy: a.route || 'System',
      patientName: a.patientName,
      doctorId: a.doctorId,
      clinicId: a.clinicId,
      details: 'Migrated historical record',
    }));
  }

  // Ensure clinics have paymentSetup metadata without overwriting existing values
  const normalizedClinics = clinics.map((c) => {
    if (c.paymentSetup && typeof c.paymentSetup.acceptanceDeadlineMinutes === 'number') {
      return c;
    }
    changed = true;
    return {
      ...c,
      paymentSetup: createDefaultPaymentSetup(c.id),
    };
  });

  // Backfill separate payment records, editable plans, and demo subscriptions safely
  const hasPlans = Array.isArray(data.subscriptionPlans) && data.subscriptionPlans.length > 0;
  const subscriptionPlans = hasPlans ? data.subscriptionPlans! : DEFAULT_SUBSCRIPTION_PLANS;
  if (!hasPlans) changed = true;

  const hasSubs = Array.isArray(data.subscriptions);
  const subscriptions = hasSubs ? data.subscriptions! : createSeedSubscriptions();
  if (!hasSubs) changed = true;

  const hasPayments = Array.isArray(data.payments);
  const payments: PaymentRecord[] = hasPayments ? data.payments! : [];
  if (!hasPayments) changed = true;

  const finalAppointments = dedupedAppointments.map((a) => {
    const hasFee = typeof a.feeInr === 'number' && a.feeInr > 0;
    const hasPayStatus = Boolean(a.paymentStatus);
    const hasSource = Boolean(a.bookingSource);
    if (hasFee && hasPayStatus && hasSource) return a;
    const doc = data.doctors.find((d) => d.id === a.doctorId);
    const feeInr = hasFee ? a.feeInr! : parseFeeToInr(doc?.fee);
    const bookingSource: 'online' | 'walk_in' = a.bookingSource || (a.walkIn ? 'walk_in' : 'online');
    const paymentStatus: PaymentStatus =
      a.paymentStatus || (a.walkIn ? 'Unpaid' : a.status === 'Cancelled' ? 'Unpaid' : 'Unpaid');
    changed = true;
    return {
      ...a,
      feeInr,
      bookingSource,
      paymentStatus,
    };
  });

  return changed
    ? {
        ...data,
        clinics: normalizedClinics,
        appointments: finalAppointments,
        notifications,
        auditLogs,
        payments,
        subscriptionPlans,
        subscriptions,
      }
    : data;
}

function loadDatabase(): Database {
  try {
    const raw = clinicLocal.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Database;
      if (parsed && parsed.version === 3 && Array.isArray(parsed.clinics) && Array.isArray(parsed.doctors)) {
        const hydrated: Database = {
          ...parsed,
          settings: normalizeSiteSettings(parsed.settings),
        };
        return normalizeDatabaseRecords(hydrated);
      }
    }
  } catch {
    // Fallback to initial seed data
  }
  const initial = createInitialDatabase();
  clinicLocal.setItem(STORE_KEY, JSON.stringify(initial));
  return initial;
}

function getRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return 0.15;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const channel = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrastInkFor(hex: string): string {
  return getRelativeLuminance(hex) > 0.45 ? '#102B46' : '#FFFFFF';
}

function mixHexWithWhite(hex: string, weightWhite = 0.88): string {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return '#E7F7F5';
  const r = Math.round(parseInt(clean.slice(0, 2), 16) * (1 - weightWhite) + 255 * weightWhite);
  const g = Math.round(parseInt(clean.slice(2, 4), 16) * (1 - weightWhite) + 255 * weightWhite);
  const b = Math.round(parseInt(clean.slice(4, 6), 16) * (1 - weightWhite) + 255 * weightWhite);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export const ClinicProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<Database>(() => loadDatabase());
  const [sessionId, setSessionId] = useState<string | null>(() => clinicSession.getItem(SESSION_KEY));
  const [page, setPage] = useState<PageId>(() =>
    window.location.pathname === '/ai-assistant' ? 'ai-assistant' : 'home'
  );
  const [activeTab, setActiveTab] = useState<DashboardTab>('Overview');
  const [authGroup, setAuthGroup] = useState<EntryGroup | null>(null);
  const [authClinicType, setAuthClinicType] = useState<ClinicType | null>(null);
  const [selectedClinicId, setSelectedClinicId] = useState<string | null>('citycare');
  const [selectedWorkspaceClinicId, setSelectedWorkspaceClinicId] = useState<string | null>('citycare');
  const [selectedDoctorId, setSelectedDoctorId] = useState<string | null>('cc1');
  const [selectedAppointmentId, setSelectedAppointmentId] = useState<string | null>(null);
  const [pendingBookingPrefill, setPendingBookingPrefill] = useState<BookingPrefill | null>(null);
  const [nearbyClinicIds, setNearbyClinicIds] = useState<string[] | null>(null);
  const [nearbyLabel, setNearbyLabel] = useState<string | null>(null);
  const [clinicSearch, setClinicSearch] = useState('');
  const [doctorSearch, setDoctorSearch] = useState('');
  const [doctorSpecialty, setDoctorSpecialty] = useState('All');
  const [doctorClinic, setDoctorClinic] = useState('All');
  const [doctorLocation, setDoctorLocation] = useState('All');
  const [doctorGender, setDoctorGender] = useState('All');
  const [doctorAvailableToday, setDoctorAvailableToday] = useState(false);
  const [modal, setModal] = useState<ActiveModal>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [lastWebsitePage, setLastWebsitePage] = useState<PageId>('home');
  const [aiChat, setAiChat] = useState<AIChatSessionState>(INITIAL_AI_CHAT_STATE);
  const [paymentConfig, setPaymentConfig] = useState<PaymentConfigResponse>({
    mode: 'demo',
    configured: false,
    keyId: null,
    webhookConfigured: false,
    message:
      'Live Razorpay keys are not connected on the server. Using clearly labeled Demo Payment Mode (no real money transferred).',
  });
  const pageRef = useRef<PageId>(page);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState(false);
  const [isCloudAdmin, setIsCloudAdmin] = useState(false);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudClinicIds, setCloudClinicIds] = useState<string[]>([]);

  const cloudClinicIdsRef = useRef<Set<string>>(new Set());
  const cloudDoctorIdsRef = useRef<Set<string>>(new Set());
  const cloudAppointmentIdsRef = useRef<Set<string>>(new Set());
  const cloudNotificationIdsRef = useRef<Set<string>>(new Set());
  const isCloudAdminRef = useRef(false);
  const supabaseActiveRef = useRef(false);
  const supabaseReadyPromiseRef = useRef<Promise<boolean> | null>(null);

  const ensureSupabaseChecked = useCallback((): Promise<boolean> => {
    if (!supabaseReadyPromiseRef.current) {
      supabaseReadyPromiseRef.current = checkSupabaseStatus().then((enabled) => {
        supabaseActiveRef.current = enabled;
        return enabled;
      });
    }
    return supabaseReadyPromiseRef.current;
  }, []);

  const mergeById = useCallback(<T extends { id: string }>(existing: T[], incoming: T[]): T[] => {
    const map = new Map<string, T>();
    for (const item of existing) map.set(item.id, item);
    for (const item of incoming) map.set(item.id, item);
    return Array.from(map.values());
  }, []);

  useEffect(() => {
    let active = true;
    fetchPaymentConfig().then((cfg) => {
      if (active) setPaymentConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, []);

  // Load public catalog (clinics, doctors, site settings) once on startup
  useEffect(() => {
    let active = true;
    ensureSupabaseChecked()
      .then((useSupabase) =>
        useSupabase ? fetchSupabasePublicCatalog().then((c) => c || loadPublicCatalog()) : loadPublicCatalog()
      )
      .then((catalog) => {
        if (!active) return;
        for (const c of catalog.clinics) cloudClinicIdsRef.current.add(c.id);
        for (const d of catalog.doctors) cloudDoctorIdsRef.current.add(d.id);
        if (catalog.clinics.length > 0) {
          setCloudClinicIds(Array.from(cloudClinicIdsRef.current));
        }
        const catalogPlans =
          'subscriptionPlans' in catalog && Array.isArray(catalog.subscriptionPlans)
            ? catalog.subscriptionPlans
            : [];
        if (
          catalog.clinics.length > 0 ||
          catalog.doctors.length > 0 ||
          catalog.settingsPatch ||
          catalogPlans.length > 0
        ) {
          setDb((prev) => ({
            ...prev,
            clinics: catalog.clinics.length > 0 ? mergeById(prev.clinics, catalog.clinics) : prev.clinics,
            doctors: catalog.doctors.length > 0 ? mergeById(prev.doctors, catalog.doctors) : prev.doctors,
            subscriptionPlans:
              catalogPlans.length > 0
                ? mergeById(prev.subscriptionPlans || [], catalogPlans)
                : prev.subscriptionPlans,
            settings: catalog.settingsPatch
              ? normalizeSiteSettings({ ...prev.settings, ...catalog.settingsPatch })
              : prev.settings,
          }));
        }
      })
      .catch((err) => {
        console.warn('Public catalog sync skipped:', err);
      });
    return () => {
      active = false;
    };
  }, [ensureSupabaseChecked, mergeById]);

  // Subscribe to Firebase Auth and hydrate cloud account + scoped records
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (!user) {
        setIsCloudAdmin(false);
        isCloudAdminRef.current = false;
        setAuthReady(true);
        return;
      }

      setCloudSyncing(true);
      try {
        const useSupabase = await ensureSupabaseChecked();
        let profile;
        let isAdmin = false;
        let userData;

        let syncedDoctors: Doctor[] = [];
        let syncedUsers: Account[] = [];
        let syncedPlans: SubscriptionPlan[] = [];

        if (useSupabase) {
          const synced = await syncSupabaseAccount(user.uid);
          if (synced) {
            profile = synced.profile;
            isAdmin = synced.isAdmin;
            userData = synced.data;
            syncedDoctors = synced.doctors;
            syncedUsers = synced.users;
            syncedPlans = synced.subscriptionPlans;
          } else {
            const fbRes = await ensureUserProfile(user);
            profile = fbRes.profile;
            isAdmin = fbRes.isAdmin;
            userData = await loadUserCloudData(user.uid, isAdmin);
          }
        } else {
          const fbRes = await ensureUserProfile(user);
          profile = fbRes.profile;
          isAdmin = fbRes.isAdmin;
          userData = await loadUserCloudData(user.uid, isAdmin);
        }

        setIsCloudAdmin(isAdmin);
        isCloudAdminRef.current = isAdmin;

        for (const c of userData.ownedClinics) cloudClinicIdsRef.current.add(c.id);
        for (const d of syncedDoctors) cloudDoctorIdsRef.current.add(d.id);
        for (const a of userData.appointments) cloudAppointmentIdsRef.current.add(a.id);
        for (const n of userData.notifications) cloudNotificationIdsRef.current.add(n.id);
        setCloudClinicIds(Array.from(cloudClinicIdsRef.current));

        // Build cloud account entry for the signed-in Google user (plus any clinic staff roles)
        const primaryStaff = userData.staffMemberships[0];
        const effectiveRole = isAdmin
          ? 'Admin'
          : primaryStaff?.role || profile.role || 'Patient';

        const googleAccount: Account = {
          id: profile.uid,
          name: profile.name,
          role: effectiveRole,
          email: profile.email,
          phone: profile.phone,
          age: profile.age,
          gender: profile.gender,
          clinicId: primaryStaff?.clinicId || userData.ownedClinics[0]?.id,
          doctorId: primaryStaff?.doctorId,
          active: true,
        };

        const staffAccounts: Account[] = userData.staffMemberships.map((m) => ({
          id: m.role === effectiveRole && m.clinicId === googleAccount.clinicId
            ? profile.uid
            : `cloud-${m.clinicId}-${m.uid}`,
          name: m.name || profile.name,
          role: m.role,
          clinicId: m.clinicId,
          doctorId: m.doctorId,
          email: profile.email,
          active: m.active,
        }));

        setDb((prev) => ({
          ...prev,
          accounts: mergeById(
            mergeById(prev.accounts, syncedUsers),
            [googleAccount, ...staffAccounts]
          ),
          clinics:
            userData.ownedClinics.length > 0
              ? mergeById(prev.clinics, userData.ownedClinics)
              : prev.clinics,
          doctors:
            syncedDoctors.length > 0
              ? mergeById(prev.doctors, syncedDoctors)
              : prev.doctors,
          appointments:
            userData.appointments.length > 0
              ? mergeById(prev.appointments, userData.appointments)
              : prev.appointments,
          notifications:
            userData.notifications.length > 0
              ? mergeById(prev.notifications || [], userData.notifications)
              : prev.notifications,
          payments:
            userData.payments.length > 0
              ? mergeById(prev.payments || [], userData.payments)
              : prev.payments,
          subscriptions:
            userData.subscriptions.length > 0
              ? mergeById(prev.subscriptions || [], userData.subscriptions)
              : prev.subscriptions,
          subscriptionPlans:
            syncedPlans.length > 0
              ? mergeById(prev.subscriptionPlans || [], syncedPlans)
              : prev.subscriptionPlans,
        }));

        // Preserve local demo session only if explicitly selected; otherwise activate Google account
        const currentSession = clinicSession.getItem(SESSION_KEY);
        if (!currentSession || currentSession === profile.uid) {
          setSessionId(profile.uid);
          clinicSession.setItem(SESSION_KEY, profile.uid);
        }
      } catch (err) {
        console.error('Cloud hydration error:', err);
      } finally {
        setCloudSyncing(false);
        setAuthReady(true);
      }
    });
    return () => unsubscribe();
  }, [mergeById]);

  useEffect(() => {
    pageRef.current = page;
    if (page !== 'ai-assistant') {
      setLastWebsitePage(page);
    }
  }, [page]);

  const resetAiChat = useCallback(() => {
    setAiChat((prev) => ({
      ...INITIAL_AI_CHAT_STATE,
      language: prev.language,
      userCoords: prev.userCoords,
      userLocationLabel: prev.userLocationLabel,
    }));
  }, []);

  const persistDb = useCallback((next: Database) => {
    setDb(next);
    clinicLocal.setItem(STORE_KEY, JSON.stringify(next));
  }, []);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = uid('toast-');
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply dynamic palette / custom colors & document title immediately
  useEffect(() => {
    const preset =
      db.settings.palette !== 'Custom' && db.settings.palette in PALETTES
        ? PALETTES[db.settings.palette]
        : PALETTES.Ocean;
    const primary = db.settings.primaryColor || preset.navy;
    const secondary = db.settings.secondaryColor || preset.navy2;
    const accent = db.settings.accentColor || preset.teal;
    const background = db.settings.backgroundColor || preset.canvas;
    const accentSoft =
      db.settings.palette !== 'Custom' && accent.toLowerCase() === preset.teal.toLowerCase()
        ? preset.teal2
        : mixHexWithWhite(accent, 0.88);

    const root = document.documentElement;
    root.dataset.palette = db.settings.palette || 'Ocean';
    root.style.setProperty('--navy', primary);
    root.style.setProperty('--navy2', secondary);
    root.style.setProperty('--teal', accent);
    root.style.setProperty('--teal2', accentSoft);
    root.style.setProperty('--canvas', background);
    root.style.setProperty('--on-navy', contrastInkFor(primary));
    root.style.setProperty('--on-teal', contrastInkFor(accent));

    root.style.setProperty('--color-brand-primary', primary);
    root.style.setProperty('--color-brand-secondary', secondary);
    root.style.setProperty('--color-brand-accent', accent);
    root.style.setProperty('--color-brand-accent-soft', accentSoft);
    root.style.setProperty('--color-brand-bg', background);

    document.title = `${db.settings.name || 'Smart Clinic'} — Connected Healthcare Platform`;
  }, [
    db.settings.palette,
    db.settings.primaryColor,
    db.settings.secondaryColor,
    db.settings.accentColor,
    db.settings.backgroundColor,
    db.settings.name,
  ]);

  // Cross-tab localStorage sync
  useEffect(() => {
    const handler = (e: StorageEvent) => {
      if (e.key === STORE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue) as Database;
          if (parsed?.version === 3) {
            setDb(
              normalizeDatabaseRecords({
                ...parsed,
                settings: normalizeSiteSettings(parsed.settings),
              })
            );
          }
        } catch {
          // ignore malformed event
        }
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  const getClinic = useCallback((id?: string) => db.clinics.find((c) => c.id === id), [db.clinics]);
  const getDoctor = useCallback((id?: string) => db.doctors.find((d) => d.id === id), [db.doctors]);
  const getActiveDoctors = useCallback(
    (clinicId: string) => db.doctors.filter((d) => d.clinicId === clinicId && d.active !== false),
    [db.doctors]
  );
  const getPaymentForAppointment = useCallback(
    (appointmentId: string) =>
      (db.payments || []).find((p) => p.appointmentId === appointmentId),
    [db.payments]
  );
  const getSubscriptionForClinic = useCallback(
    (clinicId?: string) => {
      if (!clinicId) return undefined;
      return (db.subscriptions || []).find((s) => s.clinicId === clinicId);
    },
    [db.subscriptions]
  );

  const isAccountAvailable = useCallback(
    (a?: Account | null) => {
      if (!a || !a.active) return false;
      if (a.clinicId && getClinic(a.clinicId)?.active === false) return false;
      if (a.role === 'Receptionist' && !getClinic(a.clinicId)?.receptionist) return false;
      if (a.role === 'Hospital Admin' && getClinic(a.clinicId)?.type === 'Small Clinic') return false;
      if (a.role === 'Doctor' && getDoctor(a.doctorId)?.active === false) return false;
      return true;
    },
    [getClinic, getDoctor]
  );

  const me = useMemo(() => {
    if (!sessionId) return null;
    const found = db.accounts.find((a) => a.id === sessionId);
    return found && isAccountAvailable(found) ? found : null;
  }, [db.accounts, sessionId, isAccountAvailable]);

  const canSwitchProfile = useCallback(
    (account: Account) => {
      if (!isAccountAvailable(account)) return false;
      return true;
    },
    [isAccountAvailable]
  );

  const notificationsForMe = useMemo(() => {
    if (!me) return [];
    const list = (db.notifications || []).filter((n) => {
      if (!n.targetRoles.includes(me.role)) return false;
      if (me.role === 'Admin') return true;
      if (me.role === 'Patient') return !n.patientId || n.patientId === me.id;
      if (me.role === 'Doctor') {
        if (n.doctorId) return n.doctorId === me.doctorId;
        return !n.clinicId || n.clinicId === me.clinicId;
      }
      if (me.role === 'Receptionist' || me.role === 'Hospital Admin') {
        return !n.clinicId || n.clinicId === me.clinicId;
      }
      return false;
    });
    return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }, [db.notifications, me]);

  const unreadNotificationCount = useMemo(() => {
    if (!me) return 0;
    return notificationsForMe.filter((n) => !n.readBy.includes(me.id)).length;
  }, [notificationsForMe, me]);

  const markNotificationRead = useCallback(
    (notificationId: string) => {
      if (!me) return;
      const updated = (db.notifications || []).map((n) =>
        n.id === notificationId && !n.readBy.includes(me.id)
          ? { ...n, readBy: [...n.readBy, me.id] }
          : n
      );
      persistDb({ ...db, notifications: updated });
      if (authUser && cloudNotificationIdsRef.current.has(notificationId)) {
        const markTask = supabaseActiveRef.current
          ? markSupabaseNotificationRead(notificationId)
          : markCloudNotificationRead(notificationId);
        void markTask.catch((err) => {
          console.error('Failed to mark cloud notification read:', err);
        });
      }
    },
    [authUser, db, me, persistDb]
  );

  const markAllNotificationsRead = useCallback(() => {
    if (!me) return;
    const visibleIds = new Set(notificationsForMe.map((n) => n.id));
    const updated = (db.notifications || []).map((n) =>
      visibleIds.has(n.id) && !n.readBy.includes(me.id)
        ? { ...n, readBy: [...n.readBy, me.id] }
        : n
    );
    persistDb({ ...db, notifications: updated });
    notify('All notifications marked as read.', 'info');
  }, [db, me, notificationsForMe, persistDb, notify]);

  const navigate = useCallback(
    (
      target: PageId,
      opts?: {
        clinicId?: string;
        doctorId?: string;
        appointmentId?: string;
        tab?: DashboardTab;
        specialty?: string;
        location?: string;
        search?: string;
        clearNearby?: boolean;
      }
    ) => {
      if (opts?.clinicId) setSelectedClinicId(opts.clinicId);
      if (opts?.doctorId) setSelectedDoctorId(opts.doctorId);
      if (opts?.appointmentId) setSelectedAppointmentId(opts.appointmentId);
      if (opts?.tab) setActiveTab(opts.tab);
      if (opts?.specialty !== undefined) {
        setDoctorSpecialty(opts.specialty);
        setDoctorClinic('All');
        setDoctorLocation('All');
        setDoctorGender('All');
        setDoctorAvailableToday(false);
      }
      if (opts?.location !== undefined) {
        setDoctorLocation(opts.location);
      }
      if (opts?.search !== undefined) {
        if (target === 'clinics') setClinicSearch(opts.search);
        else setDoctorSearch(opts.search);
      }
      if (target === 'home' || opts?.clearNearby) {
        setNearbyClinicIds(null);
        setNearbyLabel(null);
      }
      if (target === 'signin' || target === 'signup') {
        setAuthGroup(null);
        setAuthClinicType(null);
      }
      if (target === 'ai-assistant' && pageRef.current !== 'ai-assistant') {
        setLastWebsitePage(pageRef.current);
      } else if (target !== 'ai-assistant') {
        setLastWebsitePage(target);
      }
      pageRef.current = target;
      setPage(target);
      if (target === 'ai-assistant') {
        if (window.location.pathname !== '/ai-assistant') {
          window.history.pushState({ page: 'ai-assistant' }, '', '/ai-assistant');
        }
      } else if (window.location.pathname === '/ai-assistant') {
        window.history.pushState({ page: target }, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  useEffect(() => {
    const onPopState = () => {
      if (window.location.pathname === '/ai-assistant') {
        setPage('ai-assistant');
      } else {
        setPage((prev) => (prev === 'ai-assistant' ? 'home' : prev));
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const setNearbyFilter = useCallback((ids: string[] | null, label: string | null) => {
    setNearbyClinicIds(ids);
    setNearbyLabel(label);
  }, []);

  const searchByCoords = useCallback(
    (lat: number, lon: number, label: string, maxKm = 25) => {
      const matches = db.clinics
        .filter((c) => c.active !== false)
        .map((c) => {
          const pt = clinicPoint(c, BENGALURU_AREAS);
          const dist = pt ? distanceKm(lat, lon, pt.lat, pt.lon) : Infinity;
          return { id: c.id, dist };
        })
        .filter((x) => x.dist <= maxKm)
        .sort((a, b) => a.dist - b.dist)
        .map((x) => x.id);

      setNearbyClinicIds(matches);
      setNearbyLabel(label);
      setModal(null);
      setPage('clinics');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(
        matches.length > 0
          ? `Showing ${matches.length} clinic${matches.length === 1 ? '' : 's'} near ${label}.`
          : `No clinics matched near ${label}.`,
        matches.length > 0 ? 'success' : 'info'
      );
    },
    [db.clinics, notify]
  );

  const closeModal = useCallback(() => setModal(null), []);
  const openAuth = useCallback(
    (group?: EntryGroup, clinicCategory?: 'Large Hospital' | 'Small Clinic', mode?: 'login' | 'signup') => {
      setModal(null);
      setAuthGroup(group ?? null);
      setAuthClinicType(clinicCategory ?? null);
      setPage(mode === 'signup' ? 'signup' : 'signin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );
  const openBooking = useCallback(
    (prefill?: BookingPrefill) => {
      if (!me) {
        setPendingBookingPrefill(prefill || {});
        setModal(null);
        setAuthGroup('patient');
        setAuthClinicType(null);
        setPage('signin');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        notify('Please sign in or register as a patient to confirm your booking.', 'info');
        return;
      }
      setModal({ type: 'booking', prefill });
    },
    [me, notify]
  );
  const openClinicWorkspace = useCallback((clinicId: string) => {
    setSelectedWorkspaceClinicId(clinicId);
    setModal(null);
    setPage('clinic-workspace');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);
  const openSlip = useCallback((appointmentId: string) => setModal({ type: 'slip', appointmentId }), []);
  const openReceipt = useCallback((appointmentId: string) => setModal({ type: 'receipt', appointmentId }), []);
  const openLocationModal = useCallback(() => setModal({ type: 'location' }), []);
  const openEmergencyModal = useCallback(() => setModal({ type: 'emergency' }), []);
  const openCreditsModal = useCallback(() => setModal({ type: 'credits' }), []);
  const openNotificationsModal = useCallback(() => setModal({ type: 'notifications' }), []);
  const openHistoryModal = useCallback((appointmentId: string) => setModal({ type: 'history', appointmentId }), []);
  const openConfirm = useCallback(
    (opts: { title: string; message: string; confirmLabel?: string; danger?: boolean; onConfirm: () => void }) =>
      setModal({ type: 'confirm', ...opts }),
    []
  );

  const loginAs = useCallback(
    (accountId: string, defaultTab: DashboardTab = 'Overview') => {
      const target = db.accounts.find((a) => a.id === accountId);
      if (!target || !isAccountAvailable(target)) {
        notify('This demo workspace is currently unavailable.', 'error');
        return;
      }
      setSessionId(target.id);
      clinicSession.setItem(SESSION_KEY, target.id);
      setActiveTab(defaultTab);
      if (pendingBookingPrefill && target.role === 'Patient') {
        const prefill = pendingBookingPrefill;
        setPendingBookingPrefill(null);
        setPage('dashboard');
        setModal({ type: 'booking', prefill });
        notify(`Signed in as ${target.name}. Continue your booking below.`, 'success');
        return;
      }
      setModal(null);
      setPage('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(`Signed in as ${target.name} (${target.role}).`, 'success');
    },
    [db.accounts, isAccountAvailable, pendingBookingPrefill, notify]
  );

  const signInWithGoogle = useCallback(async () => {
    if (isGoogleSigningIn) return;
    setIsGoogleSigningIn(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const user = cred.user;
      setSessionId(user.uid);
      clinicSession.setItem(SESSION_KEY, user.uid);
      setModal(null);
      setActiveTab('Overview');
      setPage('dashboard');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      notify(`Signed in with Google as ${user.displayName || user.email || 'Smart Clinic user'}.`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (!msg.includes('popup-closed-by-user')) {
        notify('Google Sign-In could not be completed. Please try again.', 'error');
      }
    } finally {
      setIsGoogleSigningIn(false);
    }
  }, [isGoogleSigningIn, notify]);

  const logout = useCallback(() => {
    if (auth.currentUser) {
      void signOut(auth).catch((err) => {
        console.error('Sign out error:', err);
      });
    }
    setSessionId(null);
    clinicSession.removeItem(SESSION_KEY);
    setPendingBookingPrefill(null);
    setPage('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
    notify('You have signed out.', 'info');
  }, [notify]);

  const createPatientAccount = useCallback(
    (input: {
      name: string;
      age?: string;
      gender?: string;
      email?: string;
      phone?: string;
    }): Account => {
      const account: Account = {
        id: uid('patient-'),
        name: input.name.trim(),
        role: 'Patient',
        age: input.age?.trim() || undefined,
        gender: input.gender?.trim() || undefined,
        email: input.email?.trim() || undefined,
        phone: input.phone?.trim() || undefined,
        active: true,
      };
      const next: Database = { ...db, accounts: [...db.accounts, account] };
      persistDb(next);
      setSessionId(account.id);
      clinicSession.setItem(SESSION_KEY, account.id);
      if (pendingBookingPrefill) {
        const prefill = pendingBookingPrefill;
        setPendingBookingPrefill(null);
        setActiveTab('Overview');
        setPage('dashboard');
        setModal({ type: 'booking', prefill });
      } else {
        setModal(null);
        setActiveTab('Overview');
        setPage('dashboard');
      }
      notify(`Welcome, ${account.name}. Patient profile created locally.`, 'success');
      return account;
    },
    [db, persistDb, pendingBookingPrefill, notify]
  );

  const updatePatientProfile = useCallback(
    (
      accountId: string,
      input: { name: string; age: string; gender: string; phone: string; email: string }
    ) => {
      const accounts = db.accounts.map((a) =>
        a.id === accountId
          ? {
              ...a,
              name: input.name.trim(),
              age: input.age.trim() || undefined,
              gender: input.gender || undefined,
              phone: input.phone.trim() || undefined,
              email: input.email.trim() || undefined,
            }
          : a
      );
      const profileNotification: ClinicNotification = {
        id: uid('notif-'),
        category: 'profile',
        title: 'Patient profile updated',
        message: `${input.name.trim()} updated contact & demographic profile details.`,
        createdAt: new Date().toISOString(),
        readBy: [],
        targetRoles: ['Patient', 'Admin'],
        patientId: accountId,
      };
      persistDb({
        ...db,
        accounts,
        notifications: [profileNotification, ...(db.notifications || [])].slice(0, 120),
      });
      if (authUser && accountId === authUser.uid) {
        const profilePayload = {
          name: input.name,
          phone: input.phone,
          age: input.age,
          gender: input.gender,
        };
        const task = supabaseActiveRef.current
          ? updateSupabaseProfile(profilePayload)
          : updateCloudUserProfile(authUser.uid, profilePayload);
        void task.catch((err) => {
          console.error('Cloud profile update failed:', err);
          notify('Saved locally, but cloud profile sync failed.', 'error');
        });
      }
      notify('Patient profile updated.', 'success');
    },
    [authUser, db, persistDb, notify]
  );

  const createAdminAccount = useCallback(
    (input: { name: string; email?: string }): Account => {
      const account: Account = {
        id: uid('admin-'),
        name: input.name.trim(),
        role: 'Admin',
        email: input.email?.trim() || undefined,
        active: true,
      };
      const next: Database = { ...db, accounts: [...db.accounts, account] };
      persistDb(next);
      setSessionId(account.id);
      clinicSession.setItem(SESSION_KEY, account.id);
      setModal(null);
      setActiveTab('Overview');
      setPage('dashboard');
      notify(`Website Admin profile created for ${account.name}.`, 'success');
      return account;
    },
    [db, persistDb, notify]
  );

  const createStaffAccount = useCallback(
    (input: {
      name: string;
      role: 'Hospital Admin' | 'Receptionist' | 'Doctor';
      clinicId: string;
      doctorId?: string;
      email?: string;
    }): Account => {
      const account: Account = {
        id: uid('staff-'),
        name: input.name.trim(),
        role: input.role,
        clinicId: input.clinicId,
        doctorId: input.doctorId,
        email: input.email?.trim() || undefined,
        active: true,
      };
      const next: Database = { ...db, accounts: [...db.accounts, account] };
      persistDb(next);
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        account.email &&
        cloudClinicIdsRef.current.has(account.clinicId!)
      ) {
        void assignSupabaseClinicStaff({
          clinicId: account.clinicId!,
          id: account.id,
          name: account.name,
          email: account.email,
          role: input.role,
          doctorId: account.doctorId,
          active: true,
        }).catch((err) => {
          console.error('Supabase staff assignment failed:', err);
        });
      }
      notify(`Added ${account.role} account for ${account.name}.`, 'success');
      return account;
    },
    [authUser, db, persistDb, notify]
  );

  const registerClinicWithAccounts = useCallback(
    (input: {
      clinicName: string;
      type: 'Large Hospital' | 'Small Clinic';
      city: string;
      area: string;
      address: string;
      specialty: string;
      specialties?: string[];
      timings: string;
      phone: string;
      email?: string;
      desc: string;
      hasReceptionist: boolean;
      receptionistName?: string;
      headName?: string;
      doctorName?: string;
      doctorSpecialty?: string;
      doctorFee?: string;
      doctorDays?: string;
      doctorHours?: string;
      doctorQualification?: string;
      selectedPlanId?: string;
      subscriptionPayment?: {
        orderId: string;
        paymentId: string;
        amountInr: number;
        mode: PaymentMode;
        autoRenew: boolean;
        consentAccepted: boolean;
      };
    }): Account => {
      const clinicId = uid('clinic-');
      const matchedArea = BENGALURU_AREAS.find(
        (a) => a.area.toLowerCase() === input.area.trim().toLowerCase()
      );
      const isLarge = input.type === 'Large Hospital';
      // A Large Clinic / Hospital must always have a receptionist.
      const receptionistEnabled = isLarge ? true : input.hasReceptionist;
      const cleanedSpecialties = (input.specialties || [])
        .map((s) => s.trim())
        .filter(Boolean);
      const primarySpecialty =
        cleanedSpecialties.length > 0
          ? cleanedSpecialties.length > 1
            ? 'Multispeciality'
            : cleanedSpecialties[0]
          : input.specialty.trim() || input.doctorSpecialty?.trim() || 'Multispeciality';

      const newClinic: Clinic = {
        id: clinicId,
        name: input.clinicName.trim(),
        type: input.type,
        city: input.city.trim() || 'Bengaluru',
        area: input.area.trim() || 'Indiranagar',
        address: input.address.trim() || `${input.area.trim()}, ${input.city.trim()}`,
        specialty: primarySpecialty,
        specialties: cleanedSpecialties.length > 0 ? cleanedSpecialties : [primarySpecialty],
        timings: input.timings.trim() || 'Mon–Sat, 9:00 AM–6:00 PM',
        status: 'Open',
        receptionist: receptionistEnabled,
        receptionistName: receptionistEnabled
          ? input.receptionistName?.trim() || `${input.clinicName.trim()} Front Desk`
          : undefined,
        phone: input.phone.trim() || undefined,
        email: input.email?.trim() || undefined,
        desc:
          input.desc.trim() ||
          `${isLarge ? 'Large Clinic' : 'Small Clinic'} registered in local browser storage${
            cleanedSpecialties.length > 0 ? ` offering ${cleanedSpecialties.join(', ')}` : ''
          }.`,
        active: true,
        lat: matchedArea?.lat,
        lon: matchedArea?.lon,
        paymentSetup: createDefaultPaymentSetup(clinicId),
      };

      const newDoctors: Doctor[] = [];
      const newAccounts: Account[] = [];

      if (input.doctorName?.trim()) {
        const doctorId = uid('doc-');
        const newDoctor: Doctor = {
          id: doctorId,
          name: input.doctorName.trim(),
          specialty: input.doctorSpecialty?.trim() || cleanedSpecialties[0] || 'General Medicine',
          qualification: input.doctorQualification?.trim() || 'MBBS',
          experience: '5 years',
          reg: `KMC-DEMO-${Math.floor(3000 + Math.random() * 6000)}`,
          languages: 'English, Hindi',
          fee: input.doctorFee?.trim() || '₹500',
          days: input.doctorDays?.trim() || 'Mon–Sat',
          hours: input.doctorHours?.trim() || '9:00 AM–1:00 PM',
          intro: `Doctor profile registered with ${newClinic.name}.`,
          clinicId,
          city: newClinic.city,
          today: true,
          active: true,
        };
        newDoctors.push(newDoctor);
        newAccounts.push({
          id: uid('account-doc-'),
          name: newDoctor.name,
          role: 'Doctor',
          clinicId,
          doctorId,
          active: true,
        });
      }

      if (receptionistEnabled) {
        newAccounts.push({
          id: uid('account-rec-'),
          name: input.receptionistName?.trim() || `${newClinic.name} Receptionist`,
          role: 'Receptionist',
          clinicId,
          active: true,
        });
      }

      let primaryAccount: Account = newAccounts[0];

      if (isLarge) {
        const headAccount: Account = {
          id: uid('account-head-'),
          name: input.headName?.trim() || `${newClinic.name} Clinic Head`,
          role: 'Hospital Admin',
          clinicId,
          active: true,
        };
        newAccounts.unshift(headAccount);
        primaryAccount = headAccount;
      }

      const nowIso = new Date().toISOString();
      const plans = db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS;
      const chosenPlan = input.selectedPlanId
        ? plans.find((p) => p.id === input.selectedPlanId)
        : undefined;

      const newSubscriptions: ClinicSubscription[] = [];
      const extraNotifications: ClinicNotification[] = [];

      if (chosenPlan && input.subscriptionPayment) {
        const periodEnd = addBillingPeriodIso(nowIso, chosenPlan.billingCycle);
        const sub: ClinicSubscription = {
          id: uid('sub-'),
          clinicId,
          planId: chosenPlan.id,
          planName: chosenPlan.name,
          amountInr: input.subscriptionPayment.amountInr,
          billingCycle: chosenPlan.billingCycle,
          status: input.subscriptionPayment.mode === 'live' ? 'Pending' : 'Active',
          autoRenew: Boolean(input.subscriptionPayment.autoRenew && input.subscriptionPayment.consentAccepted),
          consentAccepted: input.subscriptionPayment.consentAccepted,
          adminApproved: input.subscriptionPayment.mode !== 'live',
          mode: input.subscriptionPayment.mode,
          startedAt: nowIso,
          currentPeriodEnd: periodEnd,
          nextRenewalDate:
            input.subscriptionPayment.autoRenew && input.subscriptionPayment.consentAccepted
              ? periodEnd
              : undefined,
          paymentHistory: [
            {
              id: uid('subpay-'),
              orderId: input.subscriptionPayment.orderId,
              paymentId: input.subscriptionPayment.paymentId,
              amountInr: input.subscriptionPayment.amountInr,
              status: 'Paid',
              mode: input.subscriptionPayment.mode,
              paidAt: nowIso,
              periodLabel: formatPeriodLabel(nowIso, periodEnd),
            },
          ],
        };
        newSubscriptions.push(sub);
        extraNotifications.push({
          id: uid('notif-'),
          category: 'subscription',
          title: `New clinic subscription (${newClinic.name})`,
          message: `${newClinic.name} subscribed to ${chosenPlan.name} (${formatInr(chosenPlan.priceInr)}/${chosenPlan.billingCycle === 'yearly' ? 'yr' : 'mo'}, ${input.subscriptionPayment.mode.toUpperCase()} mode). Platform subscription revenue is tracked separately from patient consultations.`,
          createdAt: nowIso,
          readBy: [],
          targetRoles: ['Admin', 'Hospital Admin'],
          clinicId,
        });
      }

      const next: Database = {
        ...db,
        clinics: [newClinic, ...db.clinics],
        doctors: [...newDoctors, ...db.doctors],
        accounts: [...db.accounts, ...newAccounts],
        subscriptions: [...newSubscriptions, ...(db.subscriptions || [])],
        notifications: [...extraNotifications, ...(db.notifications || [])].slice(0, 120),
      };

      persistDb(next);
      if (authUser && authUser.emailVerified) {
        const ownerName = input.headName?.trim() || authUser.displayName || 'Clinic Head';
        const task = supabaseActiveRef.current
          ? createSupabaseClinic({
              clinic: newClinic,
              ownerName,
              optionalDoctor: newDoctors[0],
              optionalSubscription: newSubscriptions[0],
            })
          : createCloudClinicWithStaff({
              ownerUid: authUser.uid,
              ownerName,
              clinic: newClinic,
              optionalDoctor: newDoctors[0],
              optionalSubscription: newSubscriptions[0],
            });
        void task
          .then(() => {
            cloudClinicIdsRef.current.add(newClinic.id);
            if (newDoctors[0]) cloudDoctorIdsRef.current.add(newDoctors[0].id);
            setCloudClinicIds(Array.from(cloudClinicIdsRef.current));
            notify(`${newClinic.name} is now saved to the cloud database.`, 'success');
          })
          .catch((err) => {
            console.error('Cloud clinic creation failed:', err);
            notify('Clinic saved locally, but cloud sync encountered an error.', 'error');
          });
      }
      setSessionId(primaryAccount.id);
      clinicSession.setItem(SESSION_KEY, primaryAccount.id);
      setSelectedClinicId(clinicId);
      setSelectedWorkspaceClinicId(clinicId);
      setModal(null);
      setActiveTab('Overview');

      if (isLarge) {
        setPage('clinic-workspace');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        notify(
          chosenPlan
            ? `Registered ${newClinic.name} with ${chosenPlan.name} subscription. Workspace ready.`
            : `Registered ${newClinic.name}. Your Large Clinic Workspace is ready.`,
          'success'
        );
      } else {
        setPage('clinic-workspace');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        notify(
          receptionistEnabled
            ? `Registered ${newClinic.name}. Doctor and Receptionist dashboards are ready.`
            : `Registered ${newClinic.name}. Your Doctor Dashboard is ready.`,
          'success'
        );
      }

      return primaryAccount;
    },
    [authUser, db, persistDb, notify]
  );

  const createAppointment = useCallback(
    (input: {
      patientId?: string;
      patientName: string;
      age: string;
      gender: string;
      mobile: string;
      doctorId: string;
      date: string;
      time: string;
      visitType?: string;
      reason?: string;
      walkIn?: boolean;
      bookingSource?: 'online' | 'walk_in';
      paymentStatus?: PaymentStatus;
      paymentMethod?: PaymentMethod;
      paymentMode?: PaymentMode;
      feeInr?: number;
      orderId?: string;
      providerPaymentId?: string;
      idempotencyKey?: string;
      collectionMethodNote?: string;
    }): { ok: true; appointment: Appointment } | { ok: false; error: string } => {
      // Idempotency guard: prevent duplicate bookings/charges from double-clicks or retries
      if (input.idempotencyKey) {
        const existingPay = (db.payments || []).find(
          (p) => p.idempotencyKey === input.idempotencyKey
        );
        if (existingPay) {
          const existingAppt = db.appointments.find((a) => a.id === existingPay.appointmentId);
          if (existingAppt) {
            return { ok: true, appointment: existingAppt };
          }
        }
      }

      const doctor = getDoctor(input.doctorId);
      if (!doctor || doctor.active === false) {
        return { ok: false, error: 'Selected doctor is currently unavailable.' };
      }
      const isWalkIn = Boolean(input.walkIn);
      const today = todayKey();
      const clinic = getClinic(doctor.clinicId);
      if (!clinic || clinic.active === false) {
        return { ok: false, error: 'Selected clinic is currently unavailable.' };
      }
      if (clinic.status === 'Temporarily Closed') {
        return { ok: false, error: `${clinic.name} is currently temporarily closed.` };
      }
      if (!input.date || input.date < today) {
        return { ok: false, error: 'Past dates cannot be booked. Please select today or a future date.' };
      }
      if (!isWalkIn && input.date === today && doctor.today === false) {
        return { ok: false, error: `${doctor.name} is marked unavailable today. Please choose an upcoming working day.` };
      }
      if (!isWalkIn && !workingDay(doctor.days, input.date)) {
        return { ok: false, error: `${doctor.name} does not consult on that day (${doctor.days}).` };
      }
      const validSlots = slotList(doctor.hours);
      if (!validSlots.includes(input.time)) {
        return { ok: false, error: 'Selected time slot is outside the doctor’s consulting hours.' };
      }
      if (!isWalkIn && input.date === today) {
        const [hStr, mStr] = input.time.split(':');
        const slotMin = parseInt(hStr, 10) * 60 + parseInt(mStr, 10);
        const now = new Date();
        const nowMin = now.getHours() * 60 + now.getMinutes();
        if (slotMin <= nowMin) {
          return { ok: false, error: 'Past time slots cannot be booked. Please select a future time.' };
        }
      }
      const duplicate = db.appointments.find(
        (a) =>
          a.doctorId === doctor.id &&
          a.date === input.date &&
          a.time === input.time &&
          a.status !== 'Cancelled'
      );
      if (duplicate) {
        return { ok: false, error: 'That time slot already has an active booking. Please choose another slot.' };
      }

      let appointmentId = uid('SC-').toUpperCase();
      while (db.appointments.some((a) => a.id === appointmentId)) {
        appointmentId = uid('SC-').toUpperCase();
      }

      const feeInr =
        typeof input.feeInr === 'number' && input.feeInr > 0
          ? Math.round(input.feeInr)
          : parseFeeToInr(doctor.fee);
      const bookingSource: 'online' | 'walk_in' = input.bookingSource || (isWalkIn ? 'walk_in' : 'online');
      const paymentMethod: PaymentMethod = input.paymentMethod || (isWalkIn ? 'clinic' : 'razorpay');
      const paymentStatus: PaymentStatus =
        input.paymentStatus || (isWalkIn ? 'Unpaid' : 'Unpaid');
      const paymentMode: PaymentMode = input.paymentMode || paymentConfig.mode;

      const status: AppointmentStatus = isWalkIn ? 'Accepted' : 'Pending';
      const nowIso = new Date().toISOString();
      const deadlineMins =
        clinic.paymentSetup?.acceptanceDeadlineMinutes || DEFAULT_ACCEPTANCE_DEADLINE_MINUTES;
      const confirmationDeadlineAt =
        !isWalkIn && paymentStatus === 'Paid'
          ? new Date(Date.now() + deadlineMins * 60 * 1000).toISOString()
          : undefined;

      const paymentId = uid('PAY-').toUpperCase();
      const shouldCreatePaymentRecord =
        paymentStatus === 'Paid' || paymentStatus === 'Processing' || isWalkIn || bookingSource === 'online';

      const paymentRecord: PaymentRecord | null = shouldCreatePaymentRecord
        ? {
            id: paymentId,
            appointmentId,
            clinicId: clinic.id,
            doctorId: doctor.id,
            patientId: input.patientId || me?.id || uid('patient-'),
            patientName: input.patientName.trim(),
            amountInr: feeInr,
            method: paymentMethod,
            provider: paymentMethod === 'razorpay' ? 'Razorpay' : 'Clinic Desk',
            mode: paymentMethod === 'clinic' ? 'demo' : paymentMode,
            status: paymentStatus,
            orderId: input.orderId,
            providerPaymentId: input.providerPaymentId,
            idempotencyKey: input.idempotencyKey,
            collectedAt: paymentStatus === 'Paid' ? nowIso : undefined,
            collectedBy:
              paymentStatus === 'Paid'
                ? paymentMethod === 'clinic'
                  ? me?.role || 'Receptionist'
                  : 'Razorpay Checkout'
                : undefined,
            collectionMethodNote: input.collectionMethodNote,
            refundStatus: 'None',
            settlementStatus:
              paymentMethod === 'clinic'
                ? 'Settled'
                : clinic.paymentSetup?.settlementStatus || 'Pending Onboarding',
            routeTransferId:
              paymentMethod === 'razorpay' && clinic.paymentSetup?.linkedAccountId
                ? `trf_${clinic.id}_${appointmentId.slice(-6)}`
                : undefined,
            createdAt: nowIso,
            updatedAt: nowIso,
          }
        : null;

      const appointment: Appointment = {
        id: appointmentId,
        patientId: input.patientId || me?.id || uid('patient-'),
        patientName: input.patientName.trim(),
        age: input.age.trim() || '30',
        gender: input.gender || 'Other',
        mobile: input.mobile.trim(),
        doctorId: doctor.id,
        clinicId: clinic.id,
        date: input.date,
        time: input.time,
        visitType: input.visitType?.trim() || 'In-clinic Consultation',
        reason: input.reason?.trim() || '',
        status,
        // Token number is generated uniquely per doctor and date once confirmed (walk-in is confirmed immediately)
        token: isWalkIn ? nextToken(db.appointments, clinic.id, doctor.id, input.date) : 0,
        route: clinic.receptionist ? 'Receptionist' : 'Doctor',
        created: nowIso,
        acceptedDate: isWalkIn ? nowIso : undefined,
        walkIn: isWalkIn,
        bookingSource,
        feeInr,
        paymentId: paymentRecord?.id,
        paymentStatus,
        paymentMethod,
        confirmationDeadlineAt,
        events: isWalkIn
          ? [
              {
                status: 'Accepted',
                at: nowIso,
                by: me?.role || 'Receptionist',
                note:
                  paymentStatus === 'Paid'
                    ? `Walk-in accepted (${paymentMethod === 'razorpay' ? 'Paid online' : 'Collected at clinic'})`
                    : 'Walk-in accepted (Pay at Clinic — Unpaid)',
              },
            ]
          : paymentStatus === 'Paid'
            ? [
                {
                  status: 'Note',
                  at: nowIso,
                  by: 'Payment Gateway',
                  note: `Consultation fee ${formatInr(feeInr)} paid online (${paymentMode.toUpperCase()} mode). Waiting for clinic confirmation.`,
                },
              ]
            : [],
      };

      const bookingNotification: ClinicNotification = {
        id: uid('notif-'),
        category: paymentStatus === 'Paid' ? 'payment' : 'booking',
        title: isWalkIn
          ? `Walk-in booked (${appointment.id}) — ${paymentStatus}`
          : paymentStatus === 'Paid'
            ? `Paid booking request (${appointment.id}) — ${formatInr(feeInr)}`
            : `New booking request (${appointment.id})`,
        message: isWalkIn
          ? `${appointment.patientName} registered a walk-in with ${doctor.name} at ${clinic.name} on ${formatDateReadable(appointment.date)} at ${formatSlot24To12(appointment.time)} (Token #${String(appointment.token).padStart(2, '0')}, Payment: ${paymentStatus}).`
          : `${appointment.patientName} booked ${doctor.name} at ${clinic.name} on ${formatDateReadable(appointment.date)} at ${formatSlot24To12(appointment.time)}${
              paymentStatus === 'Paid'
                ? `. Paid ${formatInr(feeInr)} online (${paymentMode.toUpperCase()}). Respond within ${deadlineMins} minutes.`
                : '.'
            }`,
        createdAt: nowIso,
        readBy: [],
        targetRoles: clinic.receptionist
          ? isWalkIn
            ? ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin']
            : ['Patient', 'Receptionist', 'Hospital Admin', 'Admin']
          : ['Patient', 'Doctor', 'Admin'],
        clinicId: clinic.id,
        doctorId: doctor.id,
        patientId: appointment.patientId,
        appointmentId: appointment.id,
      };

      const bookingAudit: AuditLogEntry = {
        id: uid('audit-'),
        appointmentId: appointment.id,
        eventType: 'Booked',
        previousStatus: 'None',
        newStatus: status,
        appointmentDate: appointment.date,
        appointmentTime: appointment.time,
        timestamp: nowIso,
        performedBy: me?.name || 'Patient',
        patientName: appointment.patientName,
        doctorId: doctor.id,
        clinicId: clinic.id,
        details: isWalkIn
          ? `Walk-in booked & accepted (Payment: ${paymentStatus})`
          : paymentStatus === 'Paid'
            ? `Online appointment paid ${formatInr(feeInr)} (${paymentMode}) — Pending confirmation`
            : 'Appointment booking requested',
      };

      const next: Database = {
        ...db,
        appointments: [appointment, ...db.appointments],
        payments: paymentRecord ? [paymentRecord, ...(db.payments || [])] : db.payments || [],
        auditLogs: [bookingAudit, ...(db.auditLogs || [])].slice(0, 300),
        notifications: [bookingNotification, ...(db.notifications || [])].slice(0, 120),
      };
      persistDb(next);
      if (
        authUser &&
        authUser.emailVerified &&
        cloudClinicIdsRef.current.has(clinic.id) &&
        cloudDoctorIdsRef.current.has(doctor.id)
      ) {
        const task = supabaseActiveRef.current
          ? createSupabaseAppointment({
              appointment,
              payment: paymentRecord,
              notification: bookingNotification,
            })
          : createCloudAppointmentWithPayment({
              appointment,
              patientUid: authUser.uid,
              payment: paymentRecord,
              notification: bookingNotification,
            });
        void task
          .then(() => {
            cloudAppointmentIdsRef.current.add(appointment.id);
            cloudNotificationIdsRef.current.add(bookingNotification.id);
          })
          .catch((err) => {
            console.error('Cloud appointment sync failed:', err);
            notify('Booked locally, but cloud sync encountered an error.', 'error');
          });
      }
      return { ok: true, appointment };
    },
    [authUser, db, getClinic, getDoctor, me, notify, paymentConfig.mode, persistDb]
  );

  const updateAppointmentStatus = useCallback(
    (
      appointmentId: string,
      status: AppointmentStatus,
      actor: string,
      note?: string,
      isAdminOverride?: boolean
    ): { ok: true; appointment: Appointment } | { ok: false; error: string } => {
      const target = db.appointments.find((a) => a.id === appointmentId);
      if (!target) return { ok: false, error: 'Appointment record not found.' };

      const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
        Pending: ['Accepted', 'Cancelled'],
        Accepted: ['Completed', 'Cancelled'],
        Completed: [],
        Cancelled: [],
      };

      if (target.status === status) {
        const msg = `Appointment is already marked ${status}.`;
        notify(msg, 'info');
        return { ok: false, error: msg };
      }

      if (!ALLOWED_TRANSITIONS[target.status].includes(status)) {
        const msg = `Invalid status transition: ${target.status} → ${status} is not permitted.`;
        notify(msg, 'error');
        return { ok: false, error: msg };
      }

      // Block late acceptance if confirmation deadline has already passed!
      if (
        status === 'Accepted' &&
        target.status === 'Pending' &&
        target.confirmationDeadlineAt &&
        isDeadlineExpired(target.confirmationDeadlineAt)
      ) {
        const msg =
          'This paid appointment request expired past the confirmation deadline and cannot be accepted. It is being cancelled for refund.';
        notify(msg, 'error');
        return { ok: false, error: msg };
      }

      const clinic = getClinic(target.clinicId);

      if (isAdminOverride && target.status === 'Pending' && status === 'Accepted') {
        const msg =
          'Website Admin cannot mark a Pending appointment Accepted directly. Clinic receptionist or doctor must accept it.';
        notify(msg, 'error');
        return { ok: false, error: msg };
      }

      if (status === 'Accepted' && actor === 'Doctor' && clinic?.receptionist) {
        const msg = `${clinic.name} uses receptionist desk approval for pending requests.`;
        notify(msg, 'error');
        return { ok: false, error: msg };
      }

      const nowIso = new Date().toISOString();
      const trimmedNote = note?.trim() || undefined;
      const assignedToken =
        status === 'Accepted'
          ? target.token > 0
            ? target.token
            : nextToken(db.appointments, target.clinicId, target.doctorId, target.date)
          : target.token;

      const acceptedDate =
        status === 'Accepted' ? target.acceptedDate || nowIso : target.acceptedDate;

      const cancellationReason =
        status === 'Cancelled'
          ? trimmedNote || `Cancelled by ${actor}`
          : target.cancellationReason;

      // Initiate full refund ONCE if a Paid Razorpay appointment is declined / cancelled
      let updatedPayments = [...(db.payments || [])];
      let nextPaymentStatus = target.paymentStatus;
      let initiatedRefundPayment: PaymentRecord | null = null;

      if (status === 'Cancelled') {
        const payIdx = updatedPayments.findIndex((p) => p.appointmentId === appointmentId);
        if (payIdx >= 0) {
          const pay = updatedPayments[payIdx];
          if (pay.status === 'Paid' && pay.method === 'razorpay' && pay.refundStatus === 'None') {
            const refundedPay: PaymentRecord = {
              ...pay,
              status: 'Refund Pending',
              refundStatus: 'Refund Pending',
              refundAmountInr: pay.amountInr,
              refundRequestedAt: nowIso,
              updatedAt: nowIso,
            };
            updatedPayments[payIdx] = refundedPay;
            nextPaymentStatus = 'Refund Pending';
            initiatedRefundPayment = refundedPay;

            // Fire live backend refund when in live mode; demo stays transparently Refund Pending
            if (pay.mode === 'live' && pay.providerPaymentId) {
              const targetPayId = pay.id;
              void requestBackendRefund({
                paymentId: pay.providerPaymentId,
                amountInr: pay.amountInr,
                appointmentId,
                reason: cancellationReason,
              }).then((res) => {
                const resolvedAt = new Date().toISOString();
                if (res.ok) {
                  const isProcessed = res.status === 'processed';
                  setDb((prev) => ({
                    ...prev,
                    payments: (prev.payments || []).map((p) =>
                      p.id === targetPayId
                        ? {
                            ...p,
                            status: isProcessed ? 'Refunded' : 'Refund Pending',
                            refundStatus: isProcessed ? 'Refunded' : 'Refund Pending',
                            refundId: res.refundId || p.refundId,
                            refundConfirmedAt: isProcessed ? resolvedAt : p.refundConfirmedAt,
                            updatedAt: resolvedAt,
                          }
                        : p
                    ),
                    appointments: isProcessed
                      ? prev.appointments.map((appt) =>
                          appt.id === appointmentId
                            ? { ...appt, paymentStatus: 'Refunded' }
                            : appt
                        )
                      : prev.appointments,
                  }));
                } else if (!res.demoRequired) {
                  setDb((prev) => ({
                    ...prev,
                    payments: (prev.payments || []).map((p) =>
                      p.id === targetPayId
                        ? {
                            ...p,
                            refundStatus: 'Failed',
                            refundFailureReason:
                              res.error || 'Provider refund failed. Admin follow-up required.',
                            updatedAt: resolvedAt,
                          }
                        : p
                    ),
                  }));
                }
              });
            }
          }
        }
      }

      const event: AppointmentEvent = {
        status,
        at: nowIso,
        by: actor,
        note:
          initiatedRefundPayment
            ? `${trimmedNote || `Declined by ${actor}`} — Full refund of ${formatInr(initiatedRefundPayment.amountInr)} initiated (Refund Pending).`
            : trimmedNote,
      };

      const updatedRecord: Appointment = {
        ...target,
        status,
        token: assignedToken,
        acceptedDate,
        cancellationReason,
        paymentStatus: nextPaymentStatus,
        adminNote: isAdminOverride && trimmedNote ? trimmedNote : target.adminNote,
        events: [...(target.events || []), event],
      };

      const updated = db.appointments.map((a) =>
        a.id === appointmentId ? updatedRecord : a
      );

      const doctor = getDoctor(target.doctorId);
      const categoryMap: Record<Exclude<AppointmentStatus, 'Pending'>, NotificationCategory> = {
        Accepted: 'acceptance',
        Cancelled: initiatedRefundPayment ? 'refund' : 'cancellation',
        Completed: 'completion',
      };
      const statusCategory: NotificationCategory =
        status === 'Pending' ? 'booking' : categoryMap[status];

      const statusTitle =
        status === 'Accepted'
          ? `Appointment confirmed — Token #${String(assignedToken).padStart(2, '0')}`
          : status === 'Completed'
            ? `Consultation completed (${target.id})`
            : initiatedRefundPayment
              ? `Appointment cancelled — Refund pending (${target.id})`
              : `Appointment cancelled (${target.id})`;

      const statusMessage =
        status === 'Accepted'
          ? `${actor} confirmed ${target.patientName}’s visit with ${doctor?.name || 'doctor'} at ${clinic?.name || 'clinic'} on ${formatDateReadable(target.date)} at ${formatSlot24To12(target.time)} (Token #${String(assignedToken).padStart(2, '0')}).${
              updatedRecord.paymentStatus === 'Paid' ? ' Payment status: Paid.' : ''
            }`
          : status === 'Completed'
            ? `${actor} marked ${target.patientName}’s consultation with ${doctor?.name || 'doctor'} on ${formatDateReadable(target.date)} as Completed.`
            : initiatedRefundPayment
              ? `${actor} cancelled ${target.patientName}’s appointment (${cancellationReason}). Slot released. Refund of ${formatInr(initiatedRefundPayment.amountInr)} is now Refund Pending until confirmed by the provider.`
              : `${actor} cancelled ${target.patientName}’s appointment with ${doctor?.name || 'doctor'} (${formatDateReadable(target.date)}). Reason: ${cancellationReason}.`;

      const statusNotification: ClinicNotification = {
        id: uid('notif-'),
        category: statusCategory,
        title: statusTitle,
        message: statusMessage,
        createdAt: nowIso,
        readBy: [],
        targetRoles: clinic?.receptionist
          ? ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin']
          : ['Patient', 'Doctor', 'Admin'],
        clinicId: target.clinicId,
        doctorId: target.doctorId,
        patientId: target.patientId,
        appointmentId: target.id,
      };

      const eventTypeMap: Record<Exclude<AppointmentStatus, 'Pending'>, AuditLogEntry['eventType']> = {
        Accepted: 'Accepted',
        Cancelled: initiatedRefundPayment ? 'Refund' : 'Cancelled',
        Completed: 'Completed',
      };
      const auditEventType: AuditLogEntry['eventType'] =
        status === 'Pending' ? 'Booked' : eventTypeMap[status];

      const statusAudit: AuditLogEntry = {
        id: uid('audit-'),
        appointmentId: target.id,
        eventType: auditEventType,
        previousStatus: target.status,
        newStatus: status,
        appointmentDate: updatedRecord.date,
        appointmentTime: updatedRecord.time,
        timestamp: nowIso,
        performedBy: actor,
        patientName: target.patientName,
        doctorId: target.doctorId,
        clinicId: target.clinicId,
        details: initiatedRefundPayment
          ? `Cancelled (${cancellationReason}) — Refund Pending ${formatInr(initiatedRefundPayment.amountInr)}`
          : trimmedNote || `Status updated to ${status} by ${actor}`,
      };

      persistDb({
        ...db,
        appointments: updated,
        payments: updatedPayments,
        auditLogs: [statusAudit, ...(db.auditLogs || [])].slice(0, 300),
        notifications: [statusNotification, ...(db.notifications || [])].slice(0, 120),
      });
      if (
        authUser &&
        authUser.emailVerified &&
        cloudAppointmentIdsRef.current.has(appointmentId)
      ) {
        const statusPayload = {
          appointmentId,
          status,
          actor,
          token: assignedToken,
          cancellationReason,
          adminNote: isAdminOverride && trimmedNote ? trimmedNote : undefined,
          paymentStatus: nextPaymentStatus,
        };
        const task = supabaseActiveRef.current
          ? updateSupabaseAppointmentStatus(statusPayload)
          : updateCloudAppointmentStatus({
              ...statusPayload,
              isPatientCancel: actor === 'Patient' && status === 'Cancelled',
            });
        void task.catch((err) => {
          console.error('Cloud appointment status update failed:', err);
          notify('Status saved locally, but cloud sync failed.', 'error');
        });
      }
      if (status === 'Accepted') {
        notify(
          `Appointment confirmed with Token #${String(assignedToken).padStart(2, '0')}. Shared records updated.`,
          'success'
        );
      } else if (initiatedRefundPayment) {
        notify(
          `Appointment cancelled. Refund of ${formatInr(initiatedRefundPayment.amountInr)} marked Refund Pending.`,
          'info'
        );
      } else {
        notify(`Appointment updated to ${status}.`, 'success');
      }
      return { ok: true, appointment: updatedRecord };
    },
    [authUser, db, getClinic, getDoctor, persistDb, notify]
  );

  // Automatic expiry check for paid Pending requests past clinic acceptance deadline
  const expireOverdueAppointments = useCallback((): number => {
    const nowMs = Date.now();
    const overdue = db.appointments.filter(
      (a) =>
        a.status === 'Pending' &&
        !a.slotExpiredProcessed &&
        a.confirmationDeadlineAt &&
        isDeadlineExpired(a.confirmationDeadlineAt, nowMs)
    );
    if (overdue.length === 0) return 0;

    const nowIso = new Date(nowMs).toISOString();
    const overdueIds = new Set(overdue.map((a) => a.id));
    const newNotifications: ClinicNotification[] = [];
    const newAudits: AuditLogEntry[] = [];
    const updatedPayments = [...(db.payments || [])];

    const updatedAppointments = db.appointments.map((a) => {
      if (!overdueIds.has(a.id)) return a;
      let nextPayStatus = a.paymentStatus;
      let refundAmt = 0;

      const payIdx = updatedPayments.findIndex((p) => p.appointmentId === a.id);
      if (payIdx >= 0) {
        const pay = updatedPayments[payIdx];
        if (pay.status === 'Paid' && pay.method === 'razorpay' && pay.refundStatus === 'None') {
          updatedPayments[payIdx] = {
            ...pay,
            status: 'Refund Pending',
            refundStatus: 'Refund Pending',
            refundAmountInr: pay.amountInr,
            refundRequestedAt: nowIso,
            updatedAt: nowIso,
          };
          nextPayStatus = 'Refund Pending';
          refundAmt = pay.amountInr;
          if (pay.mode === 'live' && pay.providerPaymentId) {
            const targetPayId = pay.id;
            const targetApptId = a.id;
            void requestBackendRefund({
              paymentId: pay.providerPaymentId,
              amountInr: pay.amountInr,
              appointmentId: targetApptId,
              reason: 'Confirmation timed out',
            }).then((res) => {
              const resolvedAt = new Date().toISOString();
              if (res.ok) {
                const isProcessed = res.status === 'processed';
                setDb((prev) => ({
                  ...prev,
                  payments: (prev.payments || []).map((p) =>
                    p.id === targetPayId
                      ? {
                          ...p,
                          status: isProcessed ? 'Refunded' : 'Refund Pending',
                          refundStatus: isProcessed ? 'Refunded' : 'Refund Pending',
                          refundId: res.refundId || p.refundId,
                          refundConfirmedAt: isProcessed ? resolvedAt : p.refundConfirmedAt,
                          updatedAt: resolvedAt,
                        }
                      : p
                  ),
                  appointments: isProcessed
                    ? prev.appointments.map((appt) =>
                        appt.id === targetApptId
                          ? { ...appt, paymentStatus: 'Refunded' }
                          : appt
                      )
                    : prev.appointments,
                }));
              } else if (!res.demoRequired) {
                setDb((prev) => ({
                  ...prev,
                  payments: (prev.payments || []).map((p) =>
                    p.id === targetPayId
                      ? {
                          ...p,
                          refundStatus: 'Failed',
                          refundFailureReason:
                            res.error || 'Provider refund failed. Admin follow-up required.',
                          updatedAt: resolvedAt,
                        }
                      : p
                  ),
                }));
              }
            });
          }
        }
      }

      const clinic = db.clinics.find((c) => c.id === a.clinicId);
      newNotifications.push({
        id: uid('notif-'),
        category: refundAmt > 0 ? 'refund' : 'cancellation',
        title: `Request expired — Confirmation timed out (${a.id})`,
        message: `${a.patientName}’s pending request was automatically cancelled after missing the clinic confirmation deadline. Slot released${
          refundAmt > 0 ? ` and full refund of ${formatInr(refundAmt)} marked Refund Pending.` : '.'
        }`,
        createdAt: nowIso,
        readBy: [],
        targetRoles: clinic?.receptionist
          ? ['Patient', 'Receptionist', 'Doctor', 'Hospital Admin', 'Admin']
          : ['Patient', 'Doctor', 'Admin'],
        clinicId: a.clinicId,
        doctorId: a.doctorId,
        patientId: a.patientId,
        appointmentId: a.id,
      });

      newAudits.push({
        id: uid('audit-'),
        appointmentId: a.id,
        eventType: 'Expired',
        previousStatus: 'Pending',
        newStatus: 'Cancelled',
        appointmentDate: a.date,
        appointmentTime: a.time,
        timestamp: nowIso,
        performedBy: 'System',
        patientName: a.patientName,
        doctorId: a.doctorId,
        clinicId: a.clinicId,
        details:
          refundAmt > 0
            ? `Confirmation timed out — slot released & Refund Pending ${formatInr(refundAmt)}`
            : 'Confirmation timed out — slot released',
      });

      return {
        ...a,
        status: 'Cancelled' as AppointmentStatus,
        cancellationReason: 'Confirmation timed out',
        paymentStatus: nextPayStatus,
        slotExpiredProcessed: true,
        events: [
          ...(a.events || []),
          {
            status: 'Cancelled' as AppointmentStatus,
            at: nowIso,
            by: 'System',
            note:
              refundAmt > 0
                ? `Confirmation timed out. Slot released & refund of ${formatInr(refundAmt)} initiated (Refund Pending).`
                : 'Confirmation timed out. Slot released.',
          },
        ],
      };
    });

    persistDb({
      ...db,
      appointments: updatedAppointments,
      payments: updatedPayments,
      notifications: [...newNotifications, ...(db.notifications || [])].slice(0, 120),
      auditLogs: [...newAudits, ...(db.auditLogs || [])].slice(0, 300),
    });
    if (authUser && authUser.emailVerified && supabaseActiveRef.current) {
      for (const exp of updatedAppointments) {
        if (!overdueIds.has(exp.id) || !cloudAppointmentIdsRef.current.has(exp.id)) continue;
        void updateSupabaseAppointmentStatus({
          appointmentId: exp.id,
          status: 'Cancelled',
          actor: 'System',
          cancellationReason: 'Confirmation timed out',
          paymentStatus: exp.paymentStatus,
          slotExpiredProcessed: true,
        }).catch((err) => {
          console.error('Supabase expired appointment sync failed:', err);
        });
      }
    }
    return overdue.length;
  }, [authUser, db, persistDb]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      expireOverdueAppointments();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [expireOverdueAppointments]);

  // Walk-in payment recording (clinic-collected NEVER recorded as Razorpay)
  const recordWalkInPayment = useCallback(
    (
      appointmentId: string,
      input: {
        method: PaymentMethod;
        amountInr: number;
        collectionMethodNote?: string;
        collectedBy?: string;
        orderId?: string;
        providerPaymentId?: string;
        mode?: PaymentMode;
      }
    ): { ok: true; payment: PaymentRecord } | { ok: false; error: string } => {
      const appt = db.appointments.find((a) => a.id === appointmentId);
      if (!appt) return { ok: false, error: 'Appointment not found.' };
      if (appt.paymentStatus === 'Paid') {
        return { ok: false, error: 'Payment has already been recorded as Paid.' };
      }
      const amountInr = Math.round(Number(input.amountInr));
      if (!Number.isFinite(amountInr) || amountInr <= 0) {
        return { ok: false, error: 'Enter a valid payment amount.' };
      }

      const nowIso = new Date().toISOString();
      const clinic = getClinic(appt.clinicId);
      const isClinic = input.method === 'clinic';
      const existingIdx = (db.payments || []).findIndex((p) => p.appointmentId === appointmentId);
      const payment: PaymentRecord = {
        id: existingIdx >= 0 ? db.payments![existingIdx].id : uid('PAY-').toUpperCase(),
        appointmentId,
        clinicId: appt.clinicId,
        doctorId: appt.doctorId,
        patientId: appt.patientId,
        patientName: appt.patientName,
        amountInr,
        method: input.method,
        provider: isClinic ? 'Clinic Desk' : 'Razorpay',
        mode: isClinic ? 'demo' : input.mode || paymentConfig.mode,
        status: 'Paid',
        orderId: isClinic ? undefined : input.orderId,
        providerPaymentId: isClinic ? undefined : input.providerPaymentId,
        collectedAt: nowIso,
        collectedBy: input.collectedBy || me?.role || 'Receptionist',
        collectionMethodNote: isClinic ? input.collectionMethodNote || 'Cash at Clinic Desk' : undefined,
        refundStatus: 'None',
        settlementStatus: isClinic
          ? 'Settled'
          : clinic?.paymentSetup?.settlementStatus || 'Pending Onboarding',
        createdAt: existingIdx >= 0 ? db.payments![existingIdx].createdAt : nowIso,
        updatedAt: nowIso,
      };

      const nextPayments =
        existingIdx >= 0
          ? (db.payments || []).map((p, i) => (i === existingIdx ? payment : p))
          : [payment, ...(db.payments || [])];

      const nextAppointments = db.appointments.map((a) =>
        a.id === appointmentId
          ? {
              ...a,
              paymentId: payment.id,
              paymentStatus: 'Paid' as PaymentStatus,
              paymentMethod: input.method,
              feeInr: amountInr,
              events: [
                ...(a.events || []),
                {
                  status: 'Note' as const,
                  at: nowIso,
                  by: payment.collectedBy || 'Staff',
                  note: isClinic
                    ? `Clinic desk payment recorded: ${formatInr(amountInr)} (${payment.collectionMethodNote}).`
                    : `Online Razorpay payment confirmed: ${formatInr(amountInr)}.`,
                },
              ],
            }
          : a
      );

      persistDb({
        ...db,
        appointments: nextAppointments,
        payments: nextPayments,
        auditLogs: [
          {
            id: uid('audit-'),
            appointmentId,
            eventType: 'Payment' as const,
            previousStatus: appt.status,
            newStatus: appt.status,
            appointmentDate: appt.date,
            appointmentTime: appt.time,
            timestamp: nowIso,
            performedBy: payment.collectedBy || 'Staff',
            patientName: appt.patientName,
            doctorId: appt.doctorId,
            clinicId: appt.clinicId,
            details: isClinic
              ? `Walk-in paid at clinic (${payment.collectionMethodNote}) — ${formatInr(amountInr)}`
              : `Walk-in paid via Razorpay — ${formatInr(amountInr)}`,
          },
          ...(db.auditLogs || []),
        ].slice(0, 300),
      });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudAppointmentIdsRef.current.has(appointmentId)
      ) {
        void recordSupabasePayment(payment).catch((err) => {
          console.error('Supabase walk-in payment sync failed:', err);
        });
      }
      notify(
        isClinic
          ? `Clinic payment of ${formatInr(amountInr)} recorded (${payment.collectionMethodNote}).`
          : `Razorpay walk-in payment of ${formatInr(amountInr)} recorded.`,
        'success'
      );
      return { ok: true, payment };
    },
    [authUser, db, getClinic, me?.role, notify, paymentConfig.mode, persistDb]
  );

  // Provider confirmation or failure of a Refund Pending record
  const confirmRefundResult = useCallback(
    (
      paymentId: string,
      outcome: 'Refunded' | 'Failed',
      refOrReason?: string
    ): { ok: true; payment: PaymentRecord } | { ok: false; error: string } => {
      const idx = (db.payments || []).findIndex((p) => p.id === paymentId);
      if (idx < 0) return { ok: false, error: 'Payment record not found.' };
      const pay = db.payments![idx];
      if (pay.refundStatus === 'Refunded') {
        return { ok: false, error: 'Refund has already been confirmed.' };
      }

      const nowIso = new Date().toISOString();
      const updatedPay: PaymentRecord =
        outcome === 'Refunded'
          ? {
              ...pay,
              status: 'Refunded',
              refundStatus: 'Refunded',
              refundId:
                refOrReason?.trim() ||
                `rfnd_${pay.mode === 'live' ? '' : 'demo_'}${Date.now().toString(36)}`,
              refundConfirmedAt: nowIso,
              refundFailureReason: undefined,
              updatedAt: nowIso,
            }
          : {
              ...pay,
              status: 'Refund Pending',
              refundStatus: 'Failed',
              refundFailureReason:
                refOrReason?.trim() || 'Provider could not complete refund. Admin follow-up required.',
              updatedAt: nowIso,
            };

      const nextPayments = (db.payments || []).map((p, i) => (i === idx ? updatedPay : p));
      const nextAppointments = db.appointments.map((a) =>
        a.id === pay.appointmentId
          ? {
              ...a,
              paymentStatus: (outcome === 'Refunded' ? 'Refunded' : 'Refund Pending') as PaymentStatus,
              events: [
                ...(a.events || []),
                {
                  status: 'Note' as const,
                  at: nowIso,
                  by: 'Payment Provider',
                  note:
                    outcome === 'Refunded'
                      ? `Refund confirmed (${updatedPay.refundId}) for ${formatInr(updatedPay.refundAmountInr || updatedPay.amountInr)}.`
                      : `Refund request failed: ${updatedPay.refundFailureReason}`,
                },
              ],
            }
          : a
      );

      persistDb({
        ...db,
        appointments: nextAppointments,
        payments: nextPayments,
        notifications: [
          {
            id: uid('notif-'),
            category: 'refund' as const,
            title:
              outcome === 'Refunded'
                ? `Refund confirmed (${pay.appointmentId})`
                : `Refund failed — Admin follow-up (${pay.appointmentId})`,
            message:
              outcome === 'Refunded'
                ? `Provider confirmed refund ${updatedPay.refundId} for ${formatInr(updatedPay.refundAmountInr || updatedPay.amountInr)}.`
                : `Refund for ${pay.patientName} failed (${updatedPay.refundFailureReason}).`,
            createdAt: nowIso,
            readBy: [],
            targetRoles: ['Patient', 'Receptionist', 'Hospital Admin', 'Admin'] as ClinicNotification['targetRoles'],
            clinicId: pay.clinicId,
            doctorId: pay.doctorId,
            patientId: pay.patientId,
            appointmentId: pay.appointmentId,
          },
          ...(db.notifications || []),
        ].slice(0, 120),
      });
      if (authUser && authUser.emailVerified && supabaseActiveRef.current) {
        void updateSupabaseRefundStatus({
          paymentId,
          refundStatus: outcome,
          refundId: updatedPay.refundId,
          refundFailureReason: updatedPay.refundFailureReason,
        }).catch((err) => {
          console.error('Supabase refund update failed:', err);
        });
      }
      notify(
        outcome === 'Refunded'
          ? `Refund confirmed (${updatedPay.refundId}).`
          : 'Refund failure logged for admin follow-up.',
        outcome === 'Refunded' ? 'success' : 'error'
      );
      return { ok: true, payment: updatedPay };
    },
    [authUser, db, notify, persistDb]
  );

  const retryRefundRequest = useCallback(
    (paymentId: string): { ok: true; payment: PaymentRecord } | { ok: false; error: string } => {
      const idx = (db.payments || []).findIndex((p) => p.id === paymentId);
      if (idx < 0) return { ok: false, error: 'Payment record not found.' };
      const pay = db.payments![idx];
      if (pay.refundStatus === 'Refunded') {
        return { ok: false, error: 'Already refunded.' };
      }
      const nowIso = new Date().toISOString();
      const updatedPay: PaymentRecord = {
        ...pay,
        status: 'Refund Pending',
        refundStatus: 'Refund Pending',
        refundFailureReason: undefined,
        refundRequestedAt: nowIso,
        updatedAt: nowIso,
      };
      if (pay.mode === 'live' && pay.providerPaymentId) {
        void requestBackendRefund({
          paymentId: pay.providerPaymentId,
          amountInr: pay.refundAmountInr || pay.amountInr,
          appointmentId: pay.appointmentId,
          reason: 'Admin retry',
        });
      }
      persistDb({
        ...db,
        payments: (db.payments || []).map((p, i) => (i === idx ? updatedPay : p)),
      });
      if (authUser && authUser.emailVerified && supabaseActiveRef.current) {
        void updateSupabaseRefundStatus({
          paymentId,
          refundStatus: 'Refund Pending',
        }).catch((err) => {
          console.error('Supabase retry refund sync failed:', err);
        });
      }
      notify('Refund request re-submitted and set to Refund Pending.', 'info');
      return { ok: true, payment: updatedPay };
    },
    [authUser, db, notify, persistDb]
  );

  const updateClinicPaymentSetup = useCallback(
    (clinicId: string, patch: Partial<ClinicPaymentSetup>) => {
      const nowIso = new Date().toISOString();
      const clinics = db.clinics.map((c) => {
        if (c.id !== clinicId) return c;
        const current = c.paymentSetup || createDefaultPaymentSetup(c.id);
        const merged: ClinicPaymentSetup = {
          ...current,
          ...patch,
          updatedAt: nowIso,
        };
        // Enforce: live collection requires provider onboarding Active AND live backend keys
        if (merged.onboardingStatus !== 'Active' || paymentConfig.mode !== 'live') {
          merged.liveCollectionEnabled = false;
        }
        if (merged.onboardingStatus !== 'Active' && merged.settlementStatus === 'Active') {
          merged.settlementStatus = 'Pending Onboarding';
        }
        return { ...c, paymentSetup: merged };
      });
      persistDb({ ...db, clinics });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void updateSupabaseClinicPaymentSetup(clinicId, patch).catch((err) => {
          console.error('Supabase clinic payment setup update failed:', err);
        });
      }
      notify('Clinic payment setup updated.', 'success');
    },
    [authUser, db, notify, paymentConfig.mode, persistDb]
  );

  const saveSubscriptionPlan = useCallback(
    (planInput: Omit<SubscriptionPlan, 'id'> & { id?: string }): SubscriptionPlan => {
      const currentPlans = db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS;
      if (planInput.id) {
        const updated: SubscriptionPlan = { ...planInput, id: planInput.id };
        persistDb({
          ...db,
          subscriptionPlans: currentPlans.map((p) => (p.id === planInput.id ? updated : p)),
        });
        if (authUser && isCloudAdminRef.current && supabaseActiveRef.current) {
          void saveSupabaseSubscriptionPlan(updated).catch((err) => {
            console.error('Supabase subscription plan save failed:', err);
          });
        }
        notify(`Updated plan ${updated.name} (${formatInr(updated.priceInr)}).`, 'success');
        return updated;
      }
      const created: SubscriptionPlan = { ...planInput, id: uid('plan-') };
      persistDb({ ...db, subscriptionPlans: [...currentPlans, created] });
      if (authUser && isCloudAdminRef.current && supabaseActiveRef.current) {
        void saveSupabaseSubscriptionPlan(created).catch((err) => {
          console.error('Supabase subscription plan create failed:', err);
        });
      }
      notify(`Created subscription plan ${created.name}.`, 'success');
      return created;
    },
    [authUser, db, notify, persistDb]
  );

  const payClinicSubscription = useCallback(
    (
      clinicId: string,
      planId: string,
      input: {
        orderId: string;
        paymentId: string;
        mode: PaymentMode;
        autoRenew: boolean;
        consentAccepted: boolean;
      }
    ): { ok: true; subscription: ClinicSubscription } | { ok: false; error: string } => {
      const plans = db.subscriptionPlans || DEFAULT_SUBSCRIPTION_PLANS;
      const plan = plans.find((p) => p.id === planId);
      if (!plan) return { ok: false, error: 'Selected plan not found.' };
      const nowIso = new Date().toISOString();
      const periodEnd = addBillingPeriodIso(nowIso, plan.billingCycle);
      const existing = (db.subscriptions || []).find((s) => s.clinicId === clinicId);
      const payEntry = {
        id: uid('subpay-'),
        orderId: input.orderId,
        paymentId: input.paymentId,
        amountInr: plan.priceInr,
        status: 'Paid' as PaymentStatus,
        mode: input.mode,
        paidAt: nowIso,
        periodLabel: formatPeriodLabel(nowIso, periodEnd),
      };
      const subscription: ClinicSubscription = {
        id: existing?.id || uid('sub-'),
        clinicId,
        planId: plan.id,
        planName: plan.name,
        amountInr: plan.priceInr,
        billingCycle: plan.billingCycle,
        status: input.mode === 'live' ? 'Pending' : 'Active',
        autoRenew: Boolean(input.autoRenew && input.consentAccepted),
        consentAccepted: input.consentAccepted,
        adminApproved: input.mode !== 'live',
        mode: input.mode,
        startedAt: existing?.startedAt || nowIso,
        currentPeriodEnd: periodEnd,
        nextRenewalDate:
          input.autoRenew && input.consentAccepted ? periodEnd : undefined,
        cancelledAt: undefined,
        lastFailureReason: undefined,
        paymentHistory: [payEntry, ...(existing?.paymentHistory || [])],
      };

      const nextSubs = existing
        ? (db.subscriptions || []).map((s) => (s.clinicId === clinicId ? subscription : s))
        : [subscription, ...(db.subscriptions || [])];
      persistDb({ ...db, subscriptions: nextSubs });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void saveSupabaseSubscription(subscription).catch((err) => {
          console.error('Supabase subscription save failed:', err);
        });
      }
      notify(
        `Subscription payment of ${formatInr(plan.priceInr)} recorded (${input.mode.toUpperCase()} mode).`,
        'success'
      );
      return { ok: true, subscription };
    },
    [authUser, db, notify, persistDb]
  );

  const processSubscriptionRenewal = useCallback(
    (
      clinicId: string,
      outcome: 'succeed' | 'fail'
    ): { ok: true; subscription: ClinicSubscription } | { ok: false; error: string } => {
      const existing = (db.subscriptions || []).find((s) => s.clinicId === clinicId);
      if (!existing) return { ok: false, error: 'Subscription not found.' };
      const nowIso = new Date().toISOString();
      if (outcome === 'succeed') {
        const nextEnd = addBillingPeriodIso(nowIso, existing.billingCycle);
        const updated: ClinicSubscription = {
          ...existing,
          status: 'Active',
          currentPeriodEnd: nextEnd,
          nextRenewalDate: existing.autoRenew ? nextEnd : undefined,
          lastFailureReason: undefined,
          paymentHistory: [
            {
              id: uid('subpay-'),
              orderId: `order_demo_ren_${Date.now().toString(36)}`,
              paymentId: `pay_demo_ren_${Date.now().toString(36)}`,
              amountInr: existing.amountInr,
              status: 'Paid',
              mode: existing.mode,
              paidAt: nowIso,
              periodLabel: formatPeriodLabel(nowIso, nextEnd),
            },
            ...existing.paymentHistory,
          ],
        };
        persistDb({
          ...db,
          subscriptions: (db.subscriptions || []).map((s) =>
            s.clinicId === clinicId ? updated : s
          ),
        });
        if (
          authUser &&
          authUser.emailVerified &&
          supabaseActiveRef.current &&
          cloudClinicIdsRef.current.has(clinicId)
        ) {
          void saveSupabaseSubscription(updated).catch((err) => {
            console.error('Supabase subscription renewal sync failed:', err);
          });
        }
        notify(`Renewal succeeded for ${updated.planName} (${formatInr(updated.amountInr)}).`, 'success');
        return { ok: true, subscription: updated };
      }
      const updated: ClinicSubscription = {
        ...existing,
        status: 'Past Due',
        lastFailureReason: 'Simulated renewal debit failure — update payment method or retry.',
        paymentHistory: [
          {
            id: uid('subpay-'),
            orderId: `order_demo_fail_${Date.now().toString(36)}`,
            amountInr: existing.amountInr,
            status: 'Failed',
            mode: existing.mode,
            paidAt: nowIso,
            periodLabel: formatPeriodLabel(nowIso, existing.currentPeriodEnd),
            failureReason: 'Simulated renewal debit failure.',
          },
          ...existing.paymentHistory,
        ],
      };
      persistDb({
        ...db,
        subscriptions: (db.subscriptions || []).map((s) =>
          s.clinicId === clinicId ? updated : s
        ),
      });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void saveSupabaseSubscription(updated).catch((err) => {
          console.error('Supabase subscription past-due sync failed:', err);
        });
      }
      notify('Renewal failed — subscription marked Past Due. Clinic records remain preserved.', 'error');
      return { ok: true, subscription: updated };
    },
    [authUser, db, notify, persistDb]
  );

  const toggleSubscriptionAutoRenew = useCallback(
    (clinicId: string, autoRenew: boolean) => {
      let updatedSub: ClinicSubscription | null = null;
      const nextSubs = (db.subscriptions || []).map((s) => {
        if (s.clinicId !== clinicId) return s;
        updatedSub = {
          ...s,
          autoRenew,
          consentAccepted: autoRenew ? true : s.consentAccepted,
          nextRenewalDate: autoRenew && s.status === 'Active' ? s.currentPeriodEnd : undefined,
        };
        return updatedSub;
      });
      persistDb({ ...db, subscriptions: nextSubs });
      if (
        updatedSub &&
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void saveSupabaseSubscription(updatedSub).catch((err) => {
          console.error('Supabase auto-renew sync failed:', err);
        });
      }
      notify(autoRenew ? 'Automatic renewal enabled with clinic consent.' : 'Automatic renewal disabled.', 'info');
    },
    [authUser, db, notify, persistDb]
  );

  const cancelClinicSubscription = useCallback(
    (clinicId: string) => {
      const nowIso = new Date().toISOString();
      let updatedSub: ClinicSubscription | null = null;
      const nextSubs = (db.subscriptions || []).map((s) => {
        if (s.clinicId !== clinicId) return s;
        updatedSub = {
          ...s,
          status: 'Cancelled' as const,
          autoRenew: false,
          nextRenewalDate: undefined,
          cancelledAt: nowIso,
        };
        return updatedSub;
      });
      persistDb({ ...db, subscriptions: nextSubs });
      if (
        updatedSub &&
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void saveSupabaseSubscription(updatedSub).catch((err) => {
          console.error('Supabase cancel subscription sync failed:', err);
        });
      }
      notify('Subscription cancelled. Existing clinic records and appointments remain preserved.', 'info');
    },
    [authUser, db, notify, persistDb]
  );

  const approveClinicSubscription = useCallback(
    (clinicId: string) => {
      let updatedSub: ClinicSubscription | null = null;
      const nextSubs = (db.subscriptions || []).map((s) => {
        if (s.clinicId !== clinicId) return s;
        updatedSub = { ...s, status: 'Active' as const, adminApproved: true };
        return updatedSub;
      });
      persistDb({ ...db, subscriptions: nextSubs });
      if (
        updatedSub &&
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void saveSupabaseSubscription(updatedSub).catch((err) => {
          console.error('Supabase approve subscription sync failed:', err);
        });
      }
      notify('Clinic subscription approved and activated.', 'success');
    },
    [authUser, db, notify, persistDb]
  );

  const saveClinic = useCallback(
    (input: Omit<Clinic, 'id'> & { id?: string }): Clinic => {
      const matchedArea = BENGALURU_AREAS.find((a) =>
        `${input.area || ''} ${input.address || ''}`.toLowerCase().includes(a.area.toLowerCase())
      );
      if (input.id) {
        const updatedClinic: Clinic = {
          ...input,
          id: input.id,
          lat: input.lat ?? matchedArea?.lat,
          lon: input.lon ?? matchedArea?.lon,
        };
        const clinics = db.clinics.map((c) => (c.id === input.id ? updatedClinic : c));
        const accounts = db.accounts.map((a) => {
          if (a.clinicId === input.id && a.role === 'Receptionist') {
            return {
              ...a,
              name: updatedClinic.receptionistName?.trim() || a.name,
              phone: updatedClinic.receptionistPhone?.trim() || a.phone,
            };
          }
          return a;
        });
        const clinicNotification: ClinicNotification = {
          id: uid('notif-'),
          category: 'profile',
          title: `Clinic profile updated (${updatedClinic.name})`,
          message: `${updatedClinic.name} details, timings (${updatedClinic.timings}), and contact options were updated.`,
          createdAt: new Date().toISOString(),
          readBy: [],
          targetRoles: updatedClinic.receptionist
            ? ['Hospital Admin', 'Receptionist', 'Doctor', 'Admin']
            : ['Doctor', 'Admin'],
          clinicId: updatedClinic.id,
        };
        persistDb({
          ...db,
          clinics,
          accounts,
          notifications: [clinicNotification, ...(db.notifications || [])].slice(0, 120),
        });
        if (authUser && authUser.emailVerified && cloudClinicIdsRef.current.has(updatedClinic.id)) {
          const task = supabaseActiveRef.current
            ? updateSupabaseClinic(updatedClinic)
            : updateCloudClinic(updatedClinic);
          void task.catch((err) => {
            console.error('Cloud clinic update failed:', err);
          });
        }
        notify(`Saved clinic details for ${updatedClinic.name}.`, 'success');
        return updatedClinic;
      }
      const newClinic: Clinic = {
        ...input,
        id: uid('clinic-'),
        active: input.active ?? true,
        lat: input.lat ?? matchedArea?.lat,
        lon: input.lon ?? matchedArea?.lon,
      };
      const provisionedAccounts: Account[] = [];
      if (newClinic.type === 'Large Hospital') {
        provisionedAccounts.push({
          id: uid('head-'),
          name: `${newClinic.name} Clinic Head`,
          role: 'Hospital Admin',
          clinicId: newClinic.id,
          email: newClinic.email,
          phone: newClinic.phone,
          active: true,
        });
      }
      if (newClinic.receptionist) {
        provisionedAccounts.push({
          id: uid('rec-'),
          name: newClinic.receptionistName?.trim() || `${newClinic.name} Desk`,
          role: 'Receptionist',
          clinicId: newClinic.id,
          phone: newClinic.receptionistPhone?.trim() || newClinic.phone,
          active: true,
        });
      }
      persistDb({
        ...db,
        clinics: [newClinic, ...db.clinics],
        accounts: [...db.accounts, ...provisionedAccounts],
      });
      if (authUser && authUser.emailVerified) {
        const ownerName = authUser.displayName || 'Clinic Head';
        const task = supabaseActiveRef.current
          ? createSupabaseClinic({ clinic: newClinic, ownerName })
          : createCloudClinicWithStaff({
              ownerUid: authUser.uid,
              ownerName,
              clinic: newClinic,
            });
        void task
          .then(() => {
            cloudClinicIdsRef.current.add(newClinic.id);
            setCloudClinicIds(Array.from(cloudClinicIdsRef.current));
          })
          .catch((err) => {
            console.error('Cloud clinic create failed:', err);
          });
      }
      notify(`Added clinic ${newClinic.name}.`, 'success');
      return newClinic;
    },
    [authUser, db, persistDb, notify]
  );

  const toggleClinicActive = useCallback(
    (clinicId: string, active: boolean) => {
      const clinics = db.clinics.map((c) => (c.id === clinicId ? { ...c, active } : c));
      persistDb({ ...db, clinics });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudClinicIdsRef.current.has(clinicId)
      ) {
        void toggleSupabaseClinicActive(clinicId, active).catch((err) => {
          console.error('Supabase clinic active toggle failed:', err);
        });
      }
      notify(active ? 'Clinic restored to active listings.' : 'Clinic archived from public listings.', 'info');
    },
    [authUser, db, persistDb, notify]
  );

  const saveDoctor = useCallback(
    (input: Omit<Doctor, 'id'> & { id?: string }): Doctor => {
      if (input.id) {
        const updatedDoc: Doctor = { ...input, id: input.id };
        const doctors = db.doctors.map((d) => (d.id === input.id ? updatedDoc : d));
        const accounts = db.accounts.map((a) =>
          a.doctorId === input.id ? { ...a, name: updatedDoc.name, clinicId: updatedDoc.clinicId } : a
        );
        const clinic = getClinic(updatedDoc.clinicId);
        const docNotification: ClinicNotification = {
          id: uid('notif-'),
          category: 'profile',
          title: `Doctor profile updated (${updatedDoc.name})`,
          message: `${updatedDoc.name} (${updatedDoc.specialty}) updated schedule (${updatedDoc.days}, ${updatedDoc.hours}) and consultation profile at ${clinic?.name || 'clinic'}.`,
          createdAt: new Date().toISOString(),
          readBy: [],
          targetRoles: clinic?.receptionist
            ? ['Doctor', 'Hospital Admin', 'Receptionist', 'Admin']
            : ['Doctor', 'Admin'],
          clinicId: updatedDoc.clinicId,
          doctorId: updatedDoc.id,
        };
        persistDb({
          ...db,
          doctors,
          accounts,
          notifications: [docNotification, ...(db.notifications || [])].slice(0, 120),
        });
        if (authUser && authUser.emailVerified && cloudDoctorIdsRef.current.has(updatedDoc.id)) {
          const task = supabaseActiveRef.current
            ? saveSupabaseDoctor(updatedDoc, false)
            : saveCloudDoctor(updatedDoc, false);
          void task.catch((err) => {
            console.error('Cloud doctor update failed:', err);
          });
        }
        notify(`Updated profile for ${updatedDoc.name}.`, 'success');
        return updatedDoc;
      }
      const newDoc: Doctor = {
        ...input,
        id: uid('doc-'),
        active: input.active ?? true,
      };
      const newAccount: Account = {
        id: `account-${newDoc.id}`,
        name: newDoc.name,
        role: 'Doctor',
        clinicId: newDoc.clinicId,
        doctorId: newDoc.id,
        active: true,
      };
      const clinic = getClinic(newDoc.clinicId);
      const docAddedNotification: ClinicNotification = {
        id: uid('notif-'),
        category: 'profile',
        title: `New doctor added (${newDoc.name})`,
        message: `${newDoc.name} (${newDoc.specialty}) was added to ${clinic?.name || 'clinic'} (${newDoc.days}, ${newDoc.hours}).`,
        createdAt: new Date().toISOString(),
        readBy: [],
        targetRoles: clinic?.receptionist
          ? ['Doctor', 'Hospital Admin', 'Receptionist', 'Admin']
          : ['Doctor', 'Admin'],
        clinicId: newDoc.clinicId,
        doctorId: newDoc.id,
      };
      persistDb({
        ...db,
        doctors: [...db.doctors, newDoc],
        accounts: [...db.accounts, newAccount],
        notifications: [docAddedNotification, ...(db.notifications || [])].slice(0, 120),
      });
      if (authUser && authUser.emailVerified && cloudClinicIdsRef.current.has(newDoc.clinicId)) {
        const task = supabaseActiveRef.current
          ? saveSupabaseDoctor(newDoc, true)
          : saveCloudDoctor(newDoc, true);
        void task
          .then(() => {
            cloudDoctorIdsRef.current.add(newDoc.id);
          })
          .catch((err) => {
            console.error('Cloud doctor create failed:', err);
          });
      }
      notify(`Added ${newDoc.name} to the clinic directory.`, 'success');
      return newDoc;
    },
    [authUser, db, getClinic, persistDb, notify]
  );

  const toggleDoctorActive = useCallback(
    (doctorId: string, active: boolean) => {
      const doctors = db.doctors.map((d) => (d.id === doctorId ? { ...d, active } : d));
      persistDb({ ...db, doctors });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        cloudDoctorIdsRef.current.has(doctorId)
      ) {
        void toggleSupabaseDoctorActive(doctorId, active).catch((err) => {
          console.error('Supabase doctor active toggle failed:', err);
        });
      }
      notify(active ? 'Doctor restored to active listings.' : 'Doctor archived; past appointments preserved.', 'info');
    },
    [authUser, db, persistDb, notify]
  );

  const saveAccount = useCallback(
    (input: Omit<Account, 'id'> & { id?: string }): Account => {
      if (input.id) {
        const updatedAcc: Account = { ...input, id: input.id };
        const accounts = db.accounts.map((a) => (a.id === input.id ? updatedAcc : a));
        persistDb({ ...db, accounts });
        if (
          authUser &&
          authUser.emailVerified &&
          supabaseActiveRef.current &&
          updatedAcc.clinicId &&
          updatedAcc.email &&
          (updatedAcc.role === 'Hospital Admin' ||
            updatedAcc.role === 'Receptionist' ||
            updatedAcc.role === 'Doctor') &&
          cloudClinicIdsRef.current.has(updatedAcc.clinicId)
        ) {
          void assignSupabaseClinicStaff({
            clinicId: updatedAcc.clinicId,
            id: updatedAcc.id,
            name: updatedAcc.name,
            email: updatedAcc.email,
            role: updatedAcc.role,
            doctorId: updatedAcc.doctorId,
            phone: updatedAcc.phone,
            active: updatedAcc.active,
          }).catch((err) => {
            console.error('Supabase staff update failed:', err);
          });
        }
        notify(`Updated ${updatedAcc.role.toLowerCase()} record for ${updatedAcc.name}.`, 'success');
        return updatedAcc;
      }
      const newAcc: Account = {
        ...input,
        id: uid(input.role === 'Patient' ? 'patient-' : input.role === 'Receptionist' ? 'rec-' : 'acc-'),
        active: input.active ?? true,
      };
      persistDb({ ...db, accounts: [...db.accounts, newAcc] });
      if (
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        newAcc.clinicId &&
        newAcc.email &&
        (newAcc.role === 'Hospital Admin' ||
          newAcc.role === 'Receptionist' ||
          newAcc.role === 'Doctor') &&
        cloudClinicIdsRef.current.has(newAcc.clinicId)
      ) {
        void assignSupabaseClinicStaff({
          clinicId: newAcc.clinicId,
          id: newAcc.id,
          name: newAcc.name,
          email: newAcc.email,
          role: newAcc.role,
          doctorId: newAcc.doctorId,
          phone: newAcc.phone,
          active: newAcc.active,
        }).catch((err) => {
          console.error('Supabase staff assign failed:', err);
        });
      }
      notify(`Added ${newAcc.role.toLowerCase()} record for ${newAcc.name}.`, 'success');
      return newAcc;
    },
    [authUser, db, persistDb, notify]
  );

  const toggleAccountActive = useCallback(
    (accountId: string, active: boolean) => {
      const target = db.accounts.find((a) => a.id === accountId);
      const accounts = db.accounts.map((a) => (a.id === accountId ? { ...a, active } : a));
      persistDb({ ...db, accounts });
      if (
        target &&
        authUser &&
        authUser.emailVerified &&
        supabaseActiveRef.current &&
        target.clinicId &&
        target.email &&
        (target.role === 'Hospital Admin' ||
          target.role === 'Receptionist' ||
          target.role === 'Doctor') &&
        cloudClinicIdsRef.current.has(target.clinicId)
      ) {
        void assignSupabaseClinicStaff({
          clinicId: target.clinicId,
          id: target.id,
          name: target.name,
          email: target.email,
          role: target.role,
          doctorId: target.doctorId,
          phone: target.phone,
          active,
        }).catch((err) => {
          console.error('Supabase staff archive failed:', err);
        });
      }
      notify(active ? 'Record restored.' : 'Record removed from active directory.', 'info');
    },
    [authUser, db, persistDb, notify]
  );

  const updateSettings = useCallback(
    (patch: Partial<SiteSettings>, opts?: { silent?: boolean; message?: string }) => {
      const next: Database = {
        ...db,
        settings: normalizeSiteSettings({
          ...db.settings,
          ...patch,
          contactInfo: patch.contactInfo
            ? { ...db.settings.contactInfo, ...patch.contactInfo }
            : db.settings.contactInfo,
        }),
      };
      persistDb(next);
      if (authUser && isCloudAdminRef.current) {
        const task = supabaseActiveRef.current
          ? updateSupabaseSettings(next.settings)
          : updateCloudSiteSettings(next.settings);
        void task.catch((err) => {
          console.error('Cloud settings sync failed:', err);
        });
      }
      if (!opts?.silent) {
        notify(opts?.message || 'Website settings saved.', 'success');
      }
    },
    [authUser, db, persistDb, notify]
  );

  const resetThemeToDefault = useCallback(() => {
    const next: Database = {
      ...db,
      settings: {
        ...db.settings,
        palette: DEFAULT_SITE_SETTINGS.palette,
        primaryColor: DEFAULT_SITE_SETTINGS.primaryColor,
        secondaryColor: DEFAULT_SITE_SETTINGS.secondaryColor,
        accentColor: DEFAULT_SITE_SETTINGS.accentColor,
        backgroundColor: DEFAULT_SITE_SETTINGS.backgroundColor,
      },
    };
    persistDb(next);
    notify('Theme reset to default Ocean palette.', 'success');
  }, [db, persistDb, notify]);

  const resetDemoData = useCallback(() => {
    const fresh = createInitialDatabase();
    persistDb(fresh);
    setSessionId(null);
    clinicSession.removeItem(SESSION_KEY);
    setNearbyClinicIds(null);
    setNearbyLabel(null);
    setClinicSearch('');
    setDoctorSearch('');
    setDoctorSpecialty('All');
    setDoctorClinic('All');
    setDoctorLocation('All');
    setDoctorGender('All');
    setDoctorAvailableToday(false);
    setPage('home');
    setModal(null);
    notify('Demo data and website settings reset to defaults.', 'success');
  }, [persistDb, notify]);

  const saveIssue = useCallback(
    (input: Omit<Issue, 'id' | 'created'> & { id?: string }) => {
      if (input.id) {
        const issues = db.issues.map((i) =>
          i.id === input.id ? { ...i, ...input, updated: todayKey() } : i
        );
        persistDb({ ...db, issues });
        notify('Issue updated.', 'success');
        return;
      }
      const newIssue: Issue = {
        ...input,
        id: uid('iss-'),
        created: todayKey(),
      };
      persistDb({ ...db, issues: [newIssue, ...db.issues] });
      notify('Issue logged to tracker.', 'success');
    },
    [db, persistDb, notify]
  );

  const deleteIssue = useCallback(
    (issueId: string) => {
      persistDb({ ...db, issues: db.issues.filter((i) => i.id !== issueId) });
      notify('Issue removed.', 'info');
    },
    [db, persistDb, notify]
  );

  const value: ClinicContextValue = {
    db,
    sessionId,
    me,
    storageAvailable: clinicLocal.available,
    page,
    activeTab,
    authGroup,
    authClinicType,
    selectedClinicId,
    selectedWorkspaceClinicId,
    selectedDoctorId,
    selectedAppointmentId,
    nearbyClinicIds,
    nearbyLabel,
    clinicSearch,
    doctorSearch,
    doctorSpecialty,
    doctorClinic,
    doctorLocation,
    doctorGender,
    doctorAvailableToday,
    modal,
    toasts,
    lastWebsitePage,
    aiChat,
    setAiChat,
    resetAiChat,
    getClinic,
    getDoctor,
    getActiveDoctors,
    isAccountAvailable,
    canSwitchProfile,
    notify,
    dismissToast,
    navigate,
    setActiveTab,
    setClinicSearch,
    setDoctorSearch,
    setDoctorSpecialty,
    setDoctorClinic,
    setDoctorLocation,
    setDoctorGender,
    setDoctorAvailableToday,
    setNearbyFilter,
    searchByCoords,
    openAuth,
    openBooking,
    openClinicWorkspace,
    openSlip,
    openReceipt,
    openLocationModal,
    openEmergencyModal,
    openCreditsModal,
    openNotificationsModal,
    openHistoryModal,
    openConfirm,
    closeModal,
    paymentConfig,
    getPaymentForAppointment,
    getSubscriptionForClinic,
    notificationsForMe,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    authUser,
    authReady,
    isGoogleSigningIn,
    isCloudAdmin,
    cloudSyncing,
    cloudClinicIds,
    signInWithGoogle,
    loginAs,
    logout,
    createPatientAccount,
    updatePatientProfile,
    createAdminAccount,
    createStaffAccount,
    registerClinicWithAccounts,
    createAppointment,
    updateAppointmentStatus,
    recordWalkInPayment,
    confirmRefundResult,
    retryRefundRequest,
    expireOverdueAppointments,
    updateClinicPaymentSetup,
    saveSubscriptionPlan,
    payClinicSubscription,
    processSubscriptionRenewal,
    toggleSubscriptionAutoRenew,
    cancelClinicSubscription,
    approveClinicSubscription,
    saveClinic,
    toggleClinicActive,
    saveDoctor,
    toggleDoctorActive,
    saveAccount,
    toggleAccountActive,
    updateSettings,
    resetThemeToDefault,
    resetDemoData,
    saveIssue,
    deleteIssue,
  };

  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
};

export function useClinic(): ClinicContextValue {
  const ctx = useContext(ClinicContext);
  if (!ctx) throw new Error('useClinic must be used within ClinicProvider');
  return ctx;
}
