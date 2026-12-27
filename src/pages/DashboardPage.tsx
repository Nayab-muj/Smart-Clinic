import React, { useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Calendar,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Headset,
  Hospital,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Stethoscope,
  UserRound,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { DashboardTab, Role } from '../types/clinic';
import { useClinic } from '../context/ClinicContext';
import { PatientDashboard } from '../components/dashboards/PatientDashboard';
import { ReceptionistDashboard } from '../components/dashboards/ReceptionistDashboard';
import { DoctorDashboard } from '../components/dashboards/DoctorDashboard';
import { HospitalAdminDashboard } from '../components/dashboards/HospitalAdminDashboard';
import { AdminDashboard } from '../components/dashboards/AdminDashboard';
import { OceanWaves } from '../components/OceanWaves';

interface NavTabDef {
  id: DashboardTab;
  label: string;
  icon: React.FC<{ className?: string; strokeWidth?: number }>;
}

function getTabsForRole(role: Role): NavTabDef[] {
  switch (role) {
    case 'Hospital Admin':
      return [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'Doctors', label: 'Doctors', icon: Stethoscope },
        { id: 'Appointments', label: 'Appointments', icon: CalendarDays },
        { id: 'My Calendar', label: 'My Calendar', icon: Calendar },
        { id: 'Clinic Profile', label: 'Clinic Profile', icon: Hospital },
        { id: 'Receptionist', label: 'Receptionist', icon: Headset },
        { id: 'Subscription & Billing', label: 'Subscription & Billing', icon: CreditCard },
        { id: 'Settings', label: 'Settings', icon: Settings },
      ];
    case 'Receptionist':
      return [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'Appointment Requests', label: 'Appointment Requests', icon: ClipboardList },
        { id: 'Appointments', label: 'Appointments', icon: CalendarDays },
        { id: 'My Calendar', label: 'My Calendar', icon: Calendar },
        { id: 'Profile', label: 'Profile', icon: UserRound },
      ];
    case 'Doctor':
      return [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: "Today's Patients", label: "Today's Patients", icon: Users },
        { id: 'My Calendar', label: 'My Calendar', icon: Calendar },
        { id: 'My Profile', label: 'My Profile', icon: UserRound },
      ];
    case 'Patient':
      return [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'My Appointments', label: 'My Appointments', icon: CalendarDays },
        { id: 'My Calendar', label: 'My Calendar', icon: Calendar },
        { id: 'My Profile', label: 'My Profile', icon: UserRound },
        { id: 'Find Doctors', label: 'Find Doctors', icon: Stethoscope },
      ];
    case 'Admin':
      return [
        { id: 'Overview', label: 'Overview', icon: LayoutDashboard },
        { id: 'Clinics', label: 'Clinics', icon: Hospital },
        { id: 'Doctors', label: 'Doctors', icon: Stethoscope },
        { id: 'Receptionists', label: 'Receptionists', icon: Headset },
        { id: 'Patients', label: 'Patients', icon: Users },
        { id: 'Appointments', label: 'Appointments', icon: CalendarDays },
        { id: 'My Calendar', label: 'My Calendar', icon: Calendar },
        { id: 'Billing & Payments', label: 'Billing & Payments', icon: Wallet },
        { id: 'Website Settings', label: 'Website Settings', icon: Settings },
      ];
  }
}

function normalizeTabForRole(role: Role, rawTab: DashboardTab): DashboardTab {
  if (role === 'Patient') {
    if (rawTab === 'Appointments' || rawTab === 'History') return 'My Appointments';
    if (rawTab === 'My profile') return 'My Profile';
  }
  if (role === 'Hospital Admin') {
    if (rawTab === 'Clinic Calendar') return 'My Calendar';
    if (rawTab === 'Clinic details') return 'Clinic Profile';
    if (rawTab === 'History') return 'Appointments';
  }
  if (role === 'Receptionist') {
    if (rawTab === 'New Requests') return 'Appointment Requests';
    if (rawTab === 'Clinic Calendar') return 'My Calendar';
    if (
      rawTab === "Today's Appointments" ||
      rawTab === 'Accepted Appointments' ||
      rawTab === 'History'
    ) {
      return 'Appointments';
    }
  }
  if (role === 'Doctor') {
    if (rawTab === 'My Schedule') return 'My Calendar';
    if (
      rawTab === "Today's Appointments" ||
      rawTab === 'Upcoming Appointments' ||
      rawTab === 'Pending Requests' ||
      rawTab === 'Pending requests' ||
      rawTab === 'History'
    ) {
      return "Today's Patients";
    }
    if (
      rawTab === 'Availability' ||
      rawTab === 'My profile' ||
      rawTab === 'Clinic Information'
    ) {
      return 'My Profile';
    }
  }
  if (role === 'Admin') {
    if (rawTab === 'Platform Calendar') return 'My Calendar';
    if (rawTab === 'Theme Settings' || rawTab === 'Website settings') return 'Website Settings';
    if (rawTab === 'History') return 'Appointments';
  }
  return rawTab;
}

export const DashboardPage: React.FC = () => {
  const { me, activeTab, setActiveTab, getClinic, openAuth, openClinicWorkspace, navigate, logout } =
    useClinic();
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Close mobile drawer with Escape key
  useEffect(() => {
    if (!mobileSidebarOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileSidebarOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [mobileSidebarOpen]);

  if (!me) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-brand-primary">
          Sign in to open a dashboard
        </h1>
        <p className="mt-2 text-sm text-[#516678]">
          Choose a Patient, Hospital / Clinic, or Website Admin demo workspace to continue.
        </p>
        <button type="button" onClick={() => openAuth()} className="sc-btn sc-btn-primary mt-5">
          Sign in / Sign up
        </button>
      </div>
    );
  }

  const clinic = me.clinicId ? getClinic(me.clinicId) : undefined;
  const tabs = getTabsForRole(me.role);
  const normalizedTab = normalizeTabForRole(me.role, activeTab);
  const currentTab = tabs.some((t) => t.id === normalizedTab) ? normalizedTab : 'Overview';

  const roleLabel =
    me.role === 'Hospital Admin'
      ? 'Clinic Head'
      : me.role === 'Admin'
        ? 'Website Admin'
        : me.role;

  const renderSidebarContent = () => (
    <>
      <nav
        className="mt-3 flex flex-1 flex-col gap-1"
        aria-label="Dashboard sections"
      >
        {tabs.map(({ id, label, icon: Icon }) => {
          const active = currentTab === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => {
                setMobileSidebarOpen(false);
                if (id === 'Find Doctors') {
                  navigate('doctors');
                  return;
                }
                setActiveTab(id);
              }}
              className={`group inline-flex shrink-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm whitespace-nowrap cursor-pointer transition lg:py-2 ${
                active
                  ? 'theme-teal2-bg theme-navy-text font-semibold'
                  : 'font-medium text-[#516678] hover:bg-brand-bg hover:text-brand-primary'
              }`}
            >
              <Icon
                className={`h-5 w-5 shrink-0 transition-colors ${
                  active
                    ? 'text-brand-accent'
                    : 'text-[#516678] group-hover:text-brand-accent'
                }`}
                strokeWidth={1.9}
                aria-hidden="true"
              />
              <span className="truncate">{label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sidebar Footer: Switch Profile, Clinic Workspace (where applicable), Sign Out */}
      <div className="mt-5 flex flex-col gap-2 border-t border-[#DCE5EE] pt-4 lg:mt-6">
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            openAuth(
              me.role === 'Patient'
                ? 'patient'
                : me.role === 'Admin'
                  ? 'admin'
                  : 'clinic'
            );
          }}
          className="sc-btn sc-btn-secondary sc-btn-sm w-full justify-start gap-2"
        >
          <ArrowLeftRight className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          Switch Profile
        </button>
        {clinic && me.role !== 'Admin' && me.role !== 'Patient' && (
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              openClinicWorkspace(clinic.id);
            }}
            className="sc-btn sc-btn-soft sc-btn-sm w-full justify-start gap-2"
          >
            <Hospital className="h-5 w-5 shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
            Clinic Workspace
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setMobileSidebarOpen(false);
            logout();
          }}
          className="sc-btn sc-btn-danger sc-btn-sm w-full justify-start gap-2"
        >
          <LogOut className="h-5 w-5 shrink-0" strokeWidth={1.9} aria-hidden="true" />
          Sign Out
        </button>
      </div>
    </>
  );

  return (
    <div className="relative overflow-x-clip">
      <OceanWaves variant="dashboard-bottom" className="h-24 sm:h-32" />
      <div className="relative z-10 mx-auto max-w-[1400px] px-4 pt-6 pb-24 sm:px-6 lg:px-8 lg:pb-12">
      {/* Mobile Collapsible Drawer Backdrop & Overlay */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Dashboard menu">
          <button
            type="button"
            aria-label="Close menu backdrop"
            onClick={() => setMobileSidebarOpen(false)}
            className="fixed inset-0 cursor-pointer bg-[#102B46]/45 backdrop-blur-[1px]"
          />
          <aside
            id="dashboard-sidebar-drawer"
            className="fixed inset-y-0 left-0 z-10 flex w-[min(296px,86vw)] flex-col overflow-y-auto overscroll-contain border-r border-[#DCE5EE] bg-white p-4 shadow-[0_20px_50px_rgba(16,43,70,0.24)]"
          >
            <div className="flex items-start justify-between gap-3 border-b border-[#DCE5EE] pb-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-wider theme-teal-text">
                  {roleLabel}
                </div>
                <div className="mt-0.5 truncate font-display text-base font-bold text-brand-primary">
                  {me.name}
                </div>
                {clinic && (
                  <div className="mt-0.5 truncate text-xs text-[#516678]">{clinic.name}</div>
                )}
                {me.role === 'Admin' && (
                  <div className="mt-0.5 truncate text-xs text-[#516678]">Platform Governance</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(false)}
                aria-label="Close menu"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] bg-white text-[#516678] cursor-pointer transition hover:bg-brand-bg hover:text-brand-primary"
              >
                <X className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
              </button>
            </div>

            {renderSidebarContent()}
          </aside>
        </div>
      )}

      <div
        className={`grid grid-cols-1 gap-5 lg:gap-6 ${
          desktopSidebarOpen ? 'lg:grid-cols-[248px_minmax(0,1fr)]' : 'lg:grid-cols-[minmax(0,1fr)]'
        }`}
      >
        {/* Desktop Collapsible Sidebar */}
        {desktopSidebarOpen && (
          <aside
            id="dashboard-sidebar-desktop"
            aria-label="Dashboard sidebar"
            className="sc-card hidden lg:sticky lg:top-24 lg:flex lg:min-h-[calc(100vh-8rem)] lg:flex-col lg:self-start lg:p-4"
          >
            <div className="border-b border-[#DCE5EE] pb-4">
              <div className="text-[11px] font-bold uppercase tracking-wider theme-teal-text">
                {roleLabel}
              </div>
              <div className="mt-0.5 truncate font-display text-base font-bold text-brand-primary">
                {me.name}
              </div>
              {clinic && (
                <div className="mt-0.5 truncate text-xs text-[#516678]">{clinic.name}</div>
              )}
              {me.role === 'Admin' && (
                <div className="mt-0.5 truncate text-xs text-[#516678]">Platform Governance</div>
              )}
            </div>

            {renderSidebarContent()}
          </aside>
        )}

        {/* Main Content Viewport (expands full width when desktop sidebar is hidden) */}
        <div className="min-w-0 space-y-5">
          <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-4">
            <div className="flex min-w-0 items-center gap-3">
              {/* Desktop Hide Menu / Show Menu Toggle (always stays visible in header) */}
              <div className="hidden shrink-0 lg:block">
                <button
                  type="button"
                  data-testid="sidebar-toggle-desktop"
                  onClick={() => setDesktopSidebarOpen((open) => !open)}
                  aria-expanded={desktopSidebarOpen}
                  aria-controls="dashboard-sidebar-desktop"
                  className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
                >
                  {desktopSidebarOpen ? (
                    <>
                      <PanelLeftClose className="h-[18px] w-[18px] shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
                      <span>Hide Menu</span>
                    </>
                  ) : (
                    <>
                      <PanelLeftOpen className="h-[18px] w-[18px] shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
                      <span>Show Menu</span>
                    </>
                  )}
                </button>
              </div>

              {/* Mobile Menu Drawer Toggle */}
              <div className="block shrink-0 lg:hidden">
                <button
                  type="button"
                  data-testid="sidebar-toggle-mobile"
                  onClick={() => setMobileSidebarOpen((open) => !open)}
                  aria-expanded={mobileSidebarOpen}
                  aria-controls="dashboard-sidebar-drawer"
                  className="sc-btn sc-btn-secondary sc-btn-sm whitespace-nowrap"
                >
                  {mobileSidebarOpen ? (
                    <>
                      <X className="h-[18px] w-[18px] shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
                      <span>Hide Menu</span>
                    </>
                  ) : (
                    <>
                      <Menu className="h-[18px] w-[18px] shrink-0 text-brand-accent" strokeWidth={1.9} aria-hidden="true" />
                      <span>Menu</span>
                    </>
                  )}
                </button>
              </div>

              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#6E8294]">
                  Dashboard / {roleLabel} / {currentTab}
                </p>
                <h1 className="mt-0.5 truncate font-display text-2xl font-bold tracking-tight text-brand-primary">
                  {currentTab}
                </h1>
              </div>
            </div>

            <div className="hidden items-center gap-2 sm:flex">
              {clinic && me.role !== 'Admin' && (
                <span className="rounded-lg border border-[#DCE5EE] bg-white px-3 py-1.5 text-xs font-semibold text-[#516678]">
                  {clinic.name}
                </span>
              )}
              <span className="rounded-lg border border-brand-accent/25 bg-brand-accent-soft px-3 py-1.5 text-xs font-semibold text-brand-primary">
                {roleLabel}
              </span>
            </div>
          </header>

          {me.role === 'Patient' && <PatientDashboard key={me.id} tab={currentTab} />}
          {me.role === 'Receptionist' && <ReceptionistDashboard tab={currentTab} />}
          {me.role === 'Doctor' && <DoctorDashboard key={me.doctorId || me.id} tab={currentTab} />}
          {me.role === 'Hospital Admin' && <HospitalAdminDashboard tab={currentTab} />}
          {me.role === 'Admin' && <AdminDashboard tab={currentTab} />}
        </div>
      </div>
      </div>
    </div>
  );
};
