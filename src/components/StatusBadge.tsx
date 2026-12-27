import React from 'react';
import { AppointmentStatus } from '../types/clinic';

const STYLES: Record<AppointmentStatus, string> = {
  Pending: 'bg-amber-50 text-amber-800 border-amber-200',
  Accepted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Completed: 'bg-blue-50 text-blue-800 border-blue-200',
  Cancelled: 'bg-rose-50 text-rose-800 border-rose-200',
};

const DOTS: Record<AppointmentStatus, string> = {
  Pending: 'bg-amber-500',
  Accepted: 'bg-emerald-600',
  Completed: 'bg-blue-600',
  Cancelled: 'bg-rose-600',
};

export const StatusBadge: React.FC<{ status: AppointmentStatus; className?: string }> = ({
  status,
  className = '',
}) => (
  <span
    className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${STYLES[status]} ${className}`}
  >
    <span className={`h-1.5 w-1.5 rounded-full ${DOTS[status]}`} aria-hidden="true" />
    {status}
  </span>
);
