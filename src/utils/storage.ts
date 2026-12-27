import { Appointment, Clinic, Doctor, Locality } from '../types/clinic';

export const STORE_KEY = 'smart_clinic_demo_v3';
export const SESSION_KEY = 'smart_clinic_session_v3';

interface StorageAdapter {
  readonly available: boolean;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function createSafeStorage(storageName: 'localStorage' | 'sessionStorage'): StorageAdapter {
  const memory = new Map<string, string>();
  let native: Storage | null = null;
  try {
    const candidate = globalThis[storageName];
    const checkKey = 'smart_clinic_storage_check';
    candidate.setItem(checkKey, '1');
    candidate.removeItem(checkKey);
    native = candidate;
  } catch {
    native = null;
  }

  return {
    get available() {
      return Boolean(native);
    },
    getItem(key: string) {
      try {
        if (native) return native.getItem(key);
      } catch {
        native = null;
      }
      return memory.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      memory.set(key, String(value));
      try {
        if (native) native.setItem(key, String(value));
      } catch {
        native = null;
      }
    },
    removeItem(key: string) {
      memory.delete(key);
      try {
        if (native) native.removeItem(key);
      } catch {
        native = null;
      }
    },
  };
}

export const clinicLocal = createSafeStorage('localStorage');
export const clinicSession = createSafeStorage('sessionStorage');

export function uid(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function dayOffset(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Returns [monday, sunday] ISO date keys for the previous calendar week (Mon–Sun). */
export function previousWeek(): [string, string] {
  const day = (new Date().getDay() + 6) % 7; // Mon=0..Sun=6
  return [dayOffset(-day - 7), dayOffset(-day - 1)];
}

function toLocalDateKey(isoOrDate: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(isoOrDate)) return isoOrDate;
  const parsed = new Date(isoOrDate);
  if (Number.isNaN(parsed.getTime())) return isoOrDate.slice(0, 10);
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

export function acceptedLastWeek(record: Appointment, start: string, end: string): boolean {
  const event = (record.events || []).find(
    (e) => e.status === 'Accepted' && e.by === 'Receptionist'
  );
  const date = event
    ? toLocalDateKey(event.at)
    : record.status === 'Accepted' || record.status === 'Completed'
      ? record.date
      : '';
  return record.route === 'Receptionist' && date >= start && date <= end;
}

export function formatDateReadable(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function parseClock(clockStr: string): number {
  const match = clockStr.trim().match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
  if (!match) return 9 * 60;
  let hour = parseInt(match[1], 10);
  const minute = parseInt(match[2], 10);
  const meridiem = match[3].toUpperCase();
  if (meridiem === 'PM' && hour < 12) hour += 12;
  if (meridiem === 'AM' && hour === 12) hour = 0;
  return hour * 60 + minute;
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function workingDay(daysText: string, isoDate: string): boolean {
  if (!isoDate) return false;
  const [y, m, d] = isoDate.split('-').map(Number);
  if (!y || !m || !d) return false;
  const weekday = new Date(y, m - 1, d).getDay();
  const shortDay = DAY_NAMES[weekday];
  const text = (daysText || 'Mon–Sat').replace(/-/g, '–');

  if (text.includes('Daily') || text.includes('Every day')) return true;

  // Check range like Mon–Sat, Tue–Sat, Mon–Fri
  const rangeMatch = text.match(/(Sun|Mon|Tue|Wed|Thu|Fri|Sat)\s*–\s*(Sun|Mon|Tue|Wed|Thu|Fri|Sat)/i);
  if (rangeMatch) {
    const startIdx = DAY_NAMES.findIndex((n) => n.toLowerCase() === rangeMatch[1].toLowerCase());
    const endIdx = DAY_NAMES.findIndex((n) => n.toLowerCase() === rangeMatch[2].toLowerCase());
    if (startIdx !== -1 && endIdx !== -1) {
      if (startIdx <= endIdx) return weekday >= startIdx && weekday <= endIdx;
      return weekday >= startIdx || weekday <= endIdx;
    }
  }

  return text.toLowerCase().includes(shortDay.toLowerCase());
}

export function formatSlot24To12(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function slotList(hoursText: string): string[] {
  const normalized = (hoursText || '9:00 AM–1:00 PM').replace(/-/g, '–');
  const parts = normalized.split('–');
  const startMin = parseClock(parts[0] || '9:00 AM');
  const endMin = parseClock(parts[1] || '1:00 PM');
  const slots: string[] = [];
  for (let t = startMin; t < endMin; t += 30) {
    const h = Math.floor(t / 60);
    const m = t % 60;
    slots.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
  }
  return slots.length > 0 ? slots : ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30'];
}

export function getRemainingSlotsForDate(
  doctor: Doctor | undefined,
  clinic: Clinic | undefined,
  appointments: Appointment[],
  isoDate: string = todayKey()
): string[] {
  if (!doctor || !clinic) return [];
  if (doctor.active === false || clinic.active === false) return [];
  if (clinic.status === 'Temporarily Closed') return [];
  const today = todayKey();
  if (isoDate < today) return [];
  if (isoDate === today && doctor.today === false) return [];
  if (!workingDay(doctor.days, isoDate)) return [];

  const bookedTimes = new Set(
    appointments
      .filter((a) => a.doctorId === doctor.id && a.date === isoDate && a.status !== 'Cancelled')
      .map((a) => a.time)
  );

  const now = new Date();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return slotList(doctor.hours).filter((slot) => {
    if (bookedTimes.has(slot)) return false;
    if (isoDate === today) {
      const [hStr, mStr] = slot.split(':');
      const slotMinutes = parseInt(hStr, 10) * 60 + parseInt(mStr, 10);
      if (slotMinutes <= nowMinutes) return false;
    }
    return true;
  });
}

export function hasAvailableSlotToday(
  doctor: Doctor | undefined,
  clinic: Clinic | undefined,
  appointments: Appointment[]
): boolean {
  return getRemainingSlotsForDate(doctor, clinic, appointments, todayKey()).length > 0;
}

export function nextToken(
  appointments: Appointment[],
  _clinicId: string,
  doctorId: string,
  date: string
): number {
  const used = new Set<number>();
  for (const a of appointments) {
    if (a.doctorId === doctorId && a.date === date && Number(a.token) > 0) {
      used.add(Number(a.token));
    }
  }
  let candidate = used.size === 0 ? 1 : Math.max(...Array.from(used)) + 1;
  while (used.has(candidate)) {
    candidate += 1;
  }
  return candidate;
}

export function formatToken(token?: number | null): string {
  const num = Number(token) || 0;
  if (num <= 0) return 'Pending';
  return `#${String(num).padStart(2, '0')}`;
}

export function distanceKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function clinicPoint(clinic: Clinic, areas: Locality[]): { lat: number; lon: number } | null {
  if (typeof clinic.lat === 'number' && typeof clinic.lon === 'number') {
    return { lat: clinic.lat, lon: clinic.lon };
  }
  const haystack = `${clinic.area || ''} ${clinic.address || ''} ${clinic.city || ''}`.toLowerCase();
  const matched = areas.find((a) => haystack.includes(a.area.toLowerCase()));
  if (matched) return { lat: matched.lat, lon: matched.lon };
  return null;
}

export function resizeImageToDataUrl(file: File, maxSize = 400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Unsupported or corrupted image file.'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is not available in this browser.'));
          return;
        }
        ctx.drawImage(img, sx, sy, side, side, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.84));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function getClinicWhatsAppContact(clinic?: Clinic | null): string | null {
  const raw = clinic?.whatsappPhone?.trim() || '';
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 10 || digits.length > 15 || /^0+$/.test(digits)) {
    return null;
  }
  return raw;
}

export function buildWhatsAppLink(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '');
  const cleanPhone = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
