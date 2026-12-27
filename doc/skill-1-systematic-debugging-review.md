# Skill 1 Review — Systematic Debugging

**Skill Reference:** `systematic-debugging` (`SKILL_4dde5f76.md`)  
**Core Law:** *"NO FIXES WITHOUT ROOT CAUSE INVESTIGATION FIRST."*

---

## 1. What Was Earlier (Before Implementing Systematic Debugging)

Prior to enforcing the four-phase `systematic-debugging` discipline (`Root Cause Investigation` → `Pattern Analysis` → `Hypothesis and Testing` → `Implementation`):

- **Symptom-level assumptions risked masking root causes**: When auditing multi-file React + Express + storage utilities, it was easy to guess why a UI badge, filter, or weekly metric might misbehave and patch call sites blindly.
- **Concrete bugs remained hidden in working-looking paths**:
  1. **Timezone boundary bug (`src/utils/storage.ts`)**: `acceptedLastWeek(record, start, end)` used `event.at.slice(0, 10)` on UTC ISO strings while `previousWeek()` generated `start` and `end` in local calendar time (`todayKey()` / `dayOffset()`). In non-UTC timezones such as IST (`UTC+5:30`), a Monday `01:00 AM` local acceptance (`2026-12-20T19:30:00.000Z`) produced UTC date `2026-12-20` and was wrongly counted inside the previous Monday–Sunday week.
  2. **Directory filter counter mismatch (`src/pages/DoctorsPage.tsx`)**: `DoctorsPage` counted `(doctorSearch.length > 0 ? 1 : 0)` in `activeFilterCount`, whereas its filter predicate checked `doctorSearch.trim().toLowerCase()` and `ClinicsPage.tsx` counted `Boolean(clinicSearch.trim())`. Typing spaces inflated the active filter count without filtering results.
  3. **Incomplete visit-type options (`src/components/dashboards/DoctorDashboard.tsx`)**: `visitTypeOptions` was derived exclusively from `todayWorkingList`, stripping historical or upcoming visit types from the dropdown whenever a doctor switched scope to `All`, `Upcoming`, `Completed`, `Previous Week`, or `Custom Date Range`.
  4. **Stale component state on entity switch (`src/components/ClinicPaymentsSettingsPanels.tsx`)**: `autoRenewConsent` initialized from `useState(Boolean(subscription?.autoRenew))` without reacting to prop updates if `clinic.id` or `subscription?.autoRenew` changed while mounted.
  5. **Unchecked status-update return values in decline modals (`src/components/dashboards/ReceptionistDashboard.tsx`, `src/components/SmartCalendar.tsx`)**: Handlers called `updateAppointmentStatus(...)` and immediately cleared/closed the decline modal without checking `res.ok`.

---

## 2. What Changed After Implementing Systematic Debugging

Following **Phase 1 (Trace Data Flow)**, **Phase 2 (Compare Against Working Examples)**, **Phase 3 (Single Hypothesis Testing)**, and **Phase 4 (Minimal Root-Cause Fix)**:

### A. Verified Root Causes Fixed (Minimal Single-Purpose Changes)
1. **Local Date Normalization in `src/utils/storage.ts`**:
   - Traced `previousWeek()` → `dayOffset()` (local `Date`) vs `acceptedLastWeek()` (`event.at.slice(0, 10)` UTC).
   - Added `toLocalDateKey(isoOrDate)` to convert ISO timestamps into local `YYYY-MM-DD` keys before comparing against `[start, end]`.
2. **Consistent Whitespace Handling in `src/pages/DoctorsPage.tsx`**:
   - Compared `DoctorsPage.tsx` against `ClinicsPage.tsx` (Phase 2 Pattern Analysis).
   - Changed `doctorSearch.length > 0` to `doctorSearch.trim().length > 0` in `activeFilterCount`.
3. **Full Managed Scope for Visit Types in `src/components/dashboards/DoctorDashboard.tsx`**:
   - Traced `visitTypeOptions` feeding the `AppointmentFilterBar` in `Today's Patients & Visit History`.
   - Switched source from `todayWorkingList` to `doctorManagedAppointments`.
4. **Prop-Synced Consent State in `src/components/ClinicPaymentsSettingsPanels.tsx`**:
   - Compared against `HospitalAdminDashboard.tsx` and `ReceptionistDashboard.tsx` (which already synced local form state via `useEffect`).
   - Added `useEffect(() => { setAutoRenewConsent(Boolean(subscription?.autoRenew)); }, [clinic.id, subscription?.autoRenew])`.
5. **Failure-Safe Modal Handling in `ReceptionistDashboard.tsx` & `SmartCalendar.tsx`**:
   - Traced `ClinicContext.updateAppointmentStatus` return contract (`{ ok: true; appointment } | { ok: false; error }`).
   - Guarded modal dismissal and reason reset inside `if (res.ok)` so failed transitions preserve the user's entered decline reason instead of silently closing.

### B. False Positives Avoided via Root-Cause & Pattern Analysis
- **`PatientDashboard` and `DoctorDashboard` profile form sync**: Inspected `src/pages/DashboardPage.tsx` (lines 423 and 425) and verified both already mount with `key={me.id}` and `key={me.doctorId || me.id}`, forcing clean remounts when switching accounts. Adding redundant effects was unnecessary.
- **Toast notifications on `updateAppointmentStatus` failures**: Inspected `src/context/ClinicContext.tsx` (lines 1872–1910) and confirmed `updateAppointmentStatus` already calls `notify(msg, 'error' | 'info')` for every invalid/expired/blocked state transition. Adding duplicate `notify()` calls in `SmartCalendar` or `AppointmentTable` would have caused double toasts — only preserving UI form/modal state on `!res.ok` was genuinely needed.
- **Walk-in slot selection (`WalkInModal.tsx`)**: Confirmed desk walk-ins intentionally allow selecting earlier same-day slots at the reception counter; left untouched.

---

## 3. How It Is Impacting the Application

- **Eliminates Silent Data & Reporting Skew**: Clinic receptionists and administrators using Smart Clinic in India (`UTC+5:30`) or any non-UTC timezone now see accurate `Last Week` acceptance counts without midnight UTC boundary leakage.
- **Prevents Lost User Input**: If an appointment transition is rejected (e.g., deadline expired or already updated), receptionists and doctors keep their decline reason open rather than losing typed text.
- **Accurate Filtering Across Doctor History**: Doctors reviewing past or upcoming consultations can filter by any visit type present in their appointments, not just today's queue.
- **Zero Collateral Churn**: Because root-cause analysis isolated real defects from working patterns, no unrelated UI components, styles, or business rules were disturbed.

---

## 4. Verification Snapshot

- `acceptedLastWeek` timezone bug was reproduced under `TZ=Asia/Kolkata npx tsx --test tests/smartClinic.test.ts` (observed FAIL: `true !== false`), fixed in `src/utils/storage.ts`, and re-verified passing (`9/9` pass).
- Full TypeScript check (`npm run lint` / `tsc --noEmit`) and production build (`vite build`) passed with zero errors after all 5 fixes.
