import test from 'node:test';
import assert from 'node:assert/strict';
import {
  acceptedLastWeek,
  distanceKm,
  formatSlot24To12,
  formatToken,
  getClinicWhatsAppContact,
  getRemainingSlotsForDate,
  nextToken,
  slotList,
  workingDay,
} from '../src/utils/storage.ts';
import {
  DEFAULT_SUBSCRIPTION_PLANS,
  addBillingPeriodIso,
  getEligiblePlansForClinic,
  isDeadlineExpired,
  parseFeeToInr,
} from '../src/utils/payments.ts';
import { filterAppointmentsByScope } from '../src/utils/appointmentFilters.ts';
import {
  INITIAL_SEARCH_FILTERS,
  classifySlotPeriod,
  parseFeeNumber,
  runFriendlyFallbackSearch,
  tryInstantLocalTurn,
  verifyMatchesWithFilters,
} from '../src/utils/aiDoctorFinder.ts';
import type { Appointment, Clinic, Doctor } from '../src/types/clinic.ts';

function makeAppointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: 'SC-TEST-1',
    patientId: 'p1',
    patientName: 'Test Patient',
    age: '30',
    gender: 'Female',
    mobile: '9876543210',
    doctorId: 'd1',
    clinicId: 'c1',
    date: '2026-12-21',
    time: '09:30',
    visitType: 'In-clinic Consultation',
    created: '2026-12-20T10:00:00.000Z',
    status: 'Accepted',
    token: 1,
    route: 'Receptionist',
    events: [],
    ...overrides,
  };
}

function makeClinic(overrides: Partial<Clinic> = {}): Clinic {
  return {
    id: 'c1',
    name: 'Test Clinic',
    type: 'Small Clinic',
    specialty: 'General Medicine',
    city: 'Bengaluru',
    address: '100 Main Rd',
    timings: '9:00 AM–5:00 PM',
    phone: '9876543210',
    email: 'test@example.com',
    status: 'Open',
    receptionist: true,
    desc: 'Test clinic',
    ...overrides,
  };
}

function makeDoctor(overrides: Partial<Doctor> = {}): Doctor {
  return {
    id: 'd1',
    name: 'Dr. Test',
    specialty: 'Dermatology',
    qualification: 'MBBS, MD',
    experience: '8 years',
    reg: 'KMC-1',
    languages: 'English, Hindi',
    fee: '₹600',
    days: 'Mon–Sat',
    hours: '9:00 AM–1:00 PM',
    intro: 'Skin specialist',
    clinicId: 'c1',
    city: 'Bengaluru',
    today: true,
    ...overrides,
  };
}

test('storage: workingDay handles ranges and excludes off-days', () => {
  assert.equal(workingDay('Mon–Sat', '2026-12-21'), true); // Monday
  assert.equal(workingDay('Mon–Sat', '2026-12-26'), true); // Saturday
  assert.equal(workingDay('Mon–Sat', '2026-12-27'), false); // Sunday
});

test('storage: slotList and formatSlot24To12 generate 30-min intervals', () => {
  const slots = slotList('9:00 AM–10:30 AM');
  assert.deepEqual(slots, ['09:00', '09:30', '10:00']);
  assert.equal(formatSlot24To12('09:30'), '9:30 AM');
  assert.equal(formatSlot24To12('13:00'), '1:00 PM');
});

test('storage: getRemainingSlotsForDate excludes non-cancelled bookings', () => {
  const clinic = makeClinic();
  const doctor = makeDoctor({ hours: '9:00 AM–10:30 AM', days: 'Mon–Sun' });
  const appointments: Appointment[] = [
    makeAppointment({ id: 'a1', date: '2099-01-05', time: '09:00', status: 'Pending' }),
    makeAppointment({ id: 'a2', date: '2099-01-05', time: '09:30', status: 'Cancelled' }),
  ];
  const remaining = getRemainingSlotsForDate(doctor, clinic, appointments, '2099-01-05');
  assert.deepEqual(remaining, ['09:30', '10:00']);
});

test('storage: nextToken and formatToken assign sequential tokens per doctor/date', () => {
  const appointments: Appointment[] = [
    makeAppointment({ id: 'a1', clinicId: 'c1', doctorId: 'd1', date: '2026-12-22', token: 2 }),
    makeAppointment({ id: 'a2', clinicId: 'c1', doctorId: 'd1', date: '2026-12-22', token: 5 }),
    makeAppointment({ id: 'a3', clinicId: 'c1', doctorId: 'd2', date: '2026-12-22', token: 9 }),
  ];
  assert.equal(nextToken(appointments, 'c1', 'd1', '2026-12-22'), 6);
  assert.equal(formatToken(6), '#06');
  assert.equal(formatToken(0), 'Pending');
});

test('storage: distanceKm and getClinicWhatsAppContact', () => {
  assert.equal(distanceKm(12.9716, 77.5946, 12.9716, 77.5946), 0);
  const km = distanceKm(12.9716, 77.5946, 12.9784, 77.6408);
  assert.ok(km > 4 && km < 6);
  assert.equal(getClinicWhatsAppContact(makeClinic({ whatsappPhone: '  +91 9876543210 ' })), '+91 9876543210');
  assert.equal(getClinicWhatsAppContact(makeClinic({ whatsappPhone: '' })), null);
});

test('storage: acceptedLastWeek uses local date boundary instead of UTC slice', () => {
  // Previous week Mon–Sun: 2026-12-14 to 2026-12-20
  // Under TZ=Asia/Kolkata (UTC+5:30):
  // - 2026-12-20T19:30:00.000Z is Mon 2026-12-21 01:00 IST (NOT in previous week)
  // - 2026-12-13T19:30:00.000Z is Mon 2026-12-14 01:00 IST (IN previous week)
  const start = '2026-12-14';
  const end = '2026-12-20';

  const acceptedMondayAfterWindow = makeAppointment({
    route: 'Receptionist',
    status: 'Accepted',
    events: [{ status: 'Accepted', by: 'Receptionist', at: '2026-12-20T19:30:00.000Z' }],
  });
  const acceptedMondayAtWindowStart = makeAppointment({
    route: 'Receptionist',
    status: 'Accepted',
    events: [{ status: 'Accepted', by: 'Receptionist', at: '2026-12-13T19:30:00.000Z' }],
  });

  const tzOffsetMin = new Date('2026-12-20T19:30:00.000Z').getTimezoneOffset();
  if (tzOffsetMin <= -270) {
    assert.equal(
      acceptedLastWeek(acceptedMondayAfterWindow, start, end),
      false,
      'Monday 01:00 local time after week end must not be counted in previous week'
    );
    assert.equal(
      acceptedLastWeek(acceptedMondayAtWindowStart, start, end),
      true,
      'Monday 01:00 local time at week start must be counted in previous week'
    );
  } else {
    // Fallback sanity check in non-IST zones
    const plain = makeAppointment({
      route: 'Receptionist',
      status: 'Accepted',
      events: [{ status: 'Accepted', by: 'Receptionist', at: '2026-12-16T12:00:00.000Z' }],
    });
    assert.equal(acceptedLastWeek(plain, start, end), true);
  }
});

test('payments: parseFeeToInr, getEligiblePlansForClinic, addBillingPeriodIso, isDeadlineExpired', () => {
  assert.equal(parseFeeToInr('₹750'), 750);
  assert.equal(parseFeeToInr(600), 600);
  assert.equal(parseFeeToInr(''), 500);

  const large = getEligiblePlansForClinic(DEFAULT_SUBSCRIPTION_PLANS, 'Large Hospital', true);
  assert.deepEqual(large.map((p) => p.code), ['large_hospital']);

  const smallSolo = getEligiblePlansForClinic(DEFAULT_SUBSCRIPTION_PLANS, 'Small Clinic', false);
  assert.deepEqual(smallSolo.map((p) => p.code), ['small_clinic']);

  const smallRec = getEligiblePlansForClinic(DEFAULT_SUBSCRIPTION_PLANS, 'Small Clinic', true);
  assert.deepEqual(smallRec.map((p) => p.code), ['small_with_receptionist']);

  assert.equal(addBillingPeriodIso('2026-01-15T10:00:00.000Z', 'monthly').slice(0, 7), '2026-02');
  assert.equal(addBillingPeriodIso('2026-01-15T10:00:00.000Z', 'yearly').slice(0, 4), '2027');

  const nowMs = Date.parse('2026-12-26T12:00:00.000Z');
  assert.equal(isDeadlineExpired('2026-12-26T11:59:59.000Z', nowMs), true);
  assert.equal(isDeadlineExpired('2026-12-26T12:05:00.000Z', nowMs), false);
});

test('appointmentFilters: filterAppointmentsByScope filters accurately', () => {
  const today = '2026-12-26';
  const appts = [
    makeAppointment({ id: 't1', date: today, status: 'Pending' }),
    makeAppointment({ id: 'u1', date: '2026-12-28', status: 'Accepted' }),
    makeAppointment({ id: 'c1', date: '2026-12-20', status: 'Completed' }),
    makeAppointment({ id: 'x1', date: '2026-12-28', status: 'Cancelled' }),
  ];

  assert.deepEqual(filterAppointmentsByScope(appts, 'today', '', '', today).map((a) => a.id), ['t1']);
  assert.deepEqual(filterAppointmentsByScope(appts, 'upcoming', '', '', today).map((a) => a.id), ['t1', 'u1']);
  assert.deepEqual(filterAppointmentsByScope(appts, 'completed', '', '', today).map((a) => a.id), ['c1']);
  assert.deepEqual(filterAppointmentsByScope(appts, 'cancelled', '', '', today).map((a) => a.id), ['x1']);
  assert.deepEqual(
    filterAppointmentsByScope(appts, 'custom', '2026-12-25', '2026-12-27', today).map((a) => a.id),
    ['t1']
  );
});

test('aiDoctorFinder: pure helpers, emergency interception, and strict filter verification', () => {
  assert.equal(parseFeeNumber('₹850'), 850);
  assert.equal(classifySlotPeriod('09:30'), 'morning');
  assert.equal(classifySlotPeriod('14:00'), 'afternoon');
  assert.equal(classifySlotPeriod('18:30'), 'evening');

  const emergency = tryInstantLocalTurn({
    query: 'I have severe chest pain right now',
    language: 'en',
    catalog: [],
    activeFilters: INITIAL_SEARCH_FILTERS,
  });
  assert.ok(emergency);
  assert.equal(emergency.isEmergency, true);
  assert.deepEqual(emergency.matchedDoctorIds, []);

  const normal = tryInstantLocalTurn({
    query: 'Need a dermatologist in Indiranagar',
    language: 'en',
    catalog: [],
    activeFilters: INITIAL_SEARCH_FILTERS,
  });
  assert.equal(normal, null);

  const sampleCatalog = [
    {
      id: 'd-ind-600',
      name: 'Dr. Meera',
      specialty: 'Dermatology',
      gender: 'Female' as const,
      qualification: 'MBBS, MD',
      clinicId: 'c1',
      clinicName: 'Indiranagar Skin Clinic',
      clinicStatus: 'Open' as const,
      clinicType: 'Small Clinic',
      hasReceptionist: false,
      area: 'Indiranagar',
      city: 'Bengaluru',
      address: '12th Main, Indiranagar',
      experience: '9 years',
      fee: '₹600',
      feeNum: 600,
      languages: 'English, Hindi',
      days: 'Mon–Sat',
      hours: '9:00 AM–1:00 PM',
      availableToday: true,
      nextSlots: ['09:30'],
      slotsByDate: [
        {
          date: '2026-12-27',
          dayLabel: 'Tomorrow',
          slots: [{ time24: '10:00', time12: '10:00 AM', period: 'morning' as const }],
        },
      ],
      distanceKm: 1.2,
    },
    {
      id: 'd-ind-900',
      name: 'Dr. Raj',
      specialty: 'Dermatology',
      gender: 'Male' as const,
      qualification: 'MBBS, MD',
      clinicId: 'c2',
      clinicName: 'Indiranagar Care',
      clinicStatus: 'Open' as const,
      clinicType: 'Large Hospital',
      hasReceptionist: true,
      area: 'Indiranagar',
      city: 'Bengaluru',
      address: '100ft Rd, Indiranagar',
      experience: '12 years',
      fee: '₹900',
      feeNum: 900,
      languages: 'English',
      days: 'Mon–Sat',
      hours: '5:00 PM–8:00 PM',
      availableToday: true,
      nextSlots: ['17:30'],
      slotsByDate: [
        {
          date: '2026-12-27',
          dayLabel: 'Tomorrow',
          slots: [{ time24: '18:00', time12: '6:00 PM', period: 'evening' as const }],
        },
      ],
      distanceKm: 1.8,
    },
  ];

  const verified = verifyMatchesWithFilters({
    catalog: sampleCatalog,
    filters: {
      ...INITIAL_SEARCH_FILTERS,
      specialty: 'Dermatology',
      locality: 'Indiranagar',
      maxBudget: 700,
      preferredGender: 'Female',
      preferredDate: '2026-12-27',
      preferredTimeOfDay: 'morning',
    },
  });
  assert.deepEqual(verified.matchedIds, ['d-ind-600']);

  const fallback = runFriendlyFallbackSearch({
    query: 'skin doctor in Indiranagar under 700',
    language: 'en',
    catalog: sampleCatalog,
    activeFilters: INITIAL_SEARCH_FILTERS,
  });
  assert.ok(fallback.matchedDoctorIds.includes('d-ind-600'));
  assert.equal(fallback.matchedDoctorIds.includes('d-ind-900'), false);
});
