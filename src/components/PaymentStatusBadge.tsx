import React from 'react';
import { PaymentStatus, SubscriptionStatus } from '../types/clinic';

const PAYMENT_STYLES: Record<PaymentStatus, string> = {
  Unpaid: 'bg-slate-100 text-slate-700 border-slate-200',
  Processing: 'bg-sky-50 text-sky-800 border-sky-200',
  Paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Failed: 'bg-rose-50 text-rose-800 border-rose-200',
  'Refund Pending': 'bg-amber-50 text-amber-800 border-amber-200',
  Refunded: 'bg-blue-50 text-blue-800 border-blue-200',
};

const PAYMENT_DOTS: Record<PaymentStatus, string> = {
  Unpaid: 'bg-slate-400',
  Processing: 'bg-sky-500',
  Paid: 'bg-emerald-600',
  Failed: 'bg-rose-600',
  'Refund Pending': 'bg-amber-500',
  Refunded: 'bg-blue-600',
};

export const PaymentStatusBadge: React.FC<{
  status: PaymentStatus;
  className?: string;
}> = ({ status, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${PAYMENT_STYLES[status]} ${className}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${PAYMENT_DOTS[status]}`} aria-hidden="true" />
    {status}
  </span>
);

const SUB_STYLES: Record<SubscriptionStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  'Past Due': 'bg-orange-50 text-orange-800 border-orange-200',
  Expired: 'bg-rose-50 text-rose-800 border-rose-200',
  Cancelled: 'bg-slate-100 text-slate-700 border-slate-200',
};

const SUB_DOTS: Record<SubscriptionStatus, string> = {
  Pending: 'bg-amber-500',
  Active: 'bg-emerald-600',
  'Past Due': 'bg-orange-600',
  Expired: 'bg-rose-600',
  Cancelled: 'bg-slate-500',
};

export const SubscriptionStatusBadge: React.FC<{
  status: SubscriptionStatus;
  className?: string;
}> = ({ status, className = '' }) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${SUB_STYLES[status]} ${className}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${SUB_DOTS[status]}`} aria-hidden="true" />
    {status}
  </span>
);
