import {
  ClinicPaymentSetup,
  ClinicSubscription,
  ClinicType,
  SubscriptionPlan,
} from '../types/clinic';

export interface PaymentConfigResponse {
  mode: 'live' | 'demo';
  configured: boolean;
  keyId: string | null;
  webhookConfigured: boolean;
  message: string;
}

export const DEFAULT_ACCEPTANCE_DEADLINE_MINUTES = 30;
export const SLOT_RETRY_HOLD_MINUTES = 5;

export const DEFAULT_SUBSCRIPTION_PLANS: SubscriptionPlan[] = [
  {
    id: 'plan-small-clinic',
    code: 'small_clinic',
    name: 'Small Clinic',
    priceInr: 499,
    billingCycle: 'monthly',
    eligibleClinicType: 'Small Clinic',
    requiresReceptionist: false,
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
    priceInr: 1499,
    billingCycle: 'monthly',
    eligibleClinicType: 'Small Clinic',
    requiresReceptionist: true,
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
    priceInr: 4999,
    billingCycle: 'monthly',
    eligibleClinicType: 'Large Hospital',
    requiresReceptionist: true,
    description: 'For multispeciality hospitals with Clinic Head governance, receptionists, and multiple doctors.',
    features: [
      'Clinic Head overview & payment reports',
      'Multi-doctor scheduling & front desk workflows',
      'Provider-backed settlement status tracking',
      'Dedicated subscription & refund monitoring',
    ],
    active: true,
  },
];

export function parseFeeToInr(feeStr?: string | number | null): number {
  if (typeof feeStr === 'number' && Number.isFinite(feeStr) && feeStr > 0) {
    return Math.round(feeStr);
  }
  const cleaned = String(feeStr || '').replace(/[^\d.]/g, '');
  const val = Math.round(Number(cleaned));
  return Number.isFinite(val) && val > 0 ? val : 500;
}

export function formatInr(amount?: number | null): string {
  const num = Number(amount) || 0;
  return `₹${Math.round(num).toLocaleString('en-IN')}`;
}

export function createDefaultPaymentSetup(clinicId?: string): ClinicPaymentSetup {
  return {
    onboardingStatus: clinicId === 'citycare' ? 'In Review' : 'Not Started',
    settlementStatus: 'Pending Onboarding',
    linkedAccountId: undefined,
    liveCollectionEnabled: false,
    acceptanceDeadlineMinutes: DEFAULT_ACCEPTANCE_DEADLINE_MINUTES,
    bankSummary: undefined,
    updatedAt: new Date().toISOString(),
  };
}

export function getEligiblePlansForClinic(
  plans: SubscriptionPlan[],
  clinicType: ClinicType,
  hasReceptionist: boolean
): SubscriptionPlan[] {
  const activePlans = plans.filter((p) => p.active);
  if (clinicType === 'Large Hospital') {
    return activePlans.filter(
      (p) => p.eligibleClinicType === 'Large Hospital' || p.code === 'large_hospital'
    );
  }
  if (hasReceptionist) {
    return activePlans.filter(
      (p) =>
        p.eligibleClinicType === 'Small Clinic' &&
        (p.requiresReceptionist === true || p.code === 'small_with_receptionist')
    );
  }
  return activePlans.filter(
    (p) =>
      p.eligibleClinicType === 'Small Clinic' &&
      (p.requiresReceptionist === false || p.code === 'small_clinic')
  );
}

export function addBillingPeriodIso(startIso: string, cycle: 'monthly' | 'yearly'): string {
  const dt = new Date(startIso);
  if (cycle === 'yearly') {
    dt.setFullYear(dt.getFullYear() + 1);
  } else {
    dt.setMonth(dt.getMonth() + 1);
  }
  return dt.toISOString();
}

export function formatPeriodLabel(startIso: string, endIso: string): string {
  const s = new Date(startIso);
  const e = new Date(endIso);
  const opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' };
  return `${s.toLocaleDateString('en-IN', opts)} – ${e.toLocaleDateString('en-IN', opts)}`;
}

export function formatTimestampShort(iso?: string): string {
  if (!iso) return '—';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function isDeadlineExpired(deadlineIso?: string, nowMs = Date.now()): boolean {
  if (!deadlineIso) return false;
  const target = new Date(deadlineIso).getTime();
  return !Number.isNaN(target) && nowMs >= target;
}

export function formatRemainingDeadline(deadlineIso?: string, nowMs = Date.now()): string {
  if (!deadlineIso) return '';
  const target = new Date(deadlineIso).getTime();
  if (Number.isNaN(target)) return '';
  const diffSec = Math.floor((target - nowMs) / 1000);
  if (diffSec <= 0) return 'Deadline expired';
  const mins = Math.floor(diffSec / 60);
  const secs = diffSec % 60;
  if (mins >= 60) {
    const hrs = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `${hrs}h ${remMins}m left`;
  }
  return `${mins}m ${String(secs).padStart(2, '0')}s left`;
}

export function createSeedSubscriptions(nowIso = new Date().toISOString()): ClinicSubscription[] {
  const cityPeriodEnd = addBillingPeriodIso(nowIso, 'monthly');
  const littlePeriodEnd = addBillingPeriodIso(nowIso, 'monthly');
  return [
    {
      id: 'sub-citycare-demo',
      clinicId: 'citycare',
      planId: 'plan-large-hospital',
      planName: 'Large Hospital',
      amountInr: 4999,
      billingCycle: 'monthly',
      status: 'Active',
      autoRenew: false,
      consentAccepted: true,
      adminApproved: true,
      mode: 'demo',
      startedAt: nowIso,
      currentPeriodEnd: cityPeriodEnd,
      nextRenewalDate: undefined,
      paymentHistory: [
        {
          id: 'subpay-citycare-seed',
          orderId: 'order_demo_sub_citycare',
          paymentId: 'pay_demo_sub_citycare',
          amountInr: 4999,
          status: 'Paid',
          mode: 'demo',
          paidAt: nowIso,
          periodLabel: formatPeriodLabel(nowIso, cityPeriodEnd),
        },
      ],
    },
    {
      id: 'sub-littlecare-demo',
      clinicId: 'littlecare',
      planId: 'plan-small-clinic',
      planName: 'Small Clinic',
      amountInr: 499,
      billingCycle: 'monthly',
      status: 'Active',
      autoRenew: false,
      consentAccepted: true,
      adminApproved: true,
      mode: 'demo',
      startedAt: nowIso,
      currentPeriodEnd: littlePeriodEnd,
      nextRenewalDate: undefined,
      paymentHistory: [
        {
          id: 'subpay-littlecare-seed',
          orderId: 'order_demo_sub_littlecare',
          paymentId: 'pay_demo_sub_littlecare',
          amountInr: 499,
          status: 'Paid',
          mode: 'demo',
          paidAt: nowIso,
          periodLabel: formatPeriodLabel(nowIso, littlePeriodEnd),
        },
      ],
    },
  ];
}

export async function fetchPaymentConfig(): Promise<PaymentConfigResponse> {
  try {
    const res = await fetch('/api/payments/config');
    if (!res.ok) throw new Error('Config endpoint unavailable');
    return (await res.json()) as PaymentConfigResponse;
  } catch {
    return {
      mode: 'demo',
      configured: false,
      keyId: null,
      webhookConfigured: false,
      message:
        'Live Razorpay keys are not connected on the backend. Running in clearly labeled Demo Payment Mode (no real money transferred).',
    };
  }
}

export async function requestBackendRefund(payload: {
  paymentId: string;
  amountInr: number;
  appointmentId: string;
  reason?: string;
}): Promise<{ ok: boolean; demoRequired?: boolean; refundId?: string; status?: string; error?: string }> {
  try {
    const res = await fetch('/api/payments/refund', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.status === 503 && data?.demoRequired) {
      return { ok: false, demoRequired: true, error: data.reason };
    }
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Refund request could not be completed.' };
    }
    return { ok: true, refundId: data.refundId, status: data.status };
  } catch {
    return { ok: false, demoRequired: true, error: 'Backend payment server unreachable.' };
  }
}

export async function requestBackendCreateOrder(payload: {
  amountInr: number;
  purpose: 'appointment' | 'walk_in' | 'subscription';
  referenceId: string;
  idempotencyKey: string;
  clinicId?: string;
  clinicLinkedAccountId?: string;
}): Promise<{
  ok: boolean;
  demoRequired?: boolean;
  orderId?: string;
  keyId?: string;
  amountPaise?: number;
  currency?: string;
  error?: string;
}> {
  try {
    const res = await fetch('/api/payments/create-order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.status === 503 && data?.demoRequired) {
      return { ok: false, demoRequired: true, error: data.reason };
    }
    if (!res.ok) {
      return { ok: false, error: data?.error || 'Order creation failed.' };
    }
    return {
      ok: true,
      orderId: data.orderId,
      keyId: data.keyId,
      amountPaise: data.amountPaise,
      currency: data.currency,
    };
  } catch {
    return { ok: false, demoRequired: true, error: 'Backend payment server unreachable.' };
  }
}

export async function requestBackendVerifyPayment(payload: {
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<{ ok: boolean; verified?: boolean; error?: string }> {
  try {
    const res = await fetch('/api/payments/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data?.error || 'Verification failed.' };
    return { ok: true, verified: Boolean(data.verified) };
  } catch {
    return { ok: false, error: 'Verification service unreachable.' };
  }
}

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if ((window as unknown as { Razorpay?: unknown }).Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(true));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
}
