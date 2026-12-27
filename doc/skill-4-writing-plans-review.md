# Skill 4 Review — Writing Plans

**Skill Reference:** `writing-plans` (`SKILL__3__8b9dc99f.md`)  
**Core Principle:** *"Map out files, interfaces, bite-sized test-first steps, and Review Focus edge cases before touching code."*

---

## 1. What Was Earlier (Before Implementing Writing Plans)

Before adopting `writing-plans`:

- **Broad requests risked uncoordinated edits**: Auditing or extending an application spanning 10+ feature areas (public search, 5 role dashboards, Large/Small clinic workspaces, calendars, AI assistant, payments/subscriptions, Supabase, and responsive CSS) without a written file map and dependency order makes it easy to miss edge cases or break invariants while fixing unrelated areas.
- **No explicit "Review Focus" failure-mode checklist**: Subtle cross-cutting failure modes—like timezone boundaries, whitespace search strings, prop updates across clinic switches, and modal error handling—were not cataloged upfront before modifying files.
- **Variable step granularity**: Verification and testing steps risked being deferred until the very end instead of paired per task (`failing test` → `verify RED` → `minimal code` → `verify GREEN`).

---

## 2. What Changed After Implementing Writing Plans

### A. Structured Audit & Fix Plan
Before making any edits during the audit:
1. **Mapped the Full Architecture & Subsystem Checklist**:
   - **Public Discovery**: `HomePage.tsx`, `HomeSearchSection.tsx`, `DoctorsPage.tsx`, `ClinicsPage.tsx`, `ServicesPage.tsx`, `DoctorDetailPage.tsx`, `ClinicDetailPage.tsx`, `LocationSearchModal.tsx`.
   - **Booking & State Core**: `BookingModal.tsx`, `WalkInModal.tsx`, `AppointmentDetailPage.tsx`, `AppointmentTable.tsx`, `ClinicContext.tsx`.
   - **Role Dashboards & Workspaces**: `DashboardPage.tsx`, `HospitalAdminDashboard.tsx`, `ReceptionistDashboard.tsx`, `DoctorDashboard.tsx`, `PatientDashboard.tsx`, `AdminDashboard.tsx`, `ClinicWorkspacePage.tsx`, `LargeClinicWorkspaceCards.tsx`, `SmallClinicWorkspaceCards.tsx`.
   - **Scheduling, AI & Billing**: `SmartCalendar.tsx`, `AppointmentFilterBar.tsx`, `storage.ts`, `appointmentFilters.ts`, `payments.ts`, `ClinicPaymentsSettingsPanels.tsx`, `AdminPaymentPanels.tsx`, `aiDoctorFinder.ts`, `server.ts`.
   - **Data & Config**: `firebase/cloudSync.ts`, `server/supabase.ts`, `src/lib/supabaseApi.ts`, `index.css`.
2. **Global Constraints Locked In Upfront**:
   - Preserve current design, colors, icons, images, layouts, roles, and business logic.
   - Keep skill files excluded from website routes/UI.
   - Keep demo payments in demo mode; do not alter external records.
3. **Defined "Review Focus" Failure Modes**:
   - Date/timezone off-by-one between UTC ISO strings and local week boundaries.
   - Whitespace-only query strings inflating filter counters.
   - Scope-restricted dropdown options (`todayWorkingList` vs `doctorManagedAppointments`).
   - Stale React form/consent state when clinic or subscription props change.
   - Unchecked return objects `{ ok, error }` closing modals on failure.
4. **Tracked Live Execution Steps**:
   - Used ordered milestones (`Inspect Smart Clinic codebase and features` → `Write failing tests for confirmed bugs` → `Apply minimal root-cause fixes` → `Run tests, server checks, build, and lint` → `Deliver final 5-section audit report`) so work stayed bounded and verifiable.

---

## 3. How It Is Impacting the Application

- **Zero Scope Creep During Maintenance**: Because files, constraints, and tasks were bounded upfront, the audit fixed 5 genuine bugs without accidentally altering Smart Clinic's visual styling, role menus, or demo payment safeguards.
- **Faster, Safer Multi-Step Feature Delivery Going Forward**: Any upcoming Smart Clinic milestone (such as wiring live Supabase sync end-to-end, adding prescription slips, or extending clinic onboarding) now follows a clear template: file map, exact TypeScript interfaces, Review Focus edge cases, and TDD step checklists before writing code.
- **Clear Separation Between Audit-Only Fixes and Future Features**: Kept planning artifacts outside the website bundle while establishing repeatable plan hygiene for future maintainers.
