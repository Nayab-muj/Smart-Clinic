import { Appointment, AppointmentStatus } from '../types/clinic';
import { previousWeek, todayKey } from './storage';

export type AppointmentScopeFilter =
  | 'all'
  | 'today'
  | 'upcoming'
  | 'pending'
  | 'accepted'
  | 'completed'
  | 'cancelled'
  | 'prevWeek'
  | 'custom';

export const APPOINTMENT_SCOPE_OPTIONS: Array<{ id: AppointmentScopeFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'today', label: 'Today' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'pending', label: 'Pending' },
  { id: 'accepted', label: 'Accepted' },
  { id: 'completed', label: 'Completed' },
  { id: 'cancelled', label: 'Cancelled' },
  { id: 'prevWeek', label: 'Previous Week' },
  { id: 'custom', label: 'Custom Date Range' },
];

export function filterAppointmentsByScope(
  appointments: Appointment[],
  scope: AppointmentScopeFilter,
  customStart = '',
  customEnd = '',
  today = todayKey()
): Appointment[] {
  if (scope === 'all') return appointments;
  if (scope === 'today') {
    return appointments.filter((a) => a.date === today);
  }
  if (scope === 'upcoming') {
    return appointments.filter(
      (a) => a.date >= today && (a.status === 'Pending' || a.status === 'Accepted')
    );
  }
  if (scope === 'pending') {
    return appointments.filter((a) => a.status === 'Pending');
  }
  if (scope === 'accepted') {
    return appointments.filter((a) => a.status === 'Accepted');
  }
  if (scope === 'completed') {
    return appointments.filter((a) => a.status === 'Completed');
  }
  if (scope === 'cancelled') {
    return appointments.filter((a) => a.status === 'Cancelled');
  }
  if (scope === 'prevWeek') {
    const [start, end] = previousWeek();
    return appointments.filter((a) => a.date >= start && a.date <= end);
  }
  if (scope === 'custom') {
    return appointments.filter((a) => {
      if (customStart && a.date < customStart) return false;
      if (customEnd && a.date > customEnd) return false;
      return true;
    });
  }
  return appointments;
}

export const CALENDAR_STATUS_STYLES: Record<
  AppointmentStatus,
  {
    bg: string;
    text: string;
    border: string;
    dot: string;
    bar: string;
    colorName: string;
    label: string;
  }
> = {
  Pending: {
    bg: 'bg-amber-50',
    text: 'text-amber-900',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500',
    colorName: 'Amber',
    label: 'Pending',
  },
  Accepted: {
    bg: 'bg-emerald-50',
    text: 'text-emerald-900',
    border: 'border-emerald-200',
    dot: 'bg-emerald-600',
    bar: 'bg-emerald-600',
    colorName: 'Green',
    label: 'Accepted',
  },
  Completed: {
    bg: 'bg-blue-50',
    text: 'text-blue-900',
    border: 'border-blue-200',
    dot: 'bg-blue-600',
    bar: 'bg-blue-600',
    colorName: 'Blue',
    label: 'Completed',
  },
  Cancelled: {
    bg: 'bg-rose-50',
    text: 'text-rose-900',
    border: 'border-rose-200',
    dot: 'bg-rose-600',
    bar: 'bg-rose-600',
    colorName: 'Red',
    label: 'Cancelled',
  },
};
