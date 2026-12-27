export type Role = 'Admin' | 'Hospital Admin' | 'Receptionist' | 'Doctor' | 'Patient';

export type ClinicType = 'Large Hospital' | 'Small Clinic';

export type AppointmentStatus = 'Pending' | 'Accepted' | 'Completed' | 'Cancelled';

export type PaymentStatus =
  | 'Unpaid'
  | 'Processing'
  | 'Paid'
  | 'Failed'
  | 'Refund Pending'
  | 'Refunded';

export type SubscriptionStatus =
  | 'Pending'
  | 'Active'
  | 'Past Due'
  | 'Expired'
  | 'Cancelled';

export type PaymentMethod = 'razorpay' | 'clinic';

export type PaymentMode = 'demo' | 'live';

export type RefundStatus = 'None' | 'Refund Pending' | 'Refunded' | 'Failed';

export type ClinicOnboardingStatus = 'Not Started' | 'In Review' | 'Active' | 'Restricted';

export type SettlementStatus = 'Pending Onboarding' | 'On Hold' | 'Active' | 'Settled';

export interface ClinicPaymentSetup {
  onboardingStatus: ClinicOnboardingStatus;
  settlementStatus: SettlementStatus;
  linkedAccountId?: string;
  liveCollectionEnabled: boolean;
  acceptanceDeadlineMinutes: number;
  bankSummary?: string;
  updatedAt?: string;
}

export interface PaymentRecord {
  id: string;
  appointmentId: string;
  clinicId: string;
  doctorId: string;
  patientId: string;
  patientName: string;
  amountInr: number;
  method: PaymentMethod;
  provider: 'Razorpay' | 'Clinic Desk';
  mode: PaymentMode;
  status: PaymentStatus;
  orderId?: string;
  providerPaymentId?: string;
  idempotencyKey?: string;
  collectedAt?: string;
  collectedBy?: string;
  collectionMethodNote?: string;
  failureReason?: string;
  refundStatus: RefundStatus;
  refundId?: string;
  refundAmountInr?: number;
  refundRequestedAt?: string;
  refundConfirmedAt?: string;
  refundFailureReason?: string;
  routeTransferId?: string;
  settlementStatus: SettlementStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SubscriptionPlan {
  id: string;
  code: 'small_clinic' | 'small_with_receptionist' | 'large_hospital';
  name: string;
  priceInr: number;
  billingCycle: 'monthly' | 'yearly';
  eligibleClinicType: ClinicType;
  requiresReceptionist?: boolean;
  description: string;
  features: string[];
  active: boolean;
}

export interface SubscriptionPaymentEntry {
  id: string;
  orderId: string;
  paymentId?: string;
  amountInr: number;
  status: PaymentStatus;
  mode: PaymentMode;
  paidAt: string;
  periodLabel: string;
  failureReason?: string;
}

export interface ClinicSubscription {
  id: string;
  clinicId: string;
  planId: string;
  planName: string;
  amountInr: number;
  billingCycle: 'monthly' | 'yearly';
  status: SubscriptionStatus;
  autoRenew: boolean;
  consentAccepted: boolean;
  adminApproved: boolean;
  mode: PaymentMode;
  startedAt: string;
  currentPeriodEnd: string;
  nextRenewalDate?: string;
  cancelledAt?: string;
  lastFailureReason?: string;
  paymentHistory: SubscriptionPaymentEntry[];
}

export type AcceptanceRoute = 'Receptionist' | 'Doctor';

export type BuiltInPaletteName = 'Ocean' | 'Forest' | 'Indigo' | 'Crimson' | 'SlateAmber';

export type PaletteName = BuiltInPaletteName | 'Custom';

export type PageId =
  | 'home'
  | 'clinics'
  | 'doctors'
  | 'services'
  | 'clinic-detail'
  | 'doctor-detail'
  | 'appointment-detail'
  | 'about'
  | 'contact'
  | 'signin'
  | 'signup'
  | 'clinic-workspace'
  | 'dashboard'
  | 'ai-assistant';

export type DashboardTab =
  | 'Overview'
  | 'Appointments'
  | 'My Appointments'
  | 'Appointment Requests'
  | 'New Requests'
  | "Today's Appointments"
  | "Today's Patients"
  | 'Upcoming Appointments'
  | 'Accepted Appointments'
  | 'Patient Search'
  | 'Doctor Availability'
  | 'Availability'
  | 'Profile'
  | 'Pending requests'
  | 'Pending Requests'
  | 'Clinic Information'
  | 'My profile'
  | 'My Profile'
  | 'Walk-in'
  | 'Doctors'
  | 'Clinic details'
  | 'Clinic Profile'
  | 'Receptionist'
  | 'Receptionists'
  | 'Settings'
  | 'Website Settings'
  | 'Theme Settings'
  | 'Find Doctors'
  | 'Smart Clinic AI'
  | 'Clinics'
  | 'Staff'
  | 'Patients'
  | 'Website settings'
  | 'Issues'
  | 'History'
  | 'My Calendar'
  | 'Clinic Calendar'
  | 'My Schedule'
  | 'Platform Calendar'
  | 'Subscription & Billing'
  | 'Billing & Payments';

export type EntryGroup = 'clinic' | 'patient' | 'admin';

export interface Clinic {
  id: string;
  name: string;
  type: ClinicType;
  city: string;
  address: string;
  area?: string;
  specialty: string;
  specialties?: string[];
  timings: string;
  status: 'Open' | 'Temporarily Closed';
  receptionist: boolean;
  receptionistName?: string;
  receptionistPhone?: string;
  phone?: string;
  whatsappPhone?: string;
  email?: string;
  desc: string;
  active?: boolean;
  lat?: number;
  lon?: number;
  paymentSetup?: ClinicPaymentSetup;
}

export interface Doctor {
  id: string;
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
  clinicId: string;
  city: string;
  today: boolean;
  gender?: 'Male' | 'Female' | 'Other';
  photoDataUrl?: string;
  photoRemoved?: boolean;
  photoConsent?: boolean;
  active?: boolean;
}

export interface Account {
  id: string;
  name: string;
  role: Role;
  clinicId?: string;
  doctorId?: string;
  email?: string;
  phone?: string;
  age?: string;
  gender?: string;
  active: boolean;
}

export interface AppointmentEvent {
  status: AppointmentStatus | 'Note' | 'Rescheduled';
  at: string;
  by: string;
  note?: string;
  prevDate?: string;
  prevTime?: string;
}

export interface AuditLogEntry {
  id: string;
  appointmentId: string;
  eventType:
    | 'Booked'
    | 'Accepted'
    | 'Declined'
    | 'Rescheduled'
    | 'Completed'
    | 'Cancelled'
    | 'Note'
    | 'Payment'
    | 'Refund'
    | 'Expired';
  previousStatus?: AppointmentStatus | 'None';
  newStatus: AppointmentStatus;
  appointmentDate: string;
  appointmentTime: string;
  timestamp: string;
  performedBy: string;
  patientName: string;
  doctorId: string;
  clinicId: string;
  details?: string;
}

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  age: string;
  gender: string;
  mobile: string;
  doctorId: string;
  clinicId: string;
  date: string;
  time: string;
  visitType: string;
  reason?: string;
  status: AppointmentStatus;
  token: number;
  route: AcceptanceRoute;
  created: string;
  acceptedDate?: string;
  cancellationReason?: string;
  events?: AppointmentEvent[];
  adminNote?: string;
  walkIn?: boolean;
  bookingSource?: 'online' | 'walk_in';
  feeInr?: number;
  paymentId?: string;
  paymentStatus?: PaymentStatus;
  paymentMethod?: PaymentMethod;
  confirmationDeadlineAt?: string;
  slotExpiredProcessed?: boolean;
}

export interface Issue {
  id: string;
  title: string;
  type: 'Bug' | 'Feature Request' | 'Enhancement';
  status: 'Open' | 'In Progress' | 'Resolved';
  priority: 'Low' | 'Medium' | 'High';
  notes: string;
  created: string;
  updated?: string;
}

export interface ContactInfo {
  address: string;
  phone: string;
  email: string;
  hours: string;
}

export interface SiteSettings {
  name: string;
  heroHeading: string;
  heroDescription: string;
  palette: PaletteName;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  backgroundColor: string;
  featuredClinicIds: string[];
  featuredDoctorIds: string[];
  contactInfo: ContactInfo;
  contact: boolean;
  availability: boolean;
}

export type NotificationCategory =
  | 'booking'
  | 'acceptance'
  | 'cancellation'
  | 'completion'
  | 'profile'
  | 'payment'
  | 'refund'
  | 'subscription';

export interface ClinicNotification {
  id: string;
  category: NotificationCategory;
  title: string;
  message: string;
  createdAt: string;
  readBy: string[];
  targetRoles: Role[];
  clinicId?: string;
  doctorId?: string;
  patientId?: string;
  appointmentId?: string;
}

export interface Database {
  version: number;
  clinics: Clinic[];
  doctors: Doctor[];
  accounts: Account[];
  appointments: Appointment[];
  auditLogs: AuditLogEntry[];
  notifications: ClinicNotification[];
  issues: Issue[];
  settings: SiteSettings;
  payments?: PaymentRecord[];
  subscriptionPlans?: SubscriptionPlan[];
  subscriptions?: ClinicSubscription[];
}

export interface BookingPrefill {
  clinicId?: string;
  doctorId?: string;
  date?: string;
  time?: string;
  visitType?: string;
}

export interface Locality {
  area: string;
  city: string;
  lat: number;
  lon: number;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'info' | 'error';
}
