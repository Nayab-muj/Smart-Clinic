import React, { useMemo, useState } from 'react';
import {
  Bell,
  CalendarCheck,
  CalendarPlus,
  Check,
  CheckCheck,
  CreditCard,
  RefreshCw,
  Building2,
  UserCog,
  XCircle,
  ExternalLink,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { ClinicNotification, NotificationCategory } from '../types/clinic';
import { Modal } from './Modal';

type FilterTab = 'all' | 'unread' | NotificationCategory;

const CATEGORY_META: Record<
  NotificationCategory,
  { label: string; icon: React.ReactNode; badgeClass: string }
> = {
  booking: {
    label: 'Booking',
    icon: <CalendarPlus className="h-4 w-4 text-sky-700" />,
    badgeClass: 'border-sky-200 bg-sky-50 text-sky-800',
  },
  acceptance: {
    label: 'Accepted',
    icon: <CheckCheck className="h-4 w-4 text-emerald-700" />,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  completion: {
    label: 'Completed',
    icon: <CalendarCheck className="h-4 w-4 text-teal-700" />,
    badgeClass: 'border-teal-200 bg-teal-50 text-teal-800',
  },
  cancellation: {
    label: 'Cancelled',
    icon: <XCircle className="h-4 w-4 text-rose-700" />,
    badgeClass: 'border-rose-200 bg-rose-50 text-rose-800',
  },
  profile: {
    label: 'Profile Update',
    icon: <UserCog className="h-4 w-4 text-amber-700" />,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-800',
  },
  payment: {
    label: 'Payment',
    icon: <CreditCard className="h-4 w-4 text-emerald-700" />,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  },
  refund: {
    label: 'Refund',
    icon: <RefreshCw className="h-4 w-4 text-blue-700" />,
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-800',
  },
  subscription: {
    label: 'Subscription',
    icon: <Building2 className="h-4 w-4 text-indigo-700" />,
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  },
};

function formatNotificationTime(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  return dt.toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export const NotificationsModal: React.FC = () => {
  const {
    me,
    notificationsForMe,
    unreadNotificationCount,
    markNotificationRead,
    markAllNotificationsRead,
    closeModal,
    navigate,
  } = useClinic();
  const [filter, setFilter] = useState<FilterTab>('all');

  const filtered = useMemo(() => {
    if (!me) return [];
    return notificationsForMe.filter((n) => {
      if (filter === 'all') return true;
      if (filter === 'unread') return !n.readBy.includes(me.id);
      return n.category === filter;
    });
  }, [notificationsForMe, filter, me]);

  if (!me) return null;

  const isUnread = (n: ClinicNotification) => !n.readBy.includes(me.id);

  const handleOpenAppointment = (n: ClinicNotification) => {
    if (!n.appointmentId) return;
    if (isUnread(n)) markNotificationRead(n.id);
    closeModal();
    navigate('appointment-detail', { appointmentId: n.appointmentId });
  };

  return (
    <Modal
      title="Notifications"
      subtitle={`Activity feed for ${me.name} (${me.role}) · ${unreadNotificationCount} unread`}
      size="lg"
      onClose={closeModal}
    >
      <div className="space-y-4">
        {/* Top filter + Mark all as read toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-3">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Notification filters">
            {(
              [
                ['all', `All (${notificationsForMe.length})`],
                ['unread', `Unread (${unreadNotificationCount})`],
                ['booking', 'Bookings'],
                ['acceptance', 'Accepted'],
                ['completion', 'Completed'],
                ['cancellation', 'Cancelled'],
                ['profile', 'Profile Updates'],
              ] as Array<[FilterTab, string]>
            ).map(([key, label]) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(key)}
                  className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition cursor-pointer tabular-nums ${
                    active
                      ? 'theme-navy-bg border-brand-primary text-white'
                      : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-primary/30 hover:text-brand-primary'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={markAllNotificationsRead}
            disabled={unreadNotificationCount === 0}
            className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Mark All as Read
          </button>
        </div>

        {/* Notifications list */}
        <div className="max-h-[430px] space-y-2.5 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg/50 px-6 py-10 text-center">
              <Bell className="mx-auto h-8 w-8 text-[#6E8294]" />
              <div className="mt-2 font-display text-sm font-bold text-brand-primary">
                No notifications in this view
              </div>
              <p className="mt-1 text-xs text-[#516678]">
                Booking, acceptance, completion, cancellation, and profile updates appear here automatically.
              </p>
            </div>
          ) : (
            filtered.map((n) => {
              const unread = isUnread(n);
              const meta = CATEGORY_META[n.category];
              return (
                <article
                  key={n.id}
                  className={`rounded-xl border p-4 transition ${
                    unread
                      ? 'border-l-4 border-[#B8D4E8] border-l-brand-accent bg-[#F5FBFD]'
                      : 'border-[#DCE5EE] bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white">
                        {meta.icon}
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          {unread && (
                            <span
                              className="inline-flex items-center gap-1 rounded-md bg-brand-accent px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white"
                              aria-label="Unread notification"
                            >
                              <span className="h-1.5 w-1.5 rounded-full bg-white" />
                              Unread
                            </span>
                          )}
                          <span
                            className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                          <span className="text-[11px] text-[#6E8294] tabular-nums">
                            {formatNotificationTime(n.createdAt)}
                          </span>
                        </div>
                        <h3
                          className={`mt-1.5 text-sm ${
                            unread
                              ? 'font-bold text-brand-primary'
                              : 'font-semibold text-[#193247]'
                          }`}
                        >
                          {n.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#516678]">{n.message}</p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {unread ? (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="sc-btn sc-btn-secondary sc-btn-sm"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Mark as Read
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-[#6E8294]">Read</span>
                      )}
                      {n.appointmentId && (
                        <button
                          type="button"
                          onClick={() => handleOpenAppointment(n)}
                          className="sc-btn sc-btn-primary sc-btn-sm"
                        >
                          Details
                          <ExternalLink className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </div>
      </div>
    </Modal>
  );
};
