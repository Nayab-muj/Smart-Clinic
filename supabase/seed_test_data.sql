-- Smart Clinic Test — Fictional Test Catalog Seed (Idempotent & Non-Destructive)
-- IMPORTANT: Run this ONLY in your "Smart Clinic Test" Supabase project AFTER running supabase/schema.sql.
-- Never run this against a live production database. Every statement uses ON CONFLICT DO NOTHING
-- so existing records are preserved and never overwritten.

-- 1. Public site settings (Ocean theme & featured fictional listings)
insert into public.public_settings (
  id, name, hero_heading, hero_description, palette,
  primary_color, secondary_color, accent_color, background_color,
  contact, availability, featured_clinic_ids, featured_doctor_ids, contact_info
) values (
  'site',
  'Smart Clinic',
  'Clinic care, connected.',
  'Find trusted doctors, discover nearby clinics and hospitals, and book appointments online with clear schedules, instant token numbers, and printable visit slips.',
  'Ocean',
  '#102B46',
  '#173D5D',
  '#0D9B91',
  '#EDF5FA',
  true,
  true,
  '["citycare","littlecare"]'::jsonb,
  '["cc1","cc2","cc3","cc4","cc5","lc1"]'::jsonb,
  '{"address":"100 Feet Road, Indiranagar, Bengaluru, Karnataka","phone":"080-4000-1000 (fictional)","email":"support@smartclinic-demo.example","hours":"Mon–Sat, 8:00 AM–8:00 PM"}'::jsonb
) on conflict (id) do nothing;

-- 2. Fictional test owner user profile
insert into public.users (uid, name, email, role, active)
values (
  'demo_test_owner',
  'Test Clinic Head (Fictional)',
  'clinichead@smartclinic-test.example',
  'Hospital Admin',
  true
) on conflict (uid) do nothing;

-- 3. Fictional clinics & hospitals (all strictly in Demo settlement mode: liveCollectionEnabled = false)
insert into public.clinics (
  id, owner_uid, name, type, city, area, address, specialty, specialties,
  timings, status, receptionist, receptionist_name, receptionist_phone,
  phone, whatsapp_phone, email, description, lat, lon, payment_setup, active
) values
(
  'citycare',
  'demo_test_owner',
  'CityCare',
  'Large Hospital',
  'Bengaluru',
  'Indiranagar',
  '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
  'Multispeciality',
  '["Cardiology","Dermatology","General Medicine","Paediatrics","Orthopaedics","Neurology"]'::jsonb,
  'Mon–Sat, 8:00 AM–8:00 PM',
  'Open',
  true,
  'Sneha Nair',
  '080-4000-1000',
  '080-4000-1000',
  '+91 98450 40000',
  'desk@citycare-demo.example',
  'Fictional multispeciality large clinic in Indiranagar with specialist doctors, compulsory front-desk reception routing, and clinic head oversight.',
  12.978,
  77.64,
  '{"onboardingStatus":"In Review","settlementStatus":"Pending Onboarding","liveCollectionEnabled":false,"acceptanceDeadlineMinutes":30}'::jsonb,
  true
),
(
  'littlecare',
  'demo_test_owner',
  'LittleCare',
  'Small Clinic',
  'Bengaluru',
  'Koramangala',
  '80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka',
  'Family Medicine',
  '["Family Medicine"]'::jsonb,
  'Mon–Sat, 9:00 AM–6:00 PM',
  'Open',
  false,
  null,
  null,
  '080-4000-2001',
  null,
  'care@littlecare-demo.example',
  'Fictional neighbourhood small clinic in Koramangala with Dr. Riya Nair managing appointments and hours directly without a receptionist desk.',
  12.935,
  77.624,
  '{"onboardingStatus":"Not Started","settlementStatus":"Pending Onboarding","liveCollectionEnabled":false,"acceptanceDeadlineMinutes":30}'::jsonb,
  true
),
(
  'sunrise-test',
  'demo_test_owner',
  'Sunrise Health Clinic',
  'Small Clinic',
  'Bengaluru',
  'Whitefield',
  'ITPL Main Road, Whitefield, Bengaluru, Karnataka',
  'Dermatology',
  '["Dermatology","General Medicine"]'::jsonb,
  'Mon–Sat, 9:00 AM–7:00 PM',
  'Open',
  true,
  'Kavitha Rao',
  '080-4000-3001',
  '080-4000-3001',
  null,
  'desk@sunrise-test.example',
  'Fictional small clinic with a dedicated receptionist desk for appointment screening and walk-in registration.',
  12.969,
  77.75,
  '{"onboardingStatus":"Not Started","settlementStatus":"Pending Onboarding","liveCollectionEnabled":false,"acceptanceDeadlineMinutes":30}'::jsonb,
  true
),
(
  'greencross-test',
  'demo_test_owner',
  'GreenCross Care Centre',
  'Large Hospital',
  'Bengaluru',
  'Jayanagar',
  '11th Main Road, 4th Block, Jayanagar, Bengaluru, Karnataka',
  'Multispeciality',
  '["General Medicine","Cardiology","Paediatrics"]'::jsonb,
  'Mon–Sat, 8:30 AM–8:00 PM',
  'Open',
  true,
  'Ramesh Iyer',
  '080-4000-4001',
  '080-4000-4001',
  null,
  'desk@greencross-test.example',
  'Fictional multi-department care centre for testing Clinic Head, Receptionist, Doctor, and Demo payment workflows.',
  12.93,
  77.583,
  '{"onboardingStatus":"Not Started","settlementStatus":"Pending Onboarding","liveCollectionEnabled":false,"acceptanceDeadlineMinutes":30}'::jsonb,
  true
)
on conflict (id) do nothing;

-- 4. Fictional doctors directory
insert into public.doctors (
  id, clinic_id, name, specialty, qualification, experience, reg,
  languages, fee, days, hours, intro, city, gender, photo_removed, photo_consent, today, active
) values
('cc1','citycare','Dr. Aarav Mehta','Cardiology','MBBS, MD, DM (Cardiology)','12 years','KMC-DEMO-1001','English, Hindi','₹700','Mon, Wed, Fri','9:00 AM–1:00 PM','Focused on preventive heart care and patient education.','Bengaluru','Male',false,true,true,true),
('cc2','citycare','Dr. Nisha Rao','Dermatology','MBBS, MD (Dermatology)','9 years','KMC-DEMO-1002','English, Kannada, Hindi','₹600','Mon–Sat','10:00 AM–2:00 PM','Interested in evidence-based skin and hair care.','Bengaluru','Female',false,true,true,true),
('cc3','citycare','Dr. Kabir Shah','General Medicine','MBBS, MD (Internal Medicine)','15 years','KMC-DEMO-1003','English, Hindi, Urdu','₹500','Mon–Sat','9:30 AM–1:30 PM','Provides comprehensive adult primary medical care.','Bengaluru','Male',false,true,false,true),
('cc4','citycare','Dr. Ananya Iyer','Paediatrics','MBBS, MD (Paediatrics)','11 years','KMC-DEMO-1004','English, Kannada, Tamil','₹650','Mon, Tue, Thu, Sat','10:00 AM–1:00 PM','Supports child wellness, growth and preventive care.','Bengaluru','Female',false,true,true,true),
('cc5','citycare','Dr. Rohan Kulkarni','Orthopaedics','MBBS, MS (Orthopaedics)','13 years','KMC-DEMO-1005','English, Kannada, Marathi','₹700','Tue–Sat','11:00 AM–3:00 PM','Works with patients on mobility and joint health.','Bengaluru','Male',false,true,true,true),
('cc6','citycare','Dr. Sara Thomas','Neurology','MBBS, MD, DM (Neurology)','10 years','KMC-DEMO-1006','English, Malayalam, Hindi','₹900','Mon, Wed, Fri','2:00 PM–5:00 PM','Interested in patient-centred neurological care.','Bengaluru','Female',false,true,true,true),
('lc1','littlecare','Dr. Riya Nair','Family Medicine','MBBS, DNB (Family Medicine)','8 years','KMC-DEMO-2001','English, Kannada, Malayalam','₹400','Mon–Sat','9:00 AM–1:00 PM','A fictional family doctor providing primary care consultations at LittleCare.','Bengaluru','Female',false,true,true,true),
('sr1','sunrise-test','Dr. Neha Verma','Dermatology','MBBS, MD (Dermatology)','7 years','KMC-DEMO-3001','English, Hindi','₹550','Mon–Sat','10:00 AM–2:00 PM','Fictional dermatologist at Sunrise Health Clinic (Whitefield).','Bengaluru','Female',false,true,true,true),
('gc1','greencross-test','Dr. Vikram Rao','General Medicine','MBBS, MD (General Medicine)','14 years','KMC-DEMO-4001','English, Kannada, Hindi','₹500','Mon–Sat','9:00 AM–1:00 PM','Fictional general physician at GreenCross Care Centre (Jayanagar).','Bengaluru','Male',false,true,true,true)
on conflict (id) do nothing;

-- 5. Doctor availability rows
insert into public.doctor_availability (
  doctor_id, clinic_id, working_days, working_hours, available_today, blocked_dates, slot_duration_mins
) values
('cc1','citycare','Mon, Wed, Fri','9:00 AM–1:00 PM',true,'[]'::jsonb,30),
('cc2','citycare','Mon–Sat','10:00 AM–2:00 PM',true,'[]'::jsonb,30),
('cc3','citycare','Mon–Sat','9:30 AM–1:30 PM',false,'[]'::jsonb,30),
('cc4','citycare','Mon, Tue, Thu, Sat','10:00 AM–1:00 PM',true,'[]'::jsonb,30),
('cc5','citycare','Tue–Sat','11:00 AM–3:00 PM',true,'[]'::jsonb,30),
('cc6','citycare','Mon, Wed, Fri','2:00 PM–5:00 PM',true,'[]'::jsonb,30),
('lc1','littlecare','Mon–Sat','9:00 AM–1:00 PM',true,'[]'::jsonb,30),
('sr1','sunrise-test','Mon–Sat','10:00 AM–2:00 PM',true,'[]'::jsonb,30),
('gc1','greencross-test','Mon–Sat','9:00 AM–1:00 PM',true,'[]'::jsonb,30)
on conflict (doctor_id) do nothing;

-- 6. Default Smart Clinic subscription plans (Demo Mode compatible)
insert into public.subscription_plans (
  id, code, name, price_inr, billing_cycle, eligible_clinic_type, requires_receptionist, description, features, active
) values
(
  'plan-small-clinic',
  'small_clinic',
  'Small Clinic',
  499,
  'monthly',
  'Small Clinic',
  false,
  'For independent solo doctors managing appointments and direct patient bookings.',
  '["Direct doctor appointment review","Online booking & Razorpay-ready fee collection","Interactive calendar & visit slips","Walk-in registration & desk payment tracking"]'::jsonb,
  true
),
(
  'plan-small-receptionist',
  'small_with_receptionist',
  'Clinic with Receptionist',
  1499,
  'monthly',
  'Small Clinic',
  true,
  'For clinics with a dedicated front desk coordinating doctor schedules.',
  '["Receptionist request review & token desk","Automated acceptance deadlines & refund tracking","Walk-in online or clinic payment recording","Shared calendar & patient receipts"]'::jsonb,
  true
),
(
  'plan-large-hospital',
  'large_hospital',
  'Large Hospital',
  4999,
  'monthly',
  'Large Hospital',
  true,
  'For multispeciality hospitals with Clinic Head governance, receptionists, and multiple doctors.',
  '["Clinic Head overview & payment reports","Multi-doctor scheduling & front desk workflows","Provider-backed settlement status tracking","Dedicated subscription & refund monitoring"]'::jsonb,
  true
)
on conflict (id) do nothing;
