-- Smart Clinic PostgreSQL Schema for Supabase (Idempotent & Non-Destructive)
-- Safe to run on both fresh and existing databases: preserves all existing rows.
-- Run this in: Supabase Dashboard -> SQL Editor -> New query -> Run

-- 1. Public site settings (non-sensitive branding & theme)
create table if not exists public.public_settings (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,64}$'),
  name text not null check (char_length(name) between 1 and 100),
  hero_heading text not null check (char_length(hero_heading) between 1 and 160),
  hero_description text not null default '' check (char_length(hero_description) <= 400),
  palette text not null check (palette in ('Ocean', 'Forest', 'Indigo', 'Crimson', 'SlateAmber', 'Custom')),
  primary_color text not null check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color text not null check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  accent_color text not null check (accent_color ~ '^#[0-9a-fA-F]{6}$'),
  background_color text not null check (background_color ~ '^#[0-9a-fA-F]{6}$'),
  contact boolean not null default true,
  availability boolean not null default true,
  featured_clinic_ids jsonb not null default '[]'::jsonb,
  featured_doctor_ids jsonb not null default '[]'::jsonb,
  contact_info jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.public_settings
  add column if not exists featured_clinic_ids jsonb not null default '[]'::jsonb,
  add column if not exists featured_doctor_ids jsonb not null default '[]'::jsonb,
  add column if not exists contact_info jsonb not null default '{}'::jsonb;

-- 2. User profiles (Patients, Doctors, Receptionists, Clinic Heads, Website Admin)
create table if not exists public.users (
  uid text primary key check (uid ~ '^[a-zA-Z0-9_-]{1,128}$'),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 180),
  phone text check (phone is null or char_length(phone) <= 30),
  age text check (age is null or char_length(age) <= 10),
  gender text check (gender is null or char_length(gender) <= 24),
  role text not null default 'Patient' check (role in ('Admin', 'Hospital Admin', 'Receptionist', 'Doctor', 'Patient')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_users_email_lower on public.users (lower(email));

-- 3. Clinics & Hospitals directory
create table if not exists public.clinics (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  owner_uid text not null references public.users(uid) on delete restrict,
  name text not null check (char_length(name) between 2 and 140),
  type text not null check (type in ('Large Hospital', 'Small Clinic')),
  city text not null check (char_length(city) between 1 and 80),
  area text check (area is null or char_length(area) <= 80),
  address text not null check (char_length(address) between 3 and 260),
  specialty text not null check (char_length(specialty) between 1 and 80),
  specialties jsonb not null default '[]'::jsonb,
  timings text not null check (char_length(timings) between 1 and 120),
  status text not null default 'Open' check (status in ('Open', 'Temporarily Closed')),
  receptionist boolean not null default false,
  receptionist_name text check (receptionist_name is null or char_length(receptionist_name) <= 120),
  receptionist_phone text check (receptionist_phone is null or char_length(receptionist_phone) <= 40),
  phone text check (phone is null or char_length(phone) <= 40),
  whatsapp_phone text check (whatsapp_phone is null or char_length(whatsapp_phone) <= 40),
  email text check (email is null or char_length(email) <= 180),
  description text not null default '' check (char_length(description) <= 600),
  lat double precision,
  lon double precision,
  payment_setup jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.clinics
  add column if not exists specialties jsonb not null default '[]'::jsonb,
  add column if not exists receptionist_name text,
  add column if not exists receptionist_phone text,
  add column if not exists lat double precision,
  add column if not exists lon double precision,
  add column if not exists payment_setup jsonb;

create index if not exists idx_clinics_owner_uid on public.clinics(owner_uid);
create index if not exists idx_clinics_active on public.clinics(active);

-- 4. Clinic staff RBAC memberships (Clinic Heads, Receptionists, Doctors)
create table if not exists public.clinic_staff (
  clinic_id text not null references public.clinics(id) on delete cascade,
  uid text not null references public.users(uid) on delete cascade,
  role text not null check (role in ('Hospital Admin', 'Receptionist', 'Doctor')),
  doctor_id text check (doctor_id is null or doctor_id ~ '^[a-zA-Z0-9_-]{0,128}$'),
  name text not null check (char_length(name) between 1 and 120),
  email text check (email is null or char_length(email) <= 180),
  phone text check (phone is null or char_length(phone) <= 40),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (clinic_id, uid)
);

alter table public.clinic_staff
  add column if not exists email text,
  add column if not exists phone text;

create index if not exists idx_clinic_staff_uid on public.clinic_staff(uid);

-- 4b. Pre-assigned staff invites (automatically claimed on first verified sign-in by email)
create table if not exists public.staff_invites (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  clinic_id text not null references public.clinics(id) on delete cascade,
  email text not null check (char_length(email) between 3 and 180),
  role text not null check (role in ('Hospital Admin', 'Receptionist', 'Doctor')),
  doctor_id text check (doctor_id is null or doctor_id ~ '^[a-zA-Z0-9_-]{0,128}$'),
  name text not null check (char_length(name) between 1 and 120),
  phone text check (phone is null or char_length(phone) <= 40),
  active boolean not null default true,
  claimed_uid text references public.users(uid) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_staff_invites_unique_email_role
  on public.staff_invites (clinic_id, lower(email), role);

-- 5. Doctors directory
create table if not exists public.doctors (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  clinic_id text not null references public.clinics(id) on delete cascade,
  user_uid text references public.users(uid) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  specialty text not null check (char_length(specialty) between 1 and 80),
  qualification text check (qualification is null or char_length(qualification) <= 140),
  experience text check (experience is null or char_length(experience) <= 40),
  reg text check (reg is null or char_length(reg) <= 60),
  languages text check (languages is null or char_length(languages) <= 120),
  fee text not null check (char_length(fee) between 1 and 30),
  days text not null check (char_length(days) between 1 and 80),
  hours text not null check (char_length(hours) between 1 and 80),
  intro text not null default '' check (char_length(intro) <= 600),
  city text not null check (char_length(city) between 1 and 80),
  gender text check (gender is null or gender in ('Male', 'Female', 'Other')),
  photo_removed boolean not null default false,
  photo_consent boolean not null default true,
  today boolean not null default true,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.doctors
  add column if not exists photo_removed boolean not null default false,
  add column if not exists photo_consent boolean not null default true;

create index if not exists idx_doctors_clinic_id on public.doctors(clinic_id);
create index if not exists idx_doctors_active on public.doctors(active);
create index if not exists idx_doctors_user_uid on public.doctors(user_uid);

-- 5b. Dedicated Doctor Availability schedules (days, consulting hours, blocked dates, slot duration)
create table if not exists public.doctor_availability (
  doctor_id text primary key references public.doctors(id) on delete cascade,
  clinic_id text not null references public.clinics(id) on delete cascade,
  working_days text not null default 'Mon–Sat' check (char_length(working_days) between 1 and 80),
  working_hours text not null default '9:00 AM–1:00 PM' check (char_length(working_hours) between 1 and 80),
  available_today boolean not null default true,
  blocked_dates jsonb not null default '[]'::jsonb,
  slot_duration_mins integer not null default 30 check (slot_duration_mins between 10 and 120),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doctor_availability_clinic_id on public.doctor_availability(clinic_id);

-- 6. Appointments (with status, sequential token numbers, workflow routing, & timeline events)
create table if not exists public.appointments (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  patient_uid text not null references public.users(uid) on delete restrict,
  patient_name text not null check (char_length(patient_name) between 1 and 120),
  age text check (age is null or char_length(age) <= 10),
  gender text check (gender is null or char_length(gender) <= 24),
  mobile text check (mobile is null or char_length(mobile) <= 30),
  doctor_id text not null references public.doctors(id) on delete restrict,
  clinic_id text not null references public.clinics(id) on delete restrict,
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  time text not null check (time ~ '^\d{2}:\d{2}$'),
  visit_type text not null check (char_length(visit_type) between 1 and 60),
  reason text not null default '' check (char_length(reason) <= 400),
  status text not null check (status in ('Pending', 'Accepted', 'Completed', 'Cancelled')),
  token integer not null default 0 check (token between 0 and 9999),
  route text not null check (route in ('Receptionist', 'Doctor')),
  booking_source text not null check (booking_source in ('online', 'walk_in')),
  walk_in boolean not null default false,
  fee_inr integer not null default 0 check (fee_inr between 0 and 500000),
  payment_status text not null default 'Unpaid' check (payment_status in ('Unpaid', 'Processing', 'Paid', 'Failed', 'Refund Pending', 'Refunded')),
  payment_method text not null default 'clinic' check (payment_method in ('razorpay', 'clinic')),
  payment_id text check (payment_id is null or char_length(payment_id) <= 128),
  accepted_date text check (accepted_date is null or char_length(accepted_date) <= 64),
  confirmation_deadline_at text check (confirmation_deadline_at is null or char_length(confirmation_deadline_at) <= 64),
  slot_expired_processed boolean not null default false,
  events jsonb not null default '[]'::jsonb,
  cancellation_reason text check (cancellation_reason is null or char_length(cancellation_reason) <= 300),
  admin_note text check (admin_note is null or char_length(admin_note) <= 400),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.appointments
  add column if not exists walk_in boolean not null default false,
  add column if not exists accepted_date text,
  add column if not exists confirmation_deadline_at text,
  add column if not exists slot_expired_processed boolean not null default false,
  add column if not exists events jsonb not null default '[]'::jsonb;

create index if not exists idx_appointments_patient_uid on public.appointments(patient_uid);
create index if not exists idx_appointments_clinic_date on public.appointments(clinic_id, date);
create index if not exists idx_appointments_doctor_date on public.appointments(doctor_id, date);

-- Prevent double-booking of active slots for the same doctor, date, and time at database level
create unique index if not exists idx_appointments_unique_active_slot
  on public.appointments (doctor_id, date, time)
  where (status <> 'Cancelled');

-- 7. Scoped notifications
create table if not exists public.notifications (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  sender_uid text not null references public.users(uid) on delete cascade,
  recipient_uid text not null check (char_length(recipient_uid) <= 128),
  clinic_id text not null default '' check (char_length(clinic_id) <= 128),
  doctor_id text check (doctor_id is null or char_length(doctor_id) <= 128),
  appointment_id text references public.appointments(id) on delete set null,
  category text not null check (category in ('booking', 'acceptance', 'cancellation', 'completion', 'profile', 'payment', 'refund', 'subscription')),
  title text not null check (char_length(title) between 1 and 140),
  message text not null check (char_length(message) between 1 and 500),
  target_roles jsonb not null default '["Patient","Doctor","Receptionist","Hospital Admin","Admin"]'::jsonb,
  read boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.notifications
  add column if not exists doctor_id text,
  add column if not exists target_roles jsonb not null default '["Patient","Doctor","Receptionist","Hospital Admin","Admin"]'::jsonb;

create index if not exists idx_notifications_recipient_uid on public.notifications(recipient_uid);
create index if not exists idx_notifications_clinic_id on public.notifications(clinic_id);

-- 8. Payments & refunds (Demo or Live Razorpay + Clinic Desk payments)
create table if not exists public.payments (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  appointment_id text not null references public.appointments(id) on delete restrict,
  clinic_id text not null references public.clinics(id) on delete restrict,
  doctor_id text references public.doctors(id) on delete set null,
  patient_uid text not null references public.users(uid) on delete restrict,
  patient_name text not null default '' check (char_length(patient_name) <= 120),
  amount_inr integer not null check (amount_inr between 1 and 500000),
  method text not null check (method in ('razorpay', 'clinic')),
  provider text not null default 'Clinic Desk' check (provider in ('Razorpay', 'Clinic Desk')),
  mode text not null check (mode in ('demo', 'live')),
  status text not null check (status in ('Unpaid', 'Processing', 'Paid', 'Failed', 'Refund Pending', 'Refunded')),
  refund_status text not null default 'None' check (refund_status in ('None', 'Refund Pending', 'Refunded', 'Failed')),
  order_id text check (order_id is null or char_length(order_id) <= 128),
  provider_payment_id text check (provider_payment_id is null or char_length(provider_payment_id) <= 128),
  idempotency_key text check (idempotency_key is null or char_length(idempotency_key) <= 128),
  collected_at text check (collected_at is null or char_length(collected_at) <= 64),
  collected_by text check (collected_by is null or char_length(collected_by) <= 120),
  collection_method_note text check (collection_method_note is null or char_length(collection_method_note) <= 200),
  settlement_status text not null default 'Pending Onboarding' check (settlement_status in ('Pending Onboarding', 'On Hold', 'Active', 'Settled')),
  route_transfer_id text check (route_transfer_id is null or char_length(route_transfer_id) <= 128),
  refund_id text check (refund_id is null or char_length(refund_id) <= 128),
  refund_amount_inr integer check (refund_amount_inr is null or (refund_amount_inr >= 0 and refund_amount_inr <= amount_inr)),
  refund_requested_at text check (refund_requested_at is null or char_length(refund_requested_at) <= 64),
  refund_confirmed_at text check (refund_confirmed_at is null or char_length(refund_confirmed_at) <= 64),
  refund_failure_reason text check (refund_failure_reason is null or char_length(refund_failure_reason) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.payments
  add column if not exists doctor_id text,
  add column if not exists patient_name text not null default '',
  add column if not exists provider text not null default 'Clinic Desk',
  add column if not exists idempotency_key text,
  add column if not exists collected_at text,
  add column if not exists collected_by text,
  add column if not exists collection_method_note text,
  add column if not exists settlement_status text not null default 'Pending Onboarding',
  add column if not exists route_transfer_id text,
  add column if not exists refund_requested_at text,
  add column if not exists refund_confirmed_at text,
  add column if not exists refund_failure_reason text;

create index if not exists idx_payments_patient_uid on public.payments(patient_uid);
create index if not exists idx_payments_clinic_id on public.payments(clinic_id);
create index if not exists idx_payments_appointment_id on public.payments(appointment_id);

-- 9. Editable subscription plans catalog
create table if not exists public.subscription_plans (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,80}$'),
  code text not null check (code in ('small_clinic', 'small_with_receptionist', 'large_hospital')),
  name text not null check (char_length(name) between 1 and 120),
  price_inr integer not null check (price_inr between 0 and 500000),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly')),
  eligible_clinic_type text not null check (eligible_clinic_type in ('Large Hospital', 'Small Clinic')),
  requires_receptionist boolean,
  description text not null default '' check (char_length(description) <= 400),
  features jsonb not null default '[]'::jsonb,
  active boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 10. Clinic subscriptions
create table if not exists public.subscriptions (
  id text primary key check (id ~ '^[a-zA-Z0-9_-]{1,128}$'),
  clinic_id text not null references public.clinics(id) on delete cascade,
  plan_id text not null check (char_length(plan_id) between 1 and 80),
  plan_name text not null check (char_length(plan_name) between 1 and 120),
  amount_inr integer not null check (amount_inr between 0 and 500000),
  billing_cycle text not null check (billing_cycle in ('monthly', 'yearly')),
  status text not null check (status in ('Pending', 'Active', 'Past Due', 'Expired', 'Cancelled')),
  auto_renew boolean not null default false,
  consent_accepted boolean not null default false,
  admin_approved boolean not null default true,
  mode text not null check (mode in ('demo', 'live')),
  started_at text,
  current_period_end text,
  next_renewal_date text,
  cancelled_at text,
  last_failure_reason text,
  payment_history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscriptions
  add column if not exists consent_accepted boolean not null default false,
  add column if not exists admin_approved boolean not null default true,
  add column if not exists started_at text,
  add column if not exists current_period_end text,
  add column if not exists next_renewal_date text,
  add column if not exists cancelled_at text,
  add column if not exists last_failure_reason text,
  add column if not exists payment_history jsonb not null default '[]'::jsonb;

create index if not exists idx_subscriptions_clinic_id on public.subscriptions(clinic_id);

-- Enable Row Level Security (RLS) on every table.
-- Public reads are restricted strictly to active catalog rows & subscription plans;
-- all private reads and writes go through the authenticated Smart Clinic server
-- (using SUPABASE_SERVICE_ROLE_KEY after verifying the caller's auth token).
alter table public.public_settings enable row level security;
alter table public.users enable row level security;
alter table public.clinics enable row level security;
alter table public.clinic_staff enable row level security;
alter table public.staff_invites enable row level security;
alter table public.doctors enable row level security;
alter table public.doctor_availability enable row level security;
alter table public.appointments enable row level security;
alter table public.notifications enable row level security;
alter table public.payments enable row level security;
alter table public.subscription_plans enable row level security;
alter table public.subscriptions enable row level security;

drop policy if exists "Public can read site settings" on public.public_settings;
create policy "Public can read site settings"
  on public.public_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read active clinics" on public.clinics;
create policy "Public can read active clinics"
  on public.clinics for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Public can read active doctors" on public.doctors;
create policy "Public can read active doctors"
  on public.doctors for select
  to anon, authenticated
  using (active = true);

drop policy if exists "Public can read doctor availability" on public.doctor_availability;
create policy "Public can read doctor availability"
  on public.doctor_availability for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can read active subscription plans" on public.subscription_plans;
create policy "Public can read active subscription plans"
  on public.subscription_plans for select
  to anon, authenticated
  using (active = true);

-- Ensure Supabase service_role and public catalog policies have required schema & table grants
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
grant select on
  public.public_settings,
  public.clinics,
  public.doctors,
  public.doctor_availability,
  public.subscription_plans
  to anon, authenticated;

