import portraitsJson from './portraits.json';
import {
  Account,
  Appointment,
  BuiltInPaletteName,
  Clinic,
  ClinicNotification,
  Database,
  Doctor,
  Issue,
  Locality,
  PaletteName,
  SiteSettings,
} from '../types/clinic';
import { dayOffset, previousWeek, todayKey } from '../utils/storage';

export interface StockPortrait {
  data: string;
  source: string;
}

export interface DoctorPortraitInfo {
  url: string;
  fallbackUrl?: string;
  photoId?: string;
  imageUrl?: string;
  pageUrl?: string;
  isStock: boolean;
}

export const PEXELS_LICENSE_SUMMARY = {
  name: 'Pexels License',
  url: 'https://www.pexels.com/license/',
  terms:
    'Free for personal and commercial demonstration use without mandatory attribution. Identifiable individuals in stock photos are illustrative models only and must not be implied to endorse the platform or to be the fictional practitioners listed.',
};

export function extractPexelsPhotoId(source?: string): string | undefined {
  if (!source) return undefined;
  const match = source.match(/(\d{5,})/);
  return match ? match[1] : undefined;
}

export function pexelsImageSourceUrl(photoId: string): string {
  return `https://images.pexels.com/photos/${photoId}/pexels-photo-${photoId}.jpeg`;
}

export function pexelsPhotoPageUrl(photoId: string): string {
  return `https://www.pexels.com/photo/${photoId}/`;
}

export const STOCK_PORTRAITS: Record<string, StockPortrait> = portraitsJson as Record<
  string,
  StockPortrait
>;

export function hasStockPortrait(doctorId: string): boolean {
  return Boolean(STOCK_PORTRAITS[doctorId]?.data);
}

export interface ThemePreset {
  navy: string;
  navy2: string;
  teal: string;
  teal2: string;
  canvas: string;
  label: string;
  description: string;
}

export const PALETTES: Record<BuiltInPaletteName, ThemePreset> = {
  Ocean: {
    navy: '#102B46',
    navy2: '#173D5D',
    teal: '#0D9B91',
    teal2: '#E3F4F3',
    canvas: '#EDF5FA',
    label: 'Ocean Navy & Teal',
    description: 'Calm ocean-blue ice canvas paired with crisp teal accents',
  },
  Forest: {
    navy: '#163C34',
    navy2: '#24594A',
    teal: '#278768',
    teal2: '#E8F5ED',
    canvas: '#F4F9F6',
    label: 'Forest Pine & Sage',
    description: 'Calm botanical greens on a soft mint canvas',
  },
  Indigo: {
    navy: '#29284E',
    navy2: '#42416D',
    teal: '#615AC4',
    teal2: '#EFEDFF',
    canvas: '#F6F6FB',
    label: 'Indigo Slate & Violet',
    description: 'Modern midnight indigo with vivid violet highlights',
  },
  Crimson: {
    navy: '#3B1D2A',
    navy2: '#5C2D40',
    teal: '#BE123C',
    teal2: '#FFE4E6',
    canvas: '#FAF6F8',
    label: 'Clinical Plum & Rose',
    description: 'Warm burgundy structure with decisive rose CTAs',
  },
  SlateAmber: {
    navy: '#1E293B',
    navy2: '#334155',
    teal: '#B45309',
    teal2: '#FEF3C7',
    canvas: '#F8FAFC',
    label: 'Charcoal & Warm Amber',
    description: 'Neutral slate hierarchy with high-contrast amber actions',
  },
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  name: 'Smart Clinic',
  heroHeading: 'Clinic care, connected.',
  heroDescription:
    'Find trusted doctors, discover nearby clinics and hospitals, and book appointments online with clear schedules, instant token numbers, and printable visit slips.',
  palette: 'Ocean',
  primaryColor: PALETTES.Ocean.navy,
  secondaryColor: PALETTES.Ocean.navy2,
  accentColor: PALETTES.Ocean.teal,
  backgroundColor: PALETTES.Ocean.canvas,
  featuredClinicIds: ['citycare', 'littlecare'],
  featuredDoctorIds: ['cc1', 'cc2', 'cc3', 'cc4', 'cc5', 'lc1'],
  contactInfo: {
    address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
    phone: '080-4000-1000 (fictional)',
    email: 'support@smartclinic-demo.example',
    hours: 'Mon–Sat, 8:00 AM–8:00 PM',
  },
  contact: true,
  availability: true,
};

export function normalizeSiteSettings(raw?: Partial<SiteSettings> | null): SiteSettings {
  const rawPalette = raw?.palette;
  const presetKey: BuiltInPaletteName =
    rawPalette && rawPalette !== 'Custom' && rawPalette in PALETTES
      ? (rawPalette as BuiltInPaletteName)
      : 'Ocean';
  const preset = PALETTES[presetKey];
  const palette: PaletteName =
    rawPalette === 'Custom' || (rawPalette && rawPalette in PALETTES) ? rawPalette : 'Ocean';

  return {
    name: typeof raw?.name === 'string' && raw.name.trim() ? raw.name : DEFAULT_SITE_SETTINGS.name,
    heroHeading:
      typeof raw?.heroHeading === 'string' && raw.heroHeading.trim()
        ? raw.heroHeading
        : DEFAULT_SITE_SETTINGS.heroHeading,
    heroDescription:
      typeof raw?.heroDescription === 'string' && raw.heroDescription.trim()
        ? raw.heroDescription
        : DEFAULT_SITE_SETTINGS.heroDescription,
    palette,
    primaryColor: raw?.primaryColor || preset.navy,
    secondaryColor: raw?.secondaryColor || preset.navy2,
    accentColor: raw?.accentColor || preset.teal,
    backgroundColor: raw?.backgroundColor || preset.canvas,
    featuredClinicIds: Array.isArray(raw?.featuredClinicIds)
      ? raw.featuredClinicIds
      : [...DEFAULT_SITE_SETTINGS.featuredClinicIds],
    featuredDoctorIds: Array.isArray(raw?.featuredDoctorIds)
      ? raw.featuredDoctorIds
      : [...DEFAULT_SITE_SETTINGS.featuredDoctorIds],
    contactInfo: {
      address: raw?.contactInfo?.address || DEFAULT_SITE_SETTINGS.contactInfo.address,
      phone: raw?.contactInfo?.phone || DEFAULT_SITE_SETTINGS.contactInfo.phone,
      email: raw?.contactInfo?.email || DEFAULT_SITE_SETTINGS.contactInfo.email,
      hours: raw?.contactInfo?.hours || DEFAULT_SITE_SETTINGS.contactInfo.hours,
    },
    contact: typeof raw?.contact === 'boolean' ? raw.contact : DEFAULT_SITE_SETTINGS.contact,
    availability:
      typeof raw?.availability === 'boolean' ? raw.availability : DEFAULT_SITE_SETTINGS.availability,
  };
}

export const BENGALURU_AREAS: Locality[] = [
  { area: 'Indiranagar', city: 'Bengaluru', lat: 12.978, lon: 77.64 },
  { area: 'Koramangala', city: 'Bengaluru', lat: 12.935, lon: 77.624 },
  { area: 'MG Road', city: 'Bengaluru', lat: 12.975, lon: 77.605 },
  { area: 'Whitefield', city: 'Bengaluru', lat: 12.969, lon: 77.75 },
  { area: 'Jayanagar', city: 'Bengaluru', lat: 12.93, lon: 77.583 },
  { area: 'HSR Layout', city: 'Bengaluru', lat: 12.911, lon: 77.638 },
  { area: 'Malleshwaram', city: 'Bengaluru', lat: 13.003, lon: 77.57 },
  { area: 'Electronic City', city: 'Bengaluru', lat: 12.845, lon: 77.66 },
  { area: 'Banaswadi', city: 'Bengaluru', lat: 13.012, lon: 77.65 },
  { area: 'JP Nagar', city: 'Bengaluru', lat: 12.907, lon: 77.585 },
];

export const SPECIALTIES: string[] = [
  'Cardiology',
  'Dermatology',
  'General Medicine',
  'Paediatrics',
  'Orthopaedics',
  'Neurology',
  'ENT',
  'Gynaecology',
  'Ophthalmology',
  'Psychiatry',
  'Dental Care',
  'Urology',
  'Family Medicine',
  'Pulmonology',
];

export const SEED_CLINICS: Clinic[] = [
  {
    id: 'citycare',
    name: 'CityCare',
    type: 'Large Hospital',
    city: 'Bengaluru',
    area: 'Indiranagar',
    address: '100 Feet Road, Indiranagar, Bengaluru, Karnataka',
    specialty: 'Multispeciality',
    specialties: [
      'Cardiology',
      'Dermatology',
      'General Medicine',
      'Paediatrics',
      'Orthopaedics',
      'Neurology',
      'ENT',
      'Gynaecology',
      'Ophthalmology',
      'Psychiatry',
      'Dental Care',
      'Urology',
      'Pulmonology',
    ],
    timings: 'Mon–Sat, 8:00 AM–8:00 PM',
    status: 'Open',
    receptionist: true,
    receptionistName: 'Sneha Nair',
    receptionistPhone: '080-4000-1000',
    phone: '080-4000-1000',
    whatsappPhone: '+91 98450 40000',
    email: 'desk@citycare-demo.example',
    desc: 'Fictional multispeciality large clinic in Indiranagar with 14 specialist doctors, compulsory front-desk reception routing, and clinic head oversight.',
    active: true,
    lat: 12.978,
    lon: 77.64,
  },
  {
    id: 'littlecare',
    name: 'LittleCare',
    type: 'Small Clinic',
    city: 'Bengaluru',
    area: 'Koramangala',
    address: '80 Feet Road, 4th Block, Koramangala, Bengaluru, Karnataka',
    specialty: 'Family Medicine',
    specialties: ['Family Medicine'],
    timings: 'Mon–Sat, 9:00 AM–6:00 PM',
    status: 'Open',
    receptionist: false,
    phone: '080-4000-2001',
    email: 'care@littlecare-demo.example',
    desc: 'Fictional neighbourhood small clinic in Koramangala with Dr. Riya Nair managing appointments and hours directly without a receptionist desk.',
    active: true,
    lat: 12.935,
    lon: 77.624,
  },
];

type DoctorSeedTuple = [
  name: string,
  specialty: string,
  qualification: string,
  experience: string,
  reg: string,
  languages: string,
  fee: string,
  days: string,
  hours: string,
  intro: string,
  gender: 'Male' | 'Female' | 'Other',
];

const CITYCARE_DOCTOR_TUPLES: DoctorSeedTuple[] = [
  [
    'Dr. Aarav Mehta',
    'Cardiology',
    'MBBS, MD, DM (Cardiology)',
    '12 years',
    'KMC-DEMO-1001',
    'English, Hindi',
    '₹700',
    'Mon, Wed, Fri',
    '9:00 AM–1:00 PM',
    'Focused on preventive heart care and patient education.',
    'Male',
  ],
  [
    'Dr. Nisha Rao',
    'Dermatology',
    'MBBS, MD (Dermatology)',
    '9 years',
    'KMC-DEMO-1002',
    'English, Kannada, Hindi',
    '₹600',
    'Mon–Sat',
    '10:00 AM–2:00 PM',
    'Interested in evidence-based skin and hair care.',
    'Female',
  ],
  [
    'Dr. Kabir Shah',
    'General Medicine',
    'MBBS, MD (Internal Medicine)',
    '15 years',
    'KMC-DEMO-1003',
    'English, Hindi, Urdu',
    '₹500',
    'Mon–Sat',
    '9:30 AM–1:30 PM',
    'Provides comprehensive adult primary medical care.',
    'Male',
  ],
  [
    'Dr. Ananya Iyer',
    'Paediatrics',
    'MBBS, MD (Paediatrics)',
    '11 years',
    'KMC-DEMO-1004',
    'English, Kannada, Tamil',
    '₹650',
    'Mon, Tue, Thu, Sat',
    '10:00 AM–1:00 PM',
    'Supports child wellness, growth and preventive care.',
    'Female',
  ],
  [
    'Dr. Rohan Kulkarni',
    'Orthopaedics',
    'MBBS, MS (Orthopaedics)',
    '13 years',
    'KMC-DEMO-1005',
    'English, Kannada, Marathi',
    '₹700',
    'Tue–Sat',
    '11:00 AM–3:00 PM',
    'Works with patients on mobility and joint health.',
    'Male',
  ],
  [
    'Dr. Sara Thomas',
    'Neurology',
    'MBBS, MD, DM (Neurology)',
    '10 years',
    'KMC-DEMO-1006',
    'English, Malayalam, Hindi',
    '₹900',
    'Mon, Wed, Fri',
    '2:00 PM–5:00 PM',
    'Interested in patient-centred neurological care.',
    'Female',
  ],
  [
    'Dr. Vivek Menon',
    'ENT',
    'MBBS, MS (ENT)',
    '8 years',
    'KMC-DEMO-1007',
    'English, Malayalam, Kannada',
    '₹550',
    'Mon–Fri',
    '9:00 AM–12:00 PM',
    'Provides assessment for ear, nose and throat concerns.',
    'Male',
  ],
  [
    'Dr. Pooja Desai',
    'Gynaecology',
    'MBBS, MS (Obstetrics & Gynaecology)',
    '14 years',
    'KMC-DEMO-1008',
    'English, Hindi, Gujarati',
    '₹750',
    'Mon–Sat',
    '12:00 PM–4:00 PM',
    'Focuses on respectful women’s health consultations.',
    'Female',
  ],
  [
    'Dr. Neel Joshi',
    'Ophthalmology',
    'MBBS, MS (Ophthalmology)',
    '7 years',
    'KMC-DEMO-1009',
    'English, Hindi, Marathi',
    '₹500',
    'Tue–Sat',
    '9:30 AM–12:30 PM',
    'Interested in eye health and preventive screening.',
    'Male',
  ],
  [
    'Dr. Meera Krishnan',
    'Psychiatry',
    'MBBS, MD (Psychiatry)',
    '9 years',
    'KMC-DEMO-1010',
    'English, Kannada, Tamil',
    '₹800',
    'Mon, Tue, Thu',
    '3:00 PM–6:00 PM',
    'Promotes supportive and confidential mental wellness care.',
    'Female',
  ],
  [
    'Dr. Imran Ali',
    'Dental Care',
    'BDS, MDS (Conservative Dentistry)',
    '6 years',
    'KMC-DEMO-1011',
    'English, Hindi, Urdu',
    '₹400',
    'Mon–Sat',
    '10:00 AM–1:00 PM',
    'Provides preventive and restorative dental care consultations.',
    'Male',
  ],
  [
    'Dr. Kavya Shetty',
    'Urology',
    'MBBS, MS, MCh (Urology)',
    '12 years',
    'KMC-DEMO-1012',
    'English, Kannada, Hindi',
    '₹850',
    'Tue, Thu, Sat',
    '1:00 PM–4:00 PM',
    'Focuses on clear communication in urological care.',
    'Female',
  ],
  [
    'Dr. Arjun Bose',
    'Pulmonology',
    'MBBS, MD (Pulmonary Medicine)',
    '10 years',
    'KMC-DEMO-1013',
    'English, Bengali, Hindi',
    '₹700',
    'Mon, Wed, Fri',
    '10:00 AM–1:00 PM',
    'Interested in respiratory health and prevention.',
    'Male',
  ],
  [
    'Dr. Diya Fernandes',
    'General Medicine',
    'MBBS, DNB (Family Medicine)',
    '5 years',
    'KMC-DEMO-1014',
    'English, Konkani, Hindi',
    '₹450',
    'Mon–Sat',
    '4:00 PM–7:00 PM',
    'Supports continuity of care and healthy daily habits.',
    'Female',
  ],
];

export const SEED_DOCTORS: Doctor[] = [
  ...CITYCARE_DOCTOR_TUPLES.map((t, i) => ({
    id: `cc${i + 1}`,
    name: t[0],
    specialty: t[1],
    qualification: t[2],
    experience: t[3],
    reg: t[4],
    languages: t[5],
    fee: t[6],
    days: t[7],
    hours: t[8],
    intro: t[9],
    gender: t[10],
    clinicId: 'citycare',
    city: 'Bengaluru',
    today: i % 4 !== 2,
    active: true,
  })),
  {
    id: 'lc1',
    name: 'Dr. Riya Nair',
    specialty: 'Family Medicine',
    qualification: 'MBBS, DNB (Family Medicine)',
    experience: '8 years',
    reg: 'KMC-DEMO-2001',
    languages: 'English, Kannada, Malayalam',
    fee: '₹400',
    days: 'Mon–Sat',
    hours: '9:00 AM–1:00 PM',
    intro: 'A fictional family doctor providing primary care consultations at LittleCare.',
    gender: 'Female',
    clinicId: 'littlecare',
    city: 'Bengaluru',
    today: true,
    active: true,
  },
];

export function getDoctorPortrait(doctor: Doctor): DoctorPortraitInfo | null {
  if (doctor.photoRemoved) return null;
  if (doctor.photoDataUrl) {
    return { url: doctor.photoDataUrl, isStock: false };
  }
  const stock = STOCK_PORTRAITS[doctor.id];
  const photoId = extractPexelsPhotoId(stock?.source);
  if (stock?.data || photoId) {
    const imageUrl = photoId ? pexelsImageSourceUrl(photoId) : stock?.source;
    const pageUrl = photoId ? pexelsPhotoPageUrl(photoId) : stock?.source;
    return {
      url: stock?.data || imageUrl || '',
      fallbackUrl: stock?.data && imageUrl ? imageUrl : undefined,
      photoId,
      imageUrl,
      pageUrl,
      isStock: true,
    };
  }
  return null;
}

function shiftIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return dayOffset(days);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

export function createInitialDatabase(): Database {
  const clinics: Clinic[] = SEED_CLINICS.map((c) => ({ ...c }));
  const doctors: Doctor[] = SEED_DOCTORS.map((d) => ({ ...d }));

  const accounts: Account[] = [
    {
      id: 'platform-admin',
      name: 'Nikhil Varma',
      role: 'Admin',
      email: 'admin@smartclinic-demo.example',
      active: true,
    },
    {
      id: 'patient-asha',
      name: 'Asha Menon',
      role: 'Patient',
      age: '31',
      gender: 'Female',
      email: 'asha.menon@example.in',
      phone: '9845011223',
      active: true,
    },
    {
      id: 'patient-karthik',
      name: 'Karthik Subramanian',
      role: 'Patient',
      age: '38',
      gender: 'Male',
      email: 'karthik.s@example.in',
      phone: '9845022334',
      active: true,
    },
    {
      id: 'patient-priya',
      name: 'Priya Natarajan',
      role: 'Patient',
      age: '29',
      gender: 'Female',
      email: 'priya.n@example.in',
      phone: '9845033445',
      active: true,
    },
    {
      id: 'patient-siddharth',
      name: 'Siddharth Rao',
      role: 'Patient',
      age: '44',
      gender: 'Male',
      email: 'siddharth.rao@example.in',
      phone: '9845044556',
      active: true,
    },
    {
      id: 'city-admin',
      name: 'Dr. Ramesh Hegde',
      role: 'Hospital Admin',
      clinicId: 'citycare',
      email: 'head@citycare-demo.example',
      phone: '080-4000-1001',
      active: true,
    },
    {
      id: 'city-reception',
      name: 'Sneha Nair',
      role: 'Receptionist',
      clinicId: 'citycare',
      email: 'desk@citycare-demo.example',
      phone: '080-4000-1000',
      active: true,
    },
    ...doctors.map((d) => ({
      id: `account-${d.id}`,
      name: d.name,
      role: 'Doctor' as const,
      clinicId: d.clinicId,
      doctorId: d.id,
      active: true,
    })),
  ];

  const today = todayKey();
  const [prevMon] = previousWeek();
  const prevWed = shiftIsoDate(prevMon, 2);
  const prevThu = shiftIsoDate(prevMon, 3);
  const prevFri = shiftIsoDate(prevMon, 4);

  interface SampleSeedSpec {
    id: string;
    patientId: string;
    doctorId: string;
    date: string;
    time: string;
    visitType: string;
    reason: string;
    status: Appointment['status'];
    token: number;
    cancellationReason?: string;
  }

  const specs: SampleSeedSpec[] = [
    // Today
    {
      id: 'appt-today-1',
      patientId: 'patient-asha',
      doctorId: 'cc3',
      date: today,
      time: '10:00',
      visitType: 'In-clinic Consultation',
      reason: 'Persistent seasonal cough and general check-up',
      status: 'Accepted',
      token: 1,
    },
    {
      id: 'appt-today-2',
      patientId: 'patient-karthik',
      doctorId: 'cc1',
      date: today,
      time: '11:00',
      visitType: 'In-clinic Consultation',
      reason: 'Routine cardiac consultation & blood pressure review',
      status: 'Accepted',
      token: 1,
    },
    {
      id: 'appt-today-3',
      patientId: 'patient-siddharth',
      doctorId: 'cc2',
      date: today,
      time: '11:30',
      visitType: 'Follow-up Visit',
      reason: 'Follow-up dermatology skin review',
      status: 'Pending',
      token: 0,
    },
    {
      id: 'appt-today-4',
      patientId: 'patient-priya',
      doctorId: 'lc1',
      date: today,
      time: '09:30',
      visitType: 'In-clinic Consultation',
      reason: 'Mild fever and fatigue evaluation',
      status: 'Pending',
      token: 0,
    },
    {
      id: 'appt-today-5',
      patientId: 'patient-karthik',
      doctorId: 'lc1',
      date: today,
      time: '10:30',
      visitType: 'Follow-up Visit',
      reason: 'Annual family medicine lab report follow-up',
      status: 'Accepted',
      token: 1,
    },

    // Upcoming days
    {
      id: 'appt-up-1',
      patientId: 'patient-priya',
      doctorId: 'cc4',
      date: dayOffset(1),
      time: '10:30',
      visitType: 'In-clinic Consultation',
      reason: 'Paediatric wellness & immunisation check',
      status: 'Accepted',
      token: 1,
    },
    {
      id: 'appt-up-2',
      patientId: 'patient-asha',
      doctorId: 'cc1',
      date: dayOffset(2),
      time: '10:00',
      visitType: 'In-clinic Consultation',
      reason: 'Preventive cardiac screening',
      status: 'Accepted',
      token: 1,
    },
    {
      id: 'appt-up-3',
      patientId: 'patient-siddharth',
      doctorId: 'lc1',
      date: dayOffset(2),
      time: '11:00',
      visitType: 'In-clinic Consultation',
      reason: 'General wellness and prescription renewal',
      status: 'Pending',
      token: 0,
    },
    {
      id: 'appt-up-4',
      patientId: 'patient-karthik',
      doctorId: 'cc11',
      date: dayOffset(3),
      time: '10:30',
      visitType: 'In-clinic Consultation',
      reason: 'Preventive dental consultation & cleaning review',
      status: 'Pending',
      token: 0,
    },
    {
      id: 'appt-up-5',
      patientId: 'patient-asha',
      doctorId: 'cc2',
      date: dayOffset(5),
      time: '11:00',
      visitType: 'Follow-up Visit',
      reason: 'Skin care treatment review',
      status: 'Pending',
      token: 0,
    },

    // Previous week
    {
      id: 'appt-prev-1',
      patientId: 'patient-karthik',
      doctorId: 'cc1',
      date: prevMon,
      time: '09:30',
      visitType: 'In-clinic Consultation',
      reason: 'Preventive cardiac & lipid profile review',
      status: 'Completed',
      token: 1,
    },
    {
      id: 'appt-prev-2',
      patientId: 'patient-asha',
      doctorId: 'lc1',
      date: prevWed,
      time: '10:30',
      visitType: 'In-clinic Consultation',
      reason: 'Primary family consultation & wellness advice',
      status: 'Completed',
      token: 1,
    },
    {
      id: 'appt-prev-3',
      patientId: 'patient-priya',
      doctorId: 'cc8',
      date: prevThu,
      time: '12:30',
      visitType: 'Routine Check-up',
      reason: 'Annual women’s health wellness visit',
      status: 'Completed',
      token: 1,
    },
    {
      id: 'appt-prev-4',
      patientId: 'patient-siddharth',
      doctorId: 'cc5',
      date: prevFri,
      time: '11:30',
      visitType: 'Follow-up Visit',
      reason: 'Knee physiotherapy progress assessment',
      status: 'Accepted',
      token: 1,
    },
    {
      id: 'appt-prev-5',
      patientId: 'patient-asha',
      doctorId: 'cc3',
      date: dayOffset(-4),
      time: '09:30',
      visitType: 'In-clinic Consultation',
      reason: 'Throat discomfort consultation',
      status: 'Cancelled',
      token: 0,
      cancellationReason: 'Patient requested reschedule',
    },
  ];

  const appointments: Appointment[] = specs.map((spec) => {
    const patient = accounts.find((a) => a.id === spec.patientId)!;
    const doc = doctors.find((x) => x.id === spec.doctorId)!;
    const cl = clinics.find((x) => x.id === doc.clinicId)!;
    const route = cl.receptionist ? 'Receptionist' : 'Doctor';
    const createdAt = `${shiftIsoDate(spec.date, -1)}T09:15:00`;
    const acceptedAt =
      spec.status === 'Accepted' || spec.status === 'Completed'
        ? `${shiftIsoDate(spec.date, -1)}T11:30:00`
        : undefined;

    const events: Appointment['events'] = [];
    if (acceptedAt) {
      events.push({ status: 'Accepted', at: acceptedAt, by: route });
    }
    if (spec.status === 'Completed') {
      events.push({ status: 'Completed', at: `${spec.date}T13:00:00`, by: 'Doctor' });
    }
    if (spec.status === 'Cancelled') {
      events.push({
        status: 'Cancelled',
        at: `${shiftIsoDate(spec.date, -1)}T16:45:00`,
        by: 'Patient',
        note: spec.cancellationReason,
      });
    }

    return {
      id: spec.id,
      patientId: patient.id,
      patientName: patient.name,
      age: patient.age || '32',
      gender: patient.gender || 'Female',
      mobile: patient.phone || '9845011223',
      doctorId: doc.id,
      clinicId: cl.id,
      date: spec.date,
      time: spec.time,
      visitType: spec.visitType,
      reason: spec.reason,
      status: spec.status,
      token: spec.token,
      route,
      created: createdAt,
      acceptedDate: acceptedAt,
      cancellationReason: spec.cancellationReason,
      events,
    };
  });

  const issues: Issue[] = [
    {
      id: 'iss-1',
      title: 'SMS & WhatsApp live gateway integration',
      type: 'Feature Request',
      status: 'Open',
      priority: 'High',
      notes: 'Prepared client-side WhatsApp link fallback; backend API hookup planned for next release.',
      created: dayOffset(-2),
    },
    {
      id: 'iss-2',
      title: 'Print layout margins on Safari mobile',
      type: 'Enhancement',
      status: 'In Progress',
      priority: 'Medium',
      notes: 'Verify appointment slip print preview spacing on smaller viewports.',
      created: dayOffset(-5),
    },
  ];

  const notifications: ClinicNotification[] = [
    {
      id: 'notif-booking-1',
      category: 'booking',
      title: 'New appointment request (SC-TODAY-3)',
      message: `Siddharth Rao requested a Follow-up Visit with Dr. Nisha Rao at CityCare on ${today} at 11:30 AM.`,
      createdAt: `${shiftIsoDate(today, -1)}T09:15:00`,
      readBy: [],
      targetRoles: ['Receptionist', 'Hospital Admin', 'Admin', 'Patient'],
      clinicId: 'citycare',
      doctorId: 'cc2',
      patientId: 'patient-siddharth',
      appointmentId: 'appt-today-3',
    },
    {
      id: 'notif-booking-2',
      category: 'booking',
      title: 'New direct clinic booking (SC-TODAY-4)',
      message: `Priya Natarajan requested an In-clinic Consultation with Dr. Riya Nair at LittleCare on ${today} at 9:30 AM.`,
      createdAt: `${shiftIsoDate(today, -1)}T10:05:00`,
      readBy: [],
      targetRoles: ['Doctor', 'Patient', 'Admin'],
      clinicId: 'littlecare',
      doctorId: 'lc1',
      patientId: 'patient-priya',
      appointmentId: 'appt-today-4',
    },
    {
      id: 'notif-accept-1',
      category: 'acceptance',
      title: 'Appointment accepted — Token #01 issued',
      message: `Sneha Nair confirmed Asha Menon’s visit with Dr. Kabir Shah at CityCare for ${today} at 10:00 AM (Token #01).`,
      createdAt: `${shiftIsoDate(today, -1)}T11:30:00`,
      readBy: [],
      targetRoles: ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'],
      clinicId: 'citycare',
      doctorId: 'cc3',
      patientId: 'patient-asha',
      appointmentId: 'appt-today-1',
    },
    {
      id: 'notif-accept-2',
      category: 'acceptance',
      title: 'Direct doctor confirmation — Token #01 issued',
      message: `Dr. Riya Nair accepted Karthik Subramanian’s Follow-up Visit at LittleCare for ${today} at 10:30 AM (Token #01).`,
      createdAt: `${shiftIsoDate(today, -1)}T12:15:00`,
      readBy: [],
      targetRoles: ['Patient', 'Doctor', 'Admin'],
      clinicId: 'littlecare',
      doctorId: 'lc1',
      patientId: 'patient-karthik',
      appointmentId: 'appt-today-5',
    },
    {
      id: 'notif-complete-1',
      category: 'completion',
      title: 'Consultation marked Completed',
      message: `Dr. Aarav Mehta completed Karthik Subramanian’s Preventive cardiac review at CityCare (${prevMon}).`,
      createdAt: `${prevMon}T13:00:00`,
      readBy: ['platform-admin'],
      targetRoles: ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'],
      clinicId: 'citycare',
      doctorId: 'cc1',
      patientId: 'patient-karthik',
      appointmentId: 'appt-prev-1',
    },
    {
      id: 'notif-cancel-1',
      category: 'cancellation',
      title: 'Appointment cancelled',
      message: `Asha Menon’s consultation with Dr. Kabir Shah (${dayOffset(-4)}) was cancelled. Reason: Patient requested reschedule.`,
      createdAt: `${dayOffset(-5)}T16:45:00`,
      readBy: [],
      targetRoles: ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'],
      clinicId: 'citycare',
      doctorId: 'cc3',
      patientId: 'patient-asha',
      appointmentId: 'appt-prev-5',
    },
    {
      id: 'notif-profile-1',
      category: 'profile',
      title: 'Clinic schedule & contact settings synchronized',
      message: `CityCare updated its reception desk timings (Mon–Sat, 8:00 AM–8:00 PM) and verified local WhatsApp inquiry contact.`,
      createdAt: `${dayOffset(-2)}T09:00:00`,
      readBy: [],
      targetRoles: ['Hospital Admin', 'Receptionist', 'Doctor', 'Admin'],
      clinicId: 'citycare',
    },
  ];

  return {
    version: 3,
    clinics,
    doctors,
    accounts,
    appointments,
    auditLogs: [],
    notifications,
    issues,
    settings: {
      ...DEFAULT_SITE_SETTINGS,
      featuredClinicIds: [...DEFAULT_SITE_SETTINGS.featuredClinicIds],
      featuredDoctorIds: [...DEFAULT_SITE_SETTINGS.featuredDoctorIds],
      contactInfo: { ...DEFAULT_SITE_SETTINGS.contactInfo },
    },
  };
}

export const MEDICAL_SERVICES: Array<{ name: string; desc: string; specialty: string }> = [
  { name: 'General Medicine', desc: 'Primary care, fever, and adult wellness visits', specialty: 'General Medicine' },
  { name: 'Cardiology', desc: 'Heart health, preventive screening, and consultations', specialty: 'Cardiology' },
  { name: 'Dermatology', desc: 'Skin, hair, and evidence-based clinical care', specialty: 'Dermatology' },
  { name: 'Paediatrics', desc: 'Child wellness, growth monitoring, and guidance', specialty: 'Paediatrics' },
  { name: 'Orthopaedics', desc: 'Joint health, injuries, and mobility care', specialty: 'Orthopaedics' },
  { name: 'Neurology', desc: 'Headache, nerve, and neurological evaluations', specialty: 'Neurology' },
  { name: 'Dental Care', desc: 'Preventive and restorative oral care', specialty: 'Dental Care' },
  { name: 'ENT', desc: 'Ear, nose, and throat specialist assessments', specialty: 'ENT' },
  { name: 'Ophthalmology', desc: 'Comprehensive eye exams and preventive care', specialty: 'Ophthalmology' },
  { name: "Women's Health", desc: 'Respectful gynaecological care and routine check-ups', specialty: 'Gynaecology' },
];
