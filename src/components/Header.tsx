import React, { useState } from 'react';
import {
  Activity,
  Bell,
  Hospital,
  House,
  LogOut,
  Menu,
  PhoneCall,
  Plus,
  Stethoscope,
  X,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { PageId } from '../types/clinic';
import { BrandMarkIcon } from './MedicalIcons';

export const Header: React.FC = () => {
  const {
    db,
    me,
    page,
    navigate,
    openAuth,
    logout,
    openEmergencyModal,
    openNotificationsModal,
    unreadNotificationCount,
  } = useClinic();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: Array<{
    label: string;
    id: PageId;
    show: boolean;
    icon: React.FC<{ className?: string; strokeWidth?: number }>;
  }> = [
    { label: 'Home', id: 'home', show: true, icon: House },
    { label: 'Find Doctors', id: 'doctors', show: true, icon: Stethoscope },
    { label: 'Find Clinics', id: 'clinics', show: true, icon: Hospital },
    { label: 'Services', id: 'services', show: true, icon: Activity },
  ];

  const isNavActive = (id: PageId) => {
    if (page === id) return true;
    if (id === 'clinics' && page === 'clinic-detail') return true;
    if (id === 'doctors' && page === 'doctor-detail') return true;
    return false;
  };

  const handleNav = (id: PageId) => {
    setMobileOpen(false);
    navigate(id);
  };

  return (
    <header className="no-print sticky top-0 z-40 border-b border-[#CFE0EB] bg-white/90 shadow-[0_4px_20px_rgba(16,43,70,0.06)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-5 lg:px-4 xl:gap-4 xl:px-8">
        {/* Left: Smart Clinic logo + Brand name */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="group flex min-w-0 shrink-0 items-center gap-2 text-left whitespace-nowrap cursor-pointer sm:gap-2.5"
          aria-label="Go to Smart Clinic home"
        >
          <span className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl theme-teal-bg text-white shadow-[0_2px_8px_rgba(13,155,145,0.28)] transition group-hover:scale-[1.04] sm:h-9 sm:w-9">
            <BrandMarkIcon className="h-4.5 w-4.5 sm:h-5 sm:w-5" />
            <span className="absolute -bottom-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full border border-white theme-navy-bg text-white">
              <Plus className="h-2.5 w-2.5" strokeWidth={3.2} aria-hidden="true" />
            </span>
          </span>
          <span className="font-display text-base font-extrabold tracking-tight theme-navy-text whitespace-nowrap sm:text-lg lg:text-base xl:text-lg">
            {db.settings.name || 'Smart Clinic'}
          </span>
        </button>

        {/* Center: Primary navigation with 18px Lucide medical SVG icons */}
        <nav className="hidden items-center gap-0.5 lg:flex xl:gap-1" aria-label="Main navigation">
          {navItems
            .filter((n) => n.show)
            .map((item) => {
              const active = isNavActive(item.id);
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNav(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`group relative inline-flex items-center gap-2 rounded-lg px-2 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer transition xl:px-3 xl:text-sm ${
                    active
                      ? 'theme-teal2-bg theme-navy-text font-semibold'
                      : 'font-medium text-[#516678] hover:bg-brand-bg hover:text-brand-primary'
                  }`}
                >
                  <Icon
                    className={`h-5 w-5 shrink-0 transition-colors ${
                      active
                        ? 'text-[#0D9B91]'
                        : 'text-[#516678] group-hover:text-[#0D9B91]'
                    }`}
                    strokeWidth={1.9}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {active && (
                    <span
                      className="absolute inset-x-2.5 -bottom-[13px] h-0.5 rounded-full theme-teal-bg"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
        </nav>

        {/* Right: Emergency Info + Notifications (when signed in) + Sign In / Sign Up / Dashboard */}
        <div className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2">
          <button
            type="button"
            onClick={openEmergencyModal}
            aria-label="Open emergency information"
            className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2 text-xs font-semibold text-rose-800 whitespace-nowrap cursor-pointer transition hover:border-rose-300 hover:bg-rose-100 xl:px-3"
          >
            <PhoneCall className="h-4 w-4 shrink-0 text-rose-700" strokeWidth={1.9} />
            <span className="hidden xl:inline">Emergency Info</span>
            <span className="xl:hidden">SOS</span>
          </button>

          {me ? (
            <>
              <button
                type="button"
                onClick={openNotificationsModal}
                aria-label={`Notifications (${unreadNotificationCount} unread)`}
                title="Notifications"
                className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-[#193247] cursor-pointer transition hover:border-brand-primary/30 hover:bg-brand-bg"
              >
                <Bell className="h-[18px] w-[18px]" strokeWidth={1.9} />
                {unreadNotificationCount > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white shadow-sm tabular-nums">
                    {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleNav('dashboard')}
                className={`sc-btn shrink-0 lg:px-3 lg:text-xs xl:px-4 xl:text-sm ${
                  page === 'dashboard' ? 'sc-btn-primary' : 'sc-btn-navy'
                }`}
              >
                Dashboard
              </button>
              <button
                type="button"
                onClick={logout}
                aria-label="Sign out"
                title="Sign out"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-[#516678] cursor-pointer transition hover:border-[#C6D4E1] hover:bg-brand-bg hover:text-brand-primary"
              >
                <LogOut className="h-[18px] w-[18px]" strokeWidth={1.9} />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth(undefined, undefined, 'login')}
                className={`sc-btn shrink-0 lg:px-3 lg:text-xs xl:px-4 xl:text-sm ${
                  page === 'signin' ? 'sc-btn-primary' : 'sc-btn-secondary'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuth(undefined, undefined, 'signup')}
                className={`sc-btn shrink-0 lg:px-3 lg:text-xs xl:px-4 xl:text-sm ${
                  page === 'signup' ? 'sc-btn-primary' : 'sc-btn-navy'
                }`}
              >
                Sign Up
              </button>
            </>
          )}
        </div>

        {/* Mobile / tablet emergency + notifications + hamburger menu button */}
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 lg:hidden">
          <button
            type="button"
            onClick={openEmergencyModal}
            aria-label="Open emergency information"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-800 whitespace-nowrap cursor-pointer transition hover:bg-rose-100"
          >
            <PhoneCall className="h-[18px] w-[18px] text-rose-700" strokeWidth={1.9} />
            <span className="hidden sm:inline">Emergency Info</span>
            <span className="sm:hidden">SOS</span>
          </button>
          {me && (
            <button
              type="button"
              onClick={openNotificationsModal}
              aria-label={`Notifications (${unreadNotificationCount} unread)`}
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-brand-primary cursor-pointer transition hover:bg-brand-bg"
            >
              <Bell className="h-[18px] w-[18px]" strokeWidth={1.9} />
              {unreadNotificationCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white tabular-nums">
                  {unreadNotificationCount > 99 ? '99+' : unreadNotificationCount}
                </span>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileOpen}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-brand-primary cursor-pointer transition hover:bg-brand-bg"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" strokeWidth={1.9} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.9} />
            )}
          </button>
        </div>
      </div>

      {/* Mobile / tablet drawer menu */}
      {mobileOpen && (
        <div className="max-h-[calc(100dvh-4rem)] overflow-y-auto border-t border-[#DCE5EE] bg-white px-4 pb-5 pt-3 shadow-[0_12px_28px_rgba(16,43,70,0.10)] lg:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {navItems
              .filter((n) => n.show)
              .map((item) => {
                const active = isNavActive(item.id);
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNav(item.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`group flex items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-sm cursor-pointer transition ${
                      active
                        ? 'theme-teal2-bg theme-navy-text font-semibold'
                        : 'font-medium text-[#193247] hover:bg-brand-bg'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Icon
                        className={`h-5 w-5 shrink-0 transition-colors ${
                          active
                            ? 'text-[#0D9B91]'
                            : 'text-[#516678] group-hover:text-[#0D9B91]'
                        }`}
                        strokeWidth={1.9}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                  </button>
                );
              })}
          </nav>

          <div className="mt-4 flex flex-col gap-2.5 border-t border-[#DCE5EE] pt-4 sm:flex-row">
            {me ? (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('dashboard')}
                  className="sc-btn sc-btn-navy flex-1"
                >
                  Open Dashboard ({me.role})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    logout();
                  }}
                  className="sc-btn sc-btn-secondary flex-1"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuth(undefined, undefined, 'login');
                  }}
                  className="sc-btn sc-btn-secondary flex-1"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    openAuth(undefined, undefined, 'signup');
                  }}
                  className="sc-btn sc-btn-navy flex-1"
                >
                  Sign Up
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
