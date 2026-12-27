import test from 'node:test';
import assert from 'node:assert/strict';
import {
  authorizeAppointmentTransition,
  buildFictionalTestSeedData,
  computeAcceptanceRoute,
  computeNextServerToken,
  hasActiveSlotConflict,
  mapAppointmentPayloadToDbRow,
  mapClinicPayloadToDbRow,
  mapDoctorAvailabilityRow,
  normalizeInviteEmail,
  resolveCancellationRefundDecision,
  resolveSupabaseConfigFromEnv,
} from '../server/supabaseLogic.ts';

test('supabaseLogic: computeAcceptanceRoute enforces Large Clinic & Small Clinic receptionist rules', () => {
  assert.equal(computeAcceptanceRoute({ type: 'Large Hospital', receptionist: false }), 'Receptionist');
  assert.equal(computeAcceptanceRoute({ type: 'Large Hospital', receptionist: true }), 'Receptionist');
  assert.equal(computeAcceptanceRoute({ type: 'Small Clinic', receptionist: true }), 'Receptionist');
  assert.equal(computeAcceptanceRoute({ type: 'Small Clinic', receptionist: false }), 'Doctor');
});

test('supabaseLogic: authorizeAppointmentTransition enforces Large Clinic, Small Clinic w/ Receptionist, and Solo Doctor workflows', () => {
  // Large Hospital: Receptionist accepts/declines Pending; Doctor completes Accepted; Doctor cannot self-accept Pending
  const largeHospital = { type: 'Large Hospital' as const, receptionist: true };

  assert.equal(
    authorizeAppointmentTransition({
      clinic: largeHospital,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Receptionist',
    }).allowed,
    true
  );

  assert.equal(
    authorizeAppointmentTransition({
      clinic: largeHospital,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Doctor',
    }).allowed,
    false
  );

  assert.equal(
    authorizeAppointmentTransition({
      clinic: largeHospital,
      currentStatus: 'Accepted',
      nextStatus: 'Completed',
      callerRole: 'Doctor',
    }).allowed,
    true
  );

  // Small Clinic WITH Receptionist: Receptionist handles Pending requests, Doctor handles Accepted -> Completed
  const smallWithRec = { type: 'Small Clinic' as const, receptionist: true };
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallWithRec,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Doctor',
    }).allowed,
    false
  );
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallWithRec,
      currentStatus: 'Pending',
      nextStatus: 'Cancelled',
      callerRole: 'Receptionist',
    }).allowed,
    true
  );
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallWithRec,
      currentStatus: 'Accepted',
      nextStatus: 'Completed',
      callerRole: 'Doctor',
    }).allowed,
    true
  );

  // Small Clinic WITHOUT Receptionist: Doctor handles Pending -> Accepted/Cancelled AND Accepted -> Completed
  const smallSolo = { type: 'Small Clinic' as const, receptionist: false };
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallSolo,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Doctor',
    }).allowed,
    true
  );
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallSolo,
      currentStatus: 'Pending',
      nextStatus: 'Cancelled',
      callerRole: 'Doctor',
    }).allowed,
    true
  );
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallSolo,
      currentStatus: 'Accepted',
      nextStatus: 'Completed',
      callerRole: 'Doctor',
    }).allowed,
    true
  );

  // Website Admin cannot accept a Pending appointment directly
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallSolo,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Admin',
    }).allowed,
    false
  );

  // Patient can only cancel their own active appointment
  assert.equal(
    authorizeAppointmentTransition({
      clinic: largeHospital,
      currentStatus: 'Pending',
      nextStatus: 'Cancelled',
      callerRole: 'Patient',
      isOwnerPatient: true,
    }).allowed,
    true
  );
  assert.equal(
    authorizeAppointmentTransition({
      clinic: largeHospital,
      currentStatus: 'Pending',
      nextStatus: 'Accepted',
      callerRole: 'Patient',
      isOwnerPatient: true,
    }).allowed,
    false
  );

  // Terminal states lock against non-admin transitions
  assert.equal(
    authorizeAppointmentTransition({
      clinic: smallSolo,
      currentStatus: 'Cancelled',
      nextStatus: 'Accepted',
      callerRole: 'Doctor',
    }).allowed,
    false
  );
});

test('supabaseLogic: computeNextServerToken & hasActiveSlotConflict assign monotonic tokens and prevent double-booking', () => {
  const existing = [
    { doctor_id: 'd1', date: '2026-12-27', time: '09:00', status: 'Accepted', token: 1 },
    { doctor_id: 'd1', date: '2026-12-27', time: '09:30', status: 'Cancelled', token: 2 },
    { doctor_id: 'd1', date: '2026-12-27', time: '10:00', status: 'Accepted', token: 4 },
    { doctor_id: 'd2', date: '2026-12-27', time: '09:00', status: 'Accepted', token: 9 },
  ];

  assert.equal(computeNextServerToken(existing, 'd1', '2026-12-27'), 5);
  assert.equal(computeNextServerToken(existing, 'd1', '2026-12-28'), 1);

  assert.equal(hasActiveSlotConflict(existing, 'd1', '2026-12-27', '09:00'), true);
  assert.equal(hasActiveSlotConflict(existing, 'd1', '2026-12-27', '09:30'), false);
  assert.equal(hasActiveSlotConflict(existing, 'd1', '2026-12-27', '10:30'), false);
});

test('supabaseLogic: resolveCancellationRefundDecision marks Paid Razorpay bookings Refund Pending once', () => {
  assert.deepEqual(
    resolveCancellationRefundDecision({
      paymentStatus: 'Paid',
      paymentMethod: 'razorpay',
      refundStatus: 'None',
    }),
    { nextPaymentStatus: 'Refund Pending', shouldInitiateRefund: true }
  );

  assert.deepEqual(
    resolveCancellationRefundDecision({
      paymentStatus: 'Paid',
      paymentMethod: 'clinic',
      refundStatus: 'None',
    }),
    { nextPaymentStatus: 'Paid', shouldInitiateRefund: false }
  );

  assert.deepEqual(
    resolveCancellationRefundDecision({
      paymentStatus: 'Unpaid',
      paymentMethod: 'razorpay',
      refundStatus: 'None',
    }),
    { nextPaymentStatus: 'Unpaid', shouldInitiateRefund: false }
  );
});

test('supabaseLogic: payload mappers & invite normalization preserve full relational structure safely', () => {
  assert.equal(normalizeInviteEmail('  Desk.Lead@Clinic.COM '), 'desk.lead@clinic.com');
  assert.equal(normalizeInviteEmail('not-an-email'), '');

  const clinicRow = mapClinicPayloadToDbRow(
    {
      id: 'clinic-1',
      name: 'Apollo Neighborhood Clinic',
      type: 'Small Clinic',
      city: 'Bengaluru',
      area: 'Indiranagar',
      address: '100 Feet Road, Indiranagar',
      specialty: 'Dermatology',
      specialties: ['Dermatology', 'General Medicine'],
      timings: 'Mon–Sat, 9:00 AM–6:00 PM',
      status: 'Open',
      receptionist: true,
      receptionistName: 'Meena Desk',
      receptionistPhone: '9876543210',
      lat: 12.9784,
      lon: 77.6408,
      paymentSetup: {
        onboardingStatus: 'Active',
        settlementStatus: 'Active',
        linkedAccountId: 'acc_demo_1',
        liveCollectionEnabled: false,
        acceptanceDeadlineMinutes: 15,
      },
      desc: 'Neighborhood care',
    },
    'owner-uid-1'
  );
  assert.equal(clinicRow.receptionist_name, 'Meena Desk');
  assert.deepEqual(clinicRow.specialties, ['Dermatology', 'General Medicine']);
  assert.equal(clinicRow.lat, 12.9784);
  assert.equal(
    (clinicRow.payment_setup as { acceptanceDeadlineMinutes: number }).acceptanceDeadlineMinutes,
    15
  );

  const availRow = mapDoctorAvailabilityRow({
    id: 'doc-1',
    clinicId: 'clinic-1',
    days: 'Mon–Fri',
    hours: '10:00 AM–2:00 PM',
    today: true,
  });
  assert.equal(availRow.doctor_id, 'doc-1');
  assert.equal(availRow.working_days, 'Mon–Fri');
  assert.equal(availRow.working_hours, '10:00 AM–2:00 PM');
  assert.equal(availRow.available_today, true);

  const apptRow = mapAppointmentPayloadToDbRow(
    {
      id: 'SC-101',
      patientName: 'Asha Rao',
      age: '29',
      gender: 'Female',
      mobile: '9876543210',
      doctorId: 'doc-1',
      clinicId: 'clinic-1',
      date: '2026-12-28',
      time: '10:00',
      visitType: 'In-clinic Consultation',
      bookingSource: 'online',
      paymentStatus: 'Paid',
      paymentMethod: 'razorpay',
      feeInr: 600,
    },
    { type: 'Small Clinic', receptionist: true },
    'patient-uid-1',
    'Asha Rao',
    0
  );
  assert.equal(apptRow.route, 'Receptionist');
  assert.equal(apptRow.status, 'Pending');
  assert.equal(apptRow.token, 0);
});

test('supabaseLogic: resolveSupabaseConfigFromEnv prioritizes Test DB and blocks unintended production access', () => {
  assert.equal(resolveSupabaseConfigFromEnv({}), null);

  // Explicit Smart Clinic Test env vars always select target='test' even if prod vars exist
  const testPreferred = resolveSupabaseConfigFromEnv({
    SUPABASE_TEST_URL: 'https://test-proj.supabase.co',
    SUPABASE_TEST_SERVICE_ROLE_KEY: 'test-key-secret',
    SUPABASE_URL: 'https://prod-proj.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'prod-key-secret',
  });
  assert.deepEqual(testPreferred, {
    url: 'https://test-proj.supabase.co',
    serviceRoleKey: 'test-key-secret',
    target: 'test',
  });

  // When SUPABASE_TEST_ONLY='true' (default safe mode for Test prep), prod-marked SUPABASE_URL is blocked
  const blockedProd = resolveSupabaseConfigFromEnv({
    SUPABASE_TEST_ONLY: 'true',
    SUPABASE_ENV: 'production',
    SUPABASE_URL: 'https://prod-proj.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'prod-key-secret',
  });
  assert.equal(blockedProd, null);

  // Standard SUPABASE_URL works in test mode when configured for test project
  const standardTest = resolveSupabaseConfigFromEnv({
    SUPABASE_URL: 'https://smart-clinic-test.supabase.co',
    SUPABASE_SERVICE_ROLE_KEY: 'test-role-key',
  });
  assert.deepEqual(standardTest, {
    url: 'https://smart-clinic-test.supabase.co',
    serviceRoleKey: 'test-role-key',
    target: 'test',
  });

  // Reject non-HTTPS URLs
  assert.equal(
    resolveSupabaseConfigFromEnv({
      SUPABASE_TEST_URL: 'http://insecure.supabase.co',
      SUPABASE_TEST_SERVICE_ROLE_KEY: 'test-key',
    }),
    null
  );

  // Normalize pasted Supabase Data API URLs ending with /rest/v1/
  assert.deepEqual(
    resolveSupabaseConfigFromEnv({
      SUPABASE_TEST_URL: 'https://example-test.supabase.co/rest/v1/',
      SUPABASE_TEST_SERVICE_ROLE_KEY: 'test-key',
    }),
    {
      url: 'https://example-test.supabase.co',
      serviceRoleKey: 'test-key',
      target: 'test',
    }
  );
});

test('supabaseLogic: buildFictionalTestSeedData produces complete non-live fictional test catalog', () => {
  const seed = buildFictionalTestSeedData('test-owner-1');
  assert.ok(seed.clinics.length >= 4);
  assert.ok(seed.doctors.length >= 6);
  assert.equal(seed.availability.length, seed.doctors.length);
  assert.equal(seed.plans.length, 3);
  assert.equal(seed.settings.id, 'site');

  // Every seeded clinic stays strictly in non-live demo settlement setup
  for (const c of seed.clinics) {
    const setup = c.payment_setup as { liveCollectionEnabled?: boolean };
    assert.equal(setup.liveCollectionEnabled, false);
  }
});

