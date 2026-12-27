import type { Express, Request, Response } from 'express';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  ALLOWED_TRANSITIONS,
  authorizeAppointmentTransition,
  buildFictionalTestSeedData,
  computeAcceptanceRoute,
  computeNextServerToken,
  DATE_RE,
  hasActiveSlotConflict,
  HEX_RE,
  ID_RE,
  mapAppointmentPayloadToDbRow,
  mapClinicPayloadToDbRow,
  mapDoctorAvailabilityRow,
  normalizeInviteEmail,
  optStr,
  resolveCancellationRefundDecision,
  resolveSupabaseConfigFromEnv,
  safeId,
  safeStr,
  TIME_RE,
  type WorkflowApptStatus,
  type WorkflowClinicType,
  type WorkflowRole,
} from './supabaseLogic.ts';

const RUNTIME_ADMIN_EMAIL = 'desaisadiya752@gmail.com';
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
const FIREBASE_JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

const VALID_CLINIC_TYPES = new Set(['Large Hospital', 'Small Clinic']);
const VALID_CLINIC_STATUS = new Set(['Open', 'Temporarily Closed']);
const VALID_APPT_STATUS = new Set(['Pending', 'Accepted', 'Completed', 'Cancelled']);
const VALID_SOURCES = new Set(['online', 'walk_in']);
const VALID_PAY_STATUS = new Set(['Unpaid', 'Processing', 'Paid', 'Failed', 'Refund Pending', 'Refunded']);
const VALID_PAY_METHOD = new Set(['razorpay', 'clinic']);
const VALID_PAY_MODE = new Set(['demo', 'live']);
const VALID_PALETTES = new Set(['Ocean', 'Forest', 'Indigo', 'Crimson', 'SlateAmber', 'Custom']);
const VALID_NOTIF_CAT = new Set([
  'booking',
  'acceptance',
  'cancellation',
  'completion',
  'profile',
  'payment',
  'refund',
  'subscription',
]);
const VALID_SUB_STATUS = new Set(['Pending', 'Active', 'Past Due', 'Expired', 'Cancelled']);
const VALID_BILLING_CYCLE = new Set(['monthly', 'yearly']);
const VALID_GENDER = new Set(['Male', 'Female', 'Other']);
const VALID_STAFF_ROLES = new Set(['Hospital Admin', 'Receptionist', 'Doctor']);
const VALID_ONBOARDING_STATUS = new Set(['Not Started', 'In Review', 'Active', 'Restricted']);
const VALID_SETTLEMENT_STATUS = new Set(['Pending Onboarding', 'On Hold', 'Active', 'Settled']);

interface VerifiedCaller {
  uid: string;
  email: string;
  name: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

function getSupabaseConfig() {
  return resolveSupabaseConfigFromEnv(process.env);
}

let cachedClient: SupabaseClient | null = null;
let cachedKey = '';

function getSupabaseClient(): SupabaseClient | null {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;
  const sig = `${cfg.target}|${cfg.url}|${cfg.serviceRoleKey.slice(-8)}`;
  if (cachedClient && cachedKey === sig) return cachedClient;
  const isNewFormatKey =
    cfg.serviceRoleKey.startsWith('sb_secret_') ||
    cfg.serviceRoleKey.startsWith('sb_publishable_');

  const safeFetch: typeof fetch | undefined = isNewFormatKey
    ? async (input, init) => {
        const headers = new Headers(init?.headers);
        const authVal = headers.get('Authorization') || headers.get('authorization');
        if (authVal === `Bearer ${cfg.serviceRoleKey}`) {
          headers.delete('Authorization');
          headers.delete('authorization');
        }
        headers.set('apikey', cfg.serviceRoleKey);
        return fetch(input, { ...init, headers });
      }
    : undefined;

  cachedClient = createClient(cfg.url, cfg.serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    ...(safeFetch ? { global: { fetch: safeFetch } } : {}),
  });
  cachedKey = sig;
  return cachedClient;
}

async function verifyCaller(req: Request, sb?: SupabaseClient | null): Promise<VerifiedCaller | null> {
  const header = String(req.headers.authorization || '');
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;

  // 1. Verify Firebase ID Token (Google Sign-In)
  if (FIREBASE_PROJECT_ID) {
    try {
      const { payload } = await jwtVerify(token, FIREBASE_JWKS, {
        issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
        audience: FIREBASE_PROJECT_ID,
        algorithms: ['RS256'],
      });
      const uid = typeof payload.sub === 'string' ? payload.sub : '';
      const email = typeof payload.email === 'string' ? payload.email : '';
      const name = typeof payload.name === 'string' ? payload.name : email.split('@')[0] || 'User';
      const emailVerified = Boolean(payload.email_verified);
      if (uid && ID_RE.test(uid)) {
        const isAdmin =
          emailVerified && email.toLowerCase() === RUNTIME_ADMIN_EMAIL.toLowerCase();
        return { uid, email, name, emailVerified, isAdmin };
      }
    } catch {
      // Fallback to Supabase Auth verification below if token belongs to Supabase Auth
    }
  }

  // 2. Verify Supabase Auth JWT (if caller authenticated via Supabase Auth)
  const client = sb ?? getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client.auth.getUser(token);
      const user = data?.user;
      if (!error && user && ID_RE.test(user.id)) {
        const email = user.email || '';
        const emailVerified = Boolean(user.email_confirmed_at || user.confirmed_at);
        const meta = (user.user_metadata || {}) as Record<string, unknown>;
        const name = safeStr(meta.full_name || meta.name, 120) || email.split('@')[0] || 'User';
        const isAdmin =
          emailVerified && email.toLowerCase() === RUNTIME_ADMIN_EMAIL.toLowerCase();
        return { uid: user.id, email, name, emailVerified, isAdmin };
      }
    } catch {
      return null;
    }
  }

  return null;
}

async function isClinicOwner(sb: SupabaseClient, clinicId: string, uid: string): Promise<boolean> {
  const { data } = await sb
    .from('clinics')
    .select('owner_uid')
    .eq('id', clinicId)
    .maybeSingle();
  return Boolean(data && data.owner_uid === uid);
}

async function getClinicMembershipRole(
  sb: SupabaseClient,
  clinicId: string,
  caller: VerifiedCaller
): Promise<{ isOwner: boolean; staffRole: WorkflowRole | null; doctorId: string | null }> {
  const isOwner = await isClinicOwner(sb, clinicId, caller.uid);
  const { data: staffRow } = await sb
    .from('clinic_staff')
    .select('role, doctor_id, active')
    .eq('clinic_id', clinicId)
    .eq('uid', caller.uid)
    .maybeSingle();

  const staffActive = Boolean(staffRow && staffRow.active === true);
  let staffRole: WorkflowRole | null = staffActive ? (staffRow!.role as WorkflowRole) : null;
  let doctorId: string | null = staffActive && staffRow?.doctor_id ? String(staffRow.doctor_id) : null;

  // Also check direct user_uid link on doctors table for Small Clinic solo doctors
  if (!doctorId) {
    const { data: linkedDoc } = await sb
      .from('doctors')
      .select('id, active')
      .eq('clinic_id', clinicId)
      .eq('user_uid', caller.uid)
      .maybeSingle();
    if (linkedDoc && linkedDoc.active !== false) {
      doctorId = String(linkedDoc.id);
      if (!staffRole) staffRole = 'Doctor';
    }
  }

  if (caller.isAdmin) {
    return { isOwner, staffRole: 'Admin', doctorId };
  }
  if (!staffRole && isOwner) {
    staffRole = 'Hospital Admin';
  }
  return { isOwner, staffRole, doctorId };
}

async function isClinicMember(sb: SupabaseClient, clinicId: string, uid: string): Promise<boolean> {
  if (await isClinicOwner(sb, clinicId, uid)) return true;
  const { data } = await sb
    .from('clinic_staff')
    .select('active')
    .eq('clinic_id', clinicId)
    .eq('uid', uid)
    .maybeSingle();
  if (data && data.active === true) return true;
  const { data: docData } = await sb
    .from('doctors')
    .select('active')
    .eq('clinic_id', clinicId)
    .eq('user_uid', uid)
    .maybeSingle();
  return Boolean(docData && docData.active === true);
}

function handleDbError(res: Response, err: unknown, message: string): Response {
  console.error('Supabase route error:', err);
  return res.status(500).json({ error: message });
}

export function registerSupabaseRoutes(app: Express): void {
  // Status & lightweight schema check (never leaks URLs, keys, SQL errors, or table names)
  app.get('/api/supabase/status', async (_req, res) => {
    const cfg = getSupabaseConfig();
    const paymentMode =
      process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
        ? 'live'
        : 'demo';

    if (!cfg) {
      return res.json({
        configured: false,
        mode: 'fallback',
        target: 'fallback',
        schemaReady: false,
        paymentMode,
      });
    }
    const sb = getSupabaseClient();
    if (!sb) {
      return res.json({
        configured: false,
        mode: 'fallback',
        target: 'fallback',
        schemaReady: false,
        paymentMode,
      });
    }
    try {
      const checks = await Promise.all([
        sb.from('clinics').select('id').limit(1),
        sb.from('doctors').select('id').limit(1),
        sb.from('appointments').select('id').limit(1),
        sb.from('doctor_availability').select('doctor_id').limit(1),
        sb.from('subscription_plans').select('id').limit(1),
      ]);
      const failedChecks = checks.filter((c) => c.error);
      const failedCheck = failedChecks[0];
      const firstErr = failedCheck?.error as
        | { code?: string; message?: string; status?: number }
        | undefined;
      const schemaReady = !firstErr;
      let keyRole: string = 'unknown';
      if (cfg.serviceRoleKey.startsWith('sb_publishable_')) keyRole = 'sb_publishable';
      else if (cfg.serviceRoleKey.startsWith('sb_secret_')) keyRole = 'sb_secret';
      else if (cfg.serviceRoleKey.split('.').length === 3) {
        try {
          const payload = JSON.parse(
            Buffer.from(cfg.serviceRoleKey.split('.')[1], 'base64url').toString('utf8')
          ) as { role?: string };
          if (payload?.role === 'anon' || payload?.role === 'service_role') {
            keyRole = payload.role;
          }
        } catch {
          keyRole = 'malformed_jwt';
        }
      }
      let statusReason = 'ok';
      let errorCode: string | null = null;
      let httpStatus: number | null = null;
      if (firstErr) {
        const msg = String(firstErr.message || '').toLowerCase();
        const code = String(firstErr.code || '').toUpperCase();
        httpStatus = Number(failedCheck?.status || firstErr.status || 0) || null;
        errorCode = code || (httpStatus ? `HTTP_${httpStatus}` : null);
        if (msg.includes('legacy')) {
          statusReason = 'legacy_keys_disabled';
        } else if (msg.includes('forbidden use of secret')) {
          statusReason = 'browser_secret_header';
        } else if (msg.includes('invalid api key') || msg.includes('jwt')) {
          statusReason = 'invalid_api_key';
        } else if (code === '42501' || msg.includes('permission denied')) {
          statusReason = msg.includes('set role')
            ? 'cannot_set_role'
            : msg.includes('schema')
              ? 'schema_permission_denied'
              : msg.includes('row-level')
                ? 'rls_denied'
                : 'table_permission_denied';
        } else if (
          code === 'PGRST205' ||
          code === '42P01' ||
          httpStatus === 404 ||
          msg.includes('could not find the table') ||
          msg.includes('does not exist')
        ) {
          statusReason = 'missing_schema';
        } else if (httpStatus === 401 || httpStatus === 403) {
          statusReason = 'invalid_api_key';
        } else if (
          msg.includes('fetch') ||
          msg.includes('enotfound') ||
          msg.includes('econn') ||
          msg.includes('timeout') ||
          msg.includes('network') ||
          msg.includes('proxy') ||
          msg.includes('socket')
        ) {
          statusReason = 'network_unreachable';
        } else {
          statusReason = 'unknown_error';
        }
      }
      return res.json({
        configured: true,
        mode: 'supabase',
        target: cfg.target,
        schemaReady,
        keyRole,
        failedCount: failedChecks.length,
        statusReason,
        errorCode,
        httpStatus,
        paymentMode,
      });
    } catch {
      return res.json({
        configured: true,
        mode: 'supabase',
        target: cfg.target,
        schemaReady: false,
        statusReason: 'network_unreachable',
        paymentMode,
      });
    }
  });

  // Non-destructive seed of fictional test catalog (strictly Test DB only, never overwrites existing rows)
  app.post('/api/supabase/test/seed', async (req, res) => {
    const cfg = getSupabaseConfig();
    const sb = getSupabaseClient();
    if (!cfg || !sb) {
      return res.status(503).json({
        fallbackRequired: true,
        error: 'Smart Clinic Test database is not connected.',
      });
    }
    if (cfg.target !== 'test') {
      return res.status(403).json({
        error: 'Test seeding is strictly disabled when connected to a production database.',
      });
    }

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    try {
      const seed = buildFictionalTestSeedData(caller.uid);
      const { error: userErr } = await sb
        .from('users')
        .upsert(seed.ownerUser, { onConflict: 'uid', ignoreDuplicates: true });
      if (userErr) return handleDbError(res, userErr, 'Unable to initialize fictional owner record.');

      const { error: settingsErr } = await sb
        .from('public_settings')
        .upsert(seed.settings, { onConflict: 'id', ignoreDuplicates: true });
      if (settingsErr) return handleDbError(res, settingsErr, 'Unable to seed test site settings.');

      const { error: clinicsErr } = await sb
        .from('clinics')
        .upsert(seed.clinics, { onConflict: 'id', ignoreDuplicates: true });
      if (clinicsErr) return handleDbError(res, clinicsErr, 'Unable to seed fictional clinics.');

      const { error: doctorsErr } = await sb
        .from('doctors')
        .upsert(seed.doctors, { onConflict: 'id', ignoreDuplicates: true });
      if (doctorsErr) return handleDbError(res, doctorsErr, 'Unable to seed fictional doctors.');

      const { error: availErr } = await sb
        .from('doctor_availability')
        .upsert(seed.availability, { onConflict: 'doctor_id', ignoreDuplicates: true });
      if (availErr) return handleDbError(res, availErr, 'Unable to seed doctor availability.');

      const { error: plansErr } = await sb
        .from('subscription_plans')
        .upsert(seed.plans, { onConflict: 'id', ignoreDuplicates: true });
      if (plansErr) return handleDbError(res, plansErr, 'Unable to seed subscription plans.');

      return res.status(201).json({
        ok: true,
        target: 'test',
        paymentMode: 'demo',
        seededCounts: {
          clinics: seed.clinics.length,
          doctors: seed.doctors.length,
          availability: seed.availability.length,
          plans: seed.plans.length,
        },
      });
    } catch (err) {
      return handleDbError(res, err, 'Unable to seed Smart Clinic Test data.');
    }
  });

  // Public catalog: active clinics, active doctors (+ availability), subscription plans, and public site settings
  app.get('/api/supabase/catalog', async (_req, res) => {
    const sb = getSupabaseClient();
    if (!sb) {
      return res.status(503).json({ fallbackRequired: true, error: 'Supabase is not configured.' });
    }
    try {
      const [settingsRes, clinicsRes, doctorsRes, availRes, plansRes] = await Promise.all([
        sb.from('public_settings').select('*').eq('id', 'site').maybeSingle(),
        sb
          .from('clinics')
          .select(
            'id, owner_uid, name, type, city, area, address, specialty, specialties, timings, status, receptionist, receptionist_name, receptionist_phone, phone, whatsapp_phone, email, description, lat, lon, payment_setup, active'
          )
          .eq('active', true)
          .limit(100),
        sb
          .from('doctors')
          .select(
            'id, clinic_id, user_uid, name, specialty, qualification, experience, reg, languages, fee, days, hours, intro, city, gender, photo_removed, photo_consent, today, active'
          )
          .eq('active', true)
          .limit(200),
        sb.from('doctor_availability').select('*').limit(200),
        sb.from('subscription_plans').select('*').eq('active', true).limit(20),
      ]);

      if (settingsRes.error || clinicsRes.error || doctorsRes.error) {
        return handleDbError(
          res,
          settingsRes.error || clinicsRes.error || doctorsRes.error,
          'Unable to load clinic directory from Supabase.'
        );
      }

      const availByDoc = new Map<string, Record<string, unknown>>();
      if (!availRes.error && Array.isArray(availRes.data)) {
        for (const a of availRes.data) {
          availByDoc.set(String(a.doctor_id), a as Record<string, unknown>);
        }
      }

      const doctors = (doctorsRes.data || []).map((doc) => {
        const av = availByDoc.get(String(doc.id));
        if (!av) return doc;
        return {
          ...doc,
          days: av.working_days || doc.days,
          hours: av.working_hours || doc.hours,
          today: typeof av.available_today === 'boolean' ? av.available_today : doc.today,
        };
      });

      return res.json({
        settings: settingsRes.data || null,
        clinics: clinicsRes.data || [],
        doctors,
        subscriptionPlans: plansRes.error ? [] : plansRes.data || [],
      });
    } catch (err) {
      return handleDbError(res, err, 'Unable to load clinic directory from Supabase.');
    }
  });

  // Sync verified user profile, auto-claim email staff invites, and load scoped records
  app.post('/api/supabase/me/sync', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    try {
      const { data: existingUser, error: readErr } = await sb
        .from('users')
        .select('*')
        .eq('uid', caller.uid)
        .maybeSingle();
      if (readErr) return handleDbError(res, readErr, 'Unable to read user profile.');

      let profile = existingUser;
      if (!profile) {
        const { data: created, error: createErr } = await sb
          .from('users')
          .insert({
            uid: caller.uid,
            name: safeStr(caller.name, 120) || 'Patient',
            email: safeStr(caller.email, 180),
            role: caller.isAdmin ? 'Admin' : 'Patient',
            active: true,
          })
          .select('*')
          .single();
        if (createErr) return handleDbError(res, createErr, 'Unable to initialize user profile.');
        profile = created;
      }

      // Claim pending staff_invites matching caller's verified email
      const normalizedEmail = normalizeInviteEmail(caller.email);
      if (normalizedEmail) {
        const { data: invites } = await sb
          .from('staff_invites')
          .select('*')
          .ilike('email', normalizedEmail)
          .eq('active', true)
          .limit(10);

        if (Array.isArray(invites) && invites.length > 0) {
          for (const inv of invites) {
            await sb.from('clinic_staff').upsert({
              clinic_id: inv.clinic_id,
              uid: caller.uid,
              role: inv.role,
              doctor_id: inv.doctor_id || null,
              name: inv.name || profile.name,
              email: normalizedEmail,
              phone: inv.phone || profile.phone || null,
              active: true,
              updated_at: new Date().toISOString(),
            });
            if (inv.role === 'Doctor' && inv.doctor_id) {
              await sb
                .from('doctors')
                .update({ user_uid: caller.uid, updated_at: new Date().toISOString() })
                .eq('id', inv.doctor_id);
            }
            if (!inv.claimed_uid) {
              await sb
                .from('staff_invites')
                .update({ claimed_uid: caller.uid, updated_at: new Date().toISOString() })
                .eq('id', inv.id);
            }
          }
        }
      }

      const staffQuery = caller.isAdmin
        ? sb.from('clinic_staff').select('*').limit(100)
        : sb.from('clinic_staff').select('*').eq('uid', caller.uid).eq('active', true).limit(25);
      const clinicsQuery = caller.isAdmin
        ? sb.from('clinics').select('*').limit(100)
        : sb.from('clinics').select('*').eq('owner_uid', caller.uid).limit(25);

      const [staffRes, clinicsRes] = await Promise.all([staffQuery, clinicsQuery]);
      if (staffRes.error || clinicsRes.error) {
        return handleDbError(
          res,
          staffRes.error || clinicsRes.error,
          'Unable to load workspace data.'
        );
      }

      const staffMemberships = staffRes.data || [];
      const ownedClinics = clinicsRes.data || [];

      const memberClinicIds = Array.from(
        new Set([
          ...ownedClinics.map((c) => String(c.id)),
          ...staffMemberships.map((s) => String(s.clinic_id)),
        ])
      ).slice(0, 20);

      // Include clinics where user is assigned staff (even if not owner_uid)
      let staffClinics: Record<string, unknown>[] = [];
      const nonOwnedClinicIds = memberClinicIds.filter(
        (id) => !ownedClinics.some((c) => String(c.id) === id)
      );
      if (!caller.isAdmin && nonOwnedClinicIds.length > 0) {
        const { data: extraClinics } = await sb
          .from('clinics')
          .select('*')
          .in('id', nonOwnedClinicIds)
          .limit(20);
        if (Array.isArray(extraClinics)) staffClinics = extraClinics as Record<string, unknown>[];
      }

      const allAccessibleClinics = [...ownedClinics, ...staffClinics];
      const clinicStaffMembersMap = new Map<string, Record<string, unknown>>();
      for (const s of staffMemberships) {
        clinicStaffMembersMap.set(`${s.clinic_id}::${s.uid}`, s as Record<string, unknown>);
      }
      if (!caller.isAdmin && ownedClinics.length > 0) {
        const ownedIds = ownedClinics.map((c) => String(c.id));
        const { data: teamRows } = await sb
          .from('clinic_staff')
          .select('*')
          .in('clinic_id', ownedIds)
          .limit(100);
        for (const r of teamRows || []) {
          clinicStaffMembersMap.set(`${r.clinic_id}::${r.uid}`, r as Record<string, unknown>);
        }
      }

      const appointmentsMap = new Map<string, Record<string, unknown>>();
      const notificationsMap = new Map<string, Record<string, unknown>>();
      const paymentsMap = new Map<string, Record<string, unknown>>();
      const subscriptionsMap = new Map<string, Record<string, unknown>>();
      let allUsers: Record<string, unknown>[] = [];
      let clinicDoctors: Record<string, unknown>[] = [];
      let subscriptionPlans: Record<string, unknown>[] = [];

      const { data: plansData } = await sb.from('subscription_plans').select('*').limit(30);
      if (Array.isArray(plansData)) subscriptionPlans = plansData as Record<string, unknown>[];

      if (caller.isAdmin) {
        const [aRes, nRes, pRes, sRes, uRes, dRes] = await Promise.all([
          sb.from('appointments').select('*').order('created_at', { ascending: false }).limit(200),
          sb.from('notifications').select('*').order('created_at', { ascending: false }).limit(150),
          sb.from('payments').select('*').order('created_at', { ascending: false }).limit(200),
          sb.from('subscriptions').select('*').order('created_at', { ascending: false }).limit(100),
          sb.from('users').select('*').limit(200),
          sb.from('doctors').select('*').limit(200),
        ]);
        for (const r of aRes.data || []) appointmentsMap.set(String(r.id), r);
        for (const r of nRes.data || []) notificationsMap.set(String(r.id), r);
        for (const r of pRes.data || []) paymentsMap.set(String(r.id), r);
        for (const r of sRes.data || []) subscriptionsMap.set(String(r.id), r);
        allUsers = (uRes.data || []) as Record<string, unknown>[];
        clinicDoctors = (dRes.data || []) as Record<string, unknown>[];
      } else {
        const [myAppts, myNotifs, myPays] = await Promise.all([
          sb
            .from('appointments')
            .select('*')
            .eq('patient_uid', caller.uid)
            .order('created_at', { ascending: false })
            .limit(80),
          sb
            .from('notifications')
            .select('*')
            .eq('recipient_uid', caller.uid)
            .order('created_at', { ascending: false })
            .limit(80),
          sb
            .from('payments')
            .select('*')
            .eq('patient_uid', caller.uid)
            .order('created_at', { ascending: false })
            .limit(80),
        ]);
        for (const r of myAppts.data || []) appointmentsMap.set(String(r.id), r);
        for (const r of myNotifs.data || []) notificationsMap.set(String(r.id), r);
        for (const r of myPays.data || []) paymentsMap.set(String(r.id), r);

        if (memberClinicIds.length > 0) {
          const [cAppts, cNotifs, cPays, cSubs, cDocs] = await Promise.all([
            sb
              .from('appointments')
              .select('*')
              .in('clinic_id', memberClinicIds)
              .order('created_at', { ascending: false })
              .limit(150),
            sb
              .from('notifications')
              .select('*')
              .in('clinic_id', memberClinicIds)
              .order('created_at', { ascending: false })
              .limit(100),
            sb
              .from('payments')
              .select('*')
              .in('clinic_id', memberClinicIds)
              .order('created_at', { ascending: false })
              .limit(150),
            sb.from('subscriptions').select('*').in('clinic_id', memberClinicIds).limit(30),
            sb.from('doctors').select('*').in('clinic_id', memberClinicIds).limit(100),
          ]);
          for (const r of cAppts.data || []) appointmentsMap.set(String(r.id), r);
          for (const r of cNotifs.data || []) notificationsMap.set(String(r.id), r);
          for (const r of cPays.data || []) paymentsMap.set(String(r.id), r);
          for (const r of cSubs.data || []) subscriptionsMap.set(String(r.id), r);
          clinicDoctors = (cDocs.data || []) as Record<string, unknown>[];
        }
      }

      return res.json({
        profile: { ...profile, role: caller.isAdmin ? 'Admin' : profile.role },
        isAdmin: caller.isAdmin,
        staffMemberships: Array.from(clinicStaffMembersMap.values()),
        ownedClinics: allAccessibleClinics,
        doctors: clinicDoctors,
        users: allUsers,
        appointments: Array.from(appointmentsMap.values()),
        notifications: Array.from(notificationsMap.values()),
        payments: Array.from(paymentsMap.values()),
        subscriptions: Array.from(subscriptionsMap.values()),
        subscriptionPlans,
      });
    } catch (err) {
      return handleDbError(res, err, 'Unable to synchronize account with Supabase.');
    }
  });

  // Update own profile (PII & role locked)
  app.patch('/api/supabase/me/profile', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const name = safeStr(body.name, 120);
    if (!name) return res.status(400).json({ error: 'Name is required.' });

    try {
      const { error } = await sb
        .from('users')
        .update({
          name,
          phone: optStr(body.phone, 30),
          age: optStr(body.age, 10),
          gender: optStr(body.gender, 24),
          updated_at: new Date().toISOString(),
        })
        .eq('uid', caller.uid);
      if (error) return handleDbError(res, error, 'Unable to update profile.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update profile.');
    }
  });

  // Create clinic + owner staff role + optional first doctor (+ availability) + optional subscription
  app.post('/api/supabase/clinics', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const body = (req.body || {}) as {
      clinic?: Record<string, unknown>;
      ownerName?: string;
      optionalDoctor?: Record<string, unknown>;
      optionalSubscription?: Record<string, unknown>;
    };
    const c = body.clinic || {};
    const clinicId = safeId(c.id);
    const name = safeStr(c.name, 140);
    const type = safeStr(c.type, 40);
    const city = safeStr(c.city, 80);
    const address = safeStr(c.address, 260);
    const specialty = safeStr(c.specialty, 80);
    const timings = safeStr(c.timings, 120);
    const status = safeStr(c.status, 40) || 'Open';

    if (
      !clinicId ||
      name.length < 2 ||
      !VALID_CLINIC_TYPES.has(type) ||
      !city ||
      address.length < 3 ||
      !specialty ||
      !timings ||
      !VALID_CLINIC_STATUS.has(status)
    ) {
      return res.status(400).json({ error: 'Invalid clinic details.' });
    }

    try {
      const clinicRow = mapClinicPayloadToDbRow(c, caller.uid);
      const { error: clinicErr } = await sb.from('clinics').insert(clinicRow);
      if (clinicErr) return handleDbError(res, clinicErr, 'Unable to create clinic.');

      const { error: staffErr } = await sb.from('clinic_staff').upsert({
        clinic_id: clinicId,
        uid: caller.uid,
        role: 'Hospital Admin',
        name: safeStr(body.ownerName, 120) || caller.name || 'Clinic Head',
        email: normalizeInviteEmail(caller.email) || null,
        active: true,
      });
      if (staffErr) return handleDbError(res, staffErr, 'Unable to assign clinic owner role.');

      if (body.optionalDoctor) {
        const d = body.optionalDoctor;
        const docId = safeId(d.id);
        const docName = safeStr(d.name, 120);
        const docSpec = safeStr(d.specialty, 80);
        if (docId && docName.length >= 2 && docSpec) {
          const gender = safeStr(d.gender, 16);
          const days = safeStr(d.days, 80) || 'Mon–Sat';
          const hours = safeStr(d.hours, 80) || '9:00 AM–1:00 PM';
          const today = d.today !== false;
          const { error: docErr } = await sb.from('doctors').insert({
            id: docId,
            clinic_id: clinicId,
            name: docName,
            specialty: docSpec,
            qualification: optStr(d.qualification, 140),
            experience: optStr(d.experience, 40),
            reg: optStr(d.reg, 60),
            languages: optStr(d.languages, 120),
            fee: safeStr(d.fee, 30) || '₹500',
            days,
            hours,
            intro: safeStr(d.intro, 600),
            city: safeStr(d.city, 80) || city,
            gender: VALID_GENDER.has(gender) ? gender : null,
            photo_removed: Boolean(d.photoRemoved),
            photo_consent: d.photoConsent !== false,
            today,
            active: d.active !== false,
          });
          if (docErr) {
            return handleDbError(res, docErr, 'Clinic created, but doctor profile could not be saved.');
          }
          await sb.from('doctor_availability').upsert(
            mapDoctorAvailabilityRow({
              id: docId,
              clinicId,
              days,
              hours,
              today,
            })
          );
        }
      }

      if (body.optionalSubscription) {
        const s = body.optionalSubscription;
        const subId = safeId(s.id);
        const billingCycle = safeStr(s.billingCycle, 20);
        const subStatus = safeStr(s.status, 20);
        const mode = safeStr(s.mode, 10);
        if (
          subId &&
          VALID_BILLING_CYCLE.has(billingCycle) &&
          VALID_SUB_STATUS.has(subStatus) &&
          VALID_PAY_MODE.has(mode)
        ) {
          await sb.from('subscriptions').insert({
            id: subId,
            clinic_id: clinicId,
            plan_id: safeStr(s.planId, 80) || 'plan_small',
            plan_name: safeStr(s.planName, 120) || 'Clinic Plan',
            amount_inr: Math.max(0, Math.min(500000, Math.round(Number(s.amountInr) || 0))),
            billing_cycle: billingCycle,
            status: subStatus,
            auto_renew: Boolean(s.autoRenew),
            consent_accepted: Boolean(s.consentAccepted),
            admin_approved: s.adminApproved !== false,
            mode,
            started_at: optStr(s.startedAt, 64) || new Date().toISOString(),
            current_period_end: optStr(s.currentPeriodEnd, 64),
            next_renewal_date: optStr(s.nextRenewalDate, 64),
            payment_history: Array.isArray(s.paymentHistory) ? s.paymentHistory.slice(0, 50) : [],
          });
        }
      }

      return res.status(201).json({ ok: true, clinicId });
    } catch (err) {
      return handleDbError(res, err, 'Unable to create clinic.');
    }
  });

  // Update clinic (clinic owner, Clinic Head, Small Clinic doctor-owner, or Admin)
  app.patch('/api/supabase/clinics/:id', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.id);
    if (!clinicId) return res.status(400).json({ error: 'Invalid clinic ID.' });

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      const allowed =
        caller.isAdmin ||
        membership.isOwner ||
        membership.staffRole === 'Hospital Admin' ||
        membership.staffRole === 'Receptionist' ||
        membership.staffRole === 'Doctor';
      if (!allowed) return res.status(403).json({ error: 'Not authorized to update this clinic.' });

      const c = (req.body || {}) as Record<string, unknown>;
      const type = safeStr(c.type, 40);
      const status = safeStr(c.status, 40) || 'Open';
      if (type && !VALID_CLINIC_TYPES.has(type)) {
        return res.status(400).json({ error: 'Invalid clinic type.' });
      }
      if (!VALID_CLINIC_STATUS.has(status)) {
        return res.status(400).json({ error: 'Invalid clinic status.' });
      }

      const rawSpecialties = Array.isArray(c.specialties)
        ? c.specialties.map((s) => safeStr(s, 80)).filter(Boolean).slice(0, 20)
        : undefined;
      const isLarge = type === 'Large Hospital';
      const receptionistVal = isLarge
        ? true
        : typeof c.receptionist === 'boolean'
          ? c.receptionist
          : undefined;

      const { error } = await sb
        .from('clinics')
        .update({
          name: safeStr(c.name, 140) || undefined,
          type: type || undefined,
          city: safeStr(c.city, 80) || undefined,
          area: optStr(c.area, 80),
          address: safeStr(c.address, 260) || undefined,
          specialty: safeStr(c.specialty, 80) || undefined,
          specialties: rawSpecialties,
          timings: safeStr(c.timings, 120) || undefined,
          status,
          receptionist: receptionistVal,
          receptionist_name: c.receptionistName !== undefined ? optStr(c.receptionistName, 120) : undefined,
          receptionist_phone: c.receptionistPhone !== undefined ? optStr(c.receptionistPhone, 40) : undefined,
          phone: optStr(c.phone, 40),
          whatsapp_phone: optStr(c.whatsappPhone, 40),
          email: optStr(c.email, 180),
          description: safeStr(c.desc, 600),
          lat: typeof c.lat === 'number' && Number.isFinite(c.lat) ? c.lat : undefined,
          lon: typeof c.lon === 'number' && Number.isFinite(c.lon) ? c.lon : undefined,
          updated_at: new Date().toISOString(),
        })
        .eq('id', clinicId);
      if (error) return handleDbError(res, error, 'Unable to update clinic.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update clinic.');
    }
  });

  // Archive or restore clinic (Admin or clinic owner)
  app.patch('/api/supabase/clinics/:id/status', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.id);
    if (!clinicId) return res.status(400).json({ error: 'Invalid clinic ID.' });
    const body = (req.body || {}) as { active?: unknown };
    if (typeof body.active !== 'boolean') {
      return res.status(400).json({ error: 'Boolean active flag is required.' });
    }

    try {
      const allowed = caller.isAdmin || (await isClinicOwner(sb, clinicId, caller.uid));
      if (!allowed) return res.status(403).json({ error: 'Not authorized to change clinic status.' });

      const { error } = await sb
        .from('clinics')
        .update({ active: body.active, updated_at: new Date().toISOString() })
        .eq('id', clinicId);
      if (error) return handleDbError(res, error, 'Unable to update clinic active status.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update clinic active status.');
    }
  });

  // Update clinic payment setup (Clinic Head sets acceptanceDeadlineMinutes; Admin sets onboarding/settlement/linkedAccount)
  app.patch('/api/supabase/clinics/:id/payment-setup', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.id);
    if (!clinicId) return res.status(400).json({ error: 'Invalid clinic ID.' });

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      if (!caller.isAdmin && !membership.isOwner && membership.staffRole !== 'Hospital Admin') {
        return res.status(403).json({ error: 'Not authorized to update clinic payment setup.' });
      }

      const { data: existingClinic } = await sb
        .from('clinics')
        .select('payment_setup')
        .eq('id', clinicId)
        .maybeSingle();
      if (!existingClinic) return res.status(404).json({ error: 'Clinic not found.' });

      const current = (existingClinic.payment_setup || {}) as Record<string, unknown>;
      const patch = (req.body || {}) as Record<string, unknown>;
      const nextSetup: Record<string, unknown> = {
        onboardingStatus: safeStr(current.onboardingStatus, 32) || 'Not Started',
        settlementStatus: safeStr(current.settlementStatus, 32) || 'Pending Onboarding',
        linkedAccountId: optStr(current.linkedAccountId, 80) || undefined,
        liveCollectionEnabled: Boolean(current.liveCollectionEnabled),
        acceptanceDeadlineMinutes: Math.max(
          5,
          Math.min(180, Math.round(Number(current.acceptanceDeadlineMinutes) || 15))
        ),
        bankSummary: optStr(current.bankSummary, 160) || undefined,
        updatedAt: new Date().toISOString(),
      };

      if (typeof patch.acceptanceDeadlineMinutes === 'number') {
        nextSetup.acceptanceDeadlineMinutes = Math.max(
          5,
          Math.min(180, Math.round(patch.acceptanceDeadlineMinutes))
        );
      }

      if (caller.isAdmin) {
        const ob = safeStr(patch.onboardingStatus, 32);
        const st = safeStr(patch.settlementStatus, 32);
        if (ob && VALID_ONBOARDING_STATUS.has(ob)) nextSetup.onboardingStatus = ob;
        if (st && VALID_SETTLEMENT_STATUS.has(st)) nextSetup.settlementStatus = st;
        if (patch.linkedAccountId !== undefined) {
          nextSetup.linkedAccountId = optStr(patch.linkedAccountId, 80) || undefined;
        }
        if (patch.bankSummary !== undefined) {
          nextSetup.bankSummary = optStr(patch.bankSummary, 160) || undefined;
        }
        if (typeof patch.liveCollectionEnabled === 'boolean') {
          const razorpayLiveReady = Boolean(
            process.env.RAZORPAY_KEY_ID?.trim() && process.env.RAZORPAY_KEY_SECRET?.trim()
          );
          nextSetup.liveCollectionEnabled =
            razorpayLiveReady &&
            nextSetup.onboardingStatus === 'Active' &&
            patch.liveCollectionEnabled;
        }
      }

      const { error } = await sb
        .from('clinics')
        .update({ payment_setup: nextSetup, updated_at: new Date().toISOString() })
        .eq('id', clinicId);
      if (error) return handleDbError(res, error, 'Unable to update payment setup.');
      return res.json({ ok: true, paymentSetup: nextSetup });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update payment setup.');
    }
  });

  // Invite / assign Clinic Head, Receptionist, or Doctor staff account (Clinic Head / Owner / Admin)
  app.post('/api/supabase/clinics/:id/staff', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.id);
    if (!clinicId) return res.status(400).json({ error: 'Invalid clinic ID.' });

    const body = (req.body || {}) as Record<string, unknown>;
    const role = safeStr(body.role, 32);
    const name = safeStr(body.name, 120);
    const email = normalizeInviteEmail(body.email);
    const doctorId = body.doctorId ? safeId(body.doctorId) : null;
    const phone = optStr(body.phone, 40);

    if (!name || !VALID_STAFF_ROLES.has(role)) {
      return res.status(400).json({ error: 'Staff name and valid role are required.' });
    }
    if (!email) {
      return res.status(400).json({ error: 'A valid staff email is required to link a real account.' });
    }

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      if (!caller.isAdmin && !membership.isOwner && membership.staffRole !== 'Hospital Admin') {
        return res.status(403).json({ error: 'Only Clinic Head or Website Admin can assign clinic staff.' });
      }

      const { data: clinicRow } = await sb
        .from('clinics')
        .select('id, type, receptionist')
        .eq('id', clinicId)
        .maybeSingle();
      if (!clinicRow) return res.status(404).json({ error: 'Clinic not found.' });

      if (clinicRow.type === 'Small Clinic' && role === 'Hospital Admin') {
        return res.status(400).json({ error: 'Small Clinic cannot have a Clinic Head role.' });
      }

      const inviteId = safeId(body.id) || `inv_${clinicId}_${Date.now().toString(36)}`;
      const { data: matchedUsers } = await sb
        .from('users')
        .select('uid')
        .ilike('email', email)
        .limit(1);
      const matchedUid = matchedUsers?.[0]?.uid ? String(matchedUsers[0].uid) : null;

      await sb.from('staff_invites').upsert(
        {
          id: inviteId,
          clinic_id: clinicId,
          email,
          role,
          doctor_id: doctorId,
          name,
          phone,
          active: body.active !== false,
          claimed_uid: matchedUid,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'clinic_id,email,role' }
      );

      if (matchedUid) {
        await sb.from('clinic_staff').upsert({
          clinic_id: clinicId,
          uid: matchedUid,
          role,
          doctor_id: doctorId,
          name,
          email,
          phone,
          active: body.active !== false,
          updated_at: new Date().toISOString(),
        });
        if (role === 'Doctor' && doctorId) {
          await sb
            .from('doctors')
            .update({ user_uid: matchedUid, updated_at: new Date().toISOString() })
            .eq('id', doctorId);
        }
      }

      if (role === 'Receptionist' && body.active !== false) {
        await sb
          .from('clinics')
          .update({
            receptionist: true,
            receptionist_name: name,
            receptionist_phone: phone,
            updated_at: new Date().toISOString(),
          })
          .eq('id', clinicId);
      }

      return res.status(201).json({ ok: true, id: inviteId, claimedUid: matchedUid });
    } catch (err) {
      return handleDbError(res, err, 'Unable to assign staff member.');
    }
  });

  // Update or deactivate staff assignment (Clinic Head / Owner / Admin)
  app.patch('/api/supabase/clinics/:id/staff/:uid', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.id);
    const targetUid = safeId(req.params.uid);
    if (!clinicId || !targetUid) return res.status(400).json({ error: 'Invalid ID.' });

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      if (!caller.isAdmin && !membership.isOwner && membership.staffRole !== 'Hospital Admin') {
        return res.status(403).json({ error: 'Not authorized to manage clinic staff.' });
      }
      const body = (req.body || {}) as Record<string, unknown>;
      const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (typeof body.active === 'boolean') patch.active = body.active;
      if (typeof body.name === 'string' && body.name.trim()) patch.name = safeStr(body.name, 120);
      if (body.phone !== undefined) patch.phone = optStr(body.phone, 40);

      const { error } = await sb
        .from('clinic_staff')
        .update(patch)
        .eq('clinic_id', clinicId)
        .eq('uid', targetUid);
      if (error) return handleDbError(res, error, 'Unable to update staff record.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update staff record.');
    }
  });

  // Create doctor + doctor_availability (Clinic Head / Owner / Admin)
  app.post('/api/supabase/doctors', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const d = (req.body || {}) as Record<string, unknown>;
    const id = safeId(d.id);
    const clinicId = safeId(d.clinicId);
    const name = safeStr(d.name, 120);
    const specialty = safeStr(d.specialty, 80);
    if (!id || !clinicId || name.length < 2 || !specialty) {
      return res.status(400).json({ error: 'Invalid doctor details.' });
    }

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      const allowed = caller.isAdmin || membership.isOwner || membership.staffRole === 'Hospital Admin';
      if (!allowed) {
        return res.status(403).json({ error: 'Not authorized to add doctors to this clinic.' });
      }

      const { data: clinicRow } = await sb
        .from('clinics')
        .select('type')
        .eq('id', clinicId)
        .maybeSingle();
      if (!clinicRow) return res.status(404).json({ error: 'Clinic not found.' });

      if (clinicRow.type === 'Small Clinic') {
        const { data: existingDocs } = await sb
          .from('doctors')
          .select('id')
          .eq('clinic_id', clinicId)
          .eq('active', true);
        if ((existingDocs || []).some((doc) => doc.id !== id)) {
          return res
            .status(409)
            .json({ error: 'A Small Clinic supports only one active doctor.' });
        }
      }

      const gender = safeStr(d.gender, 16);
      const days = safeStr(d.days, 80) || 'Mon–Sat';
      const hours = safeStr(d.hours, 80) || '9:00 AM–1:00 PM';
      const today = d.today !== false;

      const { error } = await sb.from('doctors').insert({
        id,
        clinic_id: clinicId,
        name,
        specialty,
        qualification: optStr(d.qualification, 140),
        experience: optStr(d.experience, 40),
        reg: optStr(d.reg, 60),
        languages: optStr(d.languages, 120),
        fee: safeStr(d.fee, 30) || '₹500',
        days,
        hours,
        intro: safeStr(d.intro, 600),
        city: safeStr(d.city, 80) || 'Bengaluru',
        gender: VALID_GENDER.has(gender) ? gender : null,
        photo_removed: Boolean(d.photoRemoved),
        photo_consent: d.photoConsent !== false,
        today,
        active: d.active !== false,
      });
      if (error) return handleDbError(res, error, 'Unable to save doctor.');

      await sb.from('doctor_availability').upsert(
        mapDoctorAvailabilityRow({ id, clinicId, days, hours, today })
      );

      return res.status(201).json({ ok: true, id });
    } catch (err) {
      return handleDbError(res, err, 'Unable to save doctor.');
    }
  });

  // Update doctor (+ availability)
  app.patch('/api/supabase/doctors/:id', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const docId = safeId(req.params.id);
    if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });

    try {
      const { data: existingDoc } = await sb
        .from('doctors')
        .select('clinic_id, user_uid, days, hours, today')
        .eq('id', docId)
        .maybeSingle();
      if (!existingDoc) return res.status(404).json({ error: 'Doctor not found.' });

      const membership = await getClinicMembershipRole(sb, existingDoc.clinic_id, caller);
      const ownerAllowed =
        caller.isAdmin || membership.isOwner || membership.staffRole === 'Hospital Admin';
      const selfDoctor = existingDoc.user_uid === caller.uid || membership.doctorId === docId;
      if (!ownerAllowed && !selfDoctor) {
        return res.status(403).json({ error: 'Not authorized to update this doctor.' });
      }

      const d = (req.body || {}) as Record<string, unknown>;
      const gender = safeStr(d.gender, 16);
      const nextDays = safeStr(d.days, 80) || existingDoc.days;
      const nextHours = safeStr(d.hours, 80) || existingDoc.hours;
      const nextToday = typeof d.today === 'boolean' ? d.today : existingDoc.today;

      const patch = ownerAllowed
        ? {
            name: safeStr(d.name, 120) || undefined,
            specialty: safeStr(d.specialty, 80) || undefined,
            qualification: optStr(d.qualification, 140),
            experience: optStr(d.experience, 40),
            reg: optStr(d.reg, 60),
            languages: optStr(d.languages, 120),
            fee: safeStr(d.fee, 30) || undefined,
            days: nextDays,
            hours: nextHours,
            intro: safeStr(d.intro, 600),
            city: safeStr(d.city, 80) || undefined,
            gender: VALID_GENDER.has(gender) ? gender : null,
            photo_removed: typeof d.photoRemoved === 'boolean' ? d.photoRemoved : undefined,
            photo_consent: typeof d.photoConsent === 'boolean' ? d.photoConsent : undefined,
            today: nextToday,
            active: typeof d.active === 'boolean' ? d.active : undefined,
            updated_at: new Date().toISOString(),
          }
        : {
            name: safeStr(d.name, 120) || undefined,
            fee: safeStr(d.fee, 30) || undefined,
            days: nextDays,
            hours: nextHours,
            intro: safeStr(d.intro, 600),
            languages: optStr(d.languages, 120),
            photo_removed: typeof d.photoRemoved === 'boolean' ? d.photoRemoved : undefined,
            photo_consent: typeof d.photoConsent === 'boolean' ? d.photoConsent : undefined,
            today: nextToday,
            updated_at: new Date().toISOString(),
          };

      const { error } = await sb.from('doctors').update(patch).eq('id', docId);
      if (error) return handleDbError(res, error, 'Unable to update doctor.');

      await sb.from('doctor_availability').upsert(
        mapDoctorAvailabilityRow({
          id: docId,
          clinicId: existingDoc.clinic_id,
          days: nextDays,
          hours: nextHours,
          today: nextToday,
        })
      );

      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update doctor.');
    }
  });

  // Archive / restore doctor
  app.patch('/api/supabase/doctors/:id/status', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const docId = safeId(req.params.id);
    if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });
    const body = (req.body || {}) as { active?: unknown };
    if (typeof body.active !== 'boolean') {
      return res.status(400).json({ error: 'Boolean active flag is required.' });
    }

    try {
      const { data: existingDoc } = await sb
        .from('doctors')
        .select('clinic_id')
        .eq('id', docId)
        .maybeSingle();
      if (!existingDoc) return res.status(404).json({ error: 'Doctor not found.' });

      const membership = await getClinicMembershipRole(sb, existingDoc.clinic_id, caller);
      if (!caller.isAdmin && !membership.isOwner && membership.staffRole !== 'Hospital Admin') {
        return res.status(403).json({ error: 'Not authorized to change doctor active status.' });
      }

      const { error } = await sb
        .from('doctors')
        .update({ active: body.active, updated_at: new Date().toISOString() })
        .eq('id', docId);
      if (error) return handleDbError(res, error, 'Unable to update doctor status.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update doctor status.');
    }
  });

  // Dedicated Doctor Availability endpoint (syncs doctors + doctor_availability)
  app.put('/api/supabase/doctors/:id/availability', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const docId = safeId(req.params.id);
    if (!docId) return res.status(400).json({ error: 'Invalid doctor ID.' });

    try {
      const { data: existingDoc } = await sb
        .from('doctors')
        .select('clinic_id, user_uid, days, hours, today')
        .eq('id', docId)
        .maybeSingle();
      if (!existingDoc) return res.status(404).json({ error: 'Doctor not found.' });

      const membership = await getClinicMembershipRole(sb, existingDoc.clinic_id, caller);
      const allowed =
        caller.isAdmin ||
        membership.isOwner ||
        membership.staffRole === 'Hospital Admin' ||
        membership.staffRole === 'Receptionist' ||
        membership.doctorId === docId ||
        existingDoc.user_uid === caller.uid;
      if (!allowed) {
        return res.status(403).json({ error: 'Not authorized to update doctor availability.' });
      }

      const body = (req.body || {}) as Record<string, unknown>;
      const availRow = mapDoctorAvailabilityRow({
        id: docId,
        clinicId: existingDoc.clinic_id,
        days: body.days ?? body.workingDays ?? existingDoc.days,
        hours: body.hours ?? body.workingHours ?? existingDoc.hours,
        today: body.today ?? body.availableToday ?? existingDoc.today,
        blockedDates: body.blockedDates,
        slotDurationMins: body.slotDurationMins,
      });

      const [{ error: docErr }, { error: avErr }] = await Promise.all([
        sb
          .from('doctors')
          .update({
            days: availRow.working_days,
            hours: availRow.working_hours,
            today: availRow.available_today,
            updated_at: new Date().toISOString(),
          })
          .eq('id', docId),
        sb.from('doctor_availability').upsert(availRow),
      ]);

      if (docErr || avErr) {
        return handleDbError(res, docErr || avErr, 'Unable to update doctor availability.');
      }
      return res.json({ ok: true, availability: availRow });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update doctor availability.');
    }
  });

  // Create appointment + payment + notification (server enforces workflow route, slot uniqueness, & token)
  app.post('/api/supabase/appointments', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const body = (req.body || {}) as {
      appointment?: Record<string, unknown>;
      payment?: Record<string, unknown> | null;
      notification?: Record<string, unknown> | null;
    };
    const a = body.appointment || {};
    const id = safeId(a.id);
    const clinicId = safeId(a.clinicId);
    const doctorId = safeId(a.doctorId);
    const date = safeStr(a.date, 10);
    const time = safeStr(a.time, 5);
    const bookingSource = safeStr(a.bookingSource, 20) || (a.walkIn ? 'walk_in' : 'online');
    const paymentStatus = safeStr(a.paymentStatus, 24) || 'Unpaid';
    const paymentMethod = safeStr(a.paymentMethod, 16) || 'clinic';

    if (
      !id ||
      !clinicId ||
      !doctorId ||
      !DATE_RE.test(date) ||
      !TIME_RE.test(time) ||
      !VALID_SOURCES.has(bookingSource) ||
      !VALID_PAY_STATUS.has(paymentStatus) ||
      !VALID_PAY_METHOD.has(paymentMethod)
    ) {
      return res.status(400).json({ error: 'Invalid appointment details.' });
    }

    try {
      const [{ data: clinicRow }, { data: docRow }] = await Promise.all([
        sb
          .from('clinics')
          .select('id, type, receptionist, status, active')
          .eq('id', clinicId)
          .maybeSingle(),
        sb
          .from('doctors')
          .select('id, clinic_id, active')
          .eq('id', doctorId)
          .maybeSingle(),
      ]);

      if (!clinicRow || clinicRow.active === false) {
        return res.status(400).json({ error: 'Selected clinic is unavailable.' });
      }
      if (clinicRow.status === 'Temporarily Closed') {
        return res.status(400).json({ error: 'Selected clinic is temporarily closed.' });
      }
      if (!docRow || docRow.clinic_id !== clinicId || docRow.active === false) {
        return res.status(400).json({ error: 'Doctor is unavailable at the selected clinic.' });
      }

      const isWalkIn = bookingSource === 'walk_in';
      if (isWalkIn && !caller.isAdmin && !(await isClinicMember(sb, clinicId, caller.uid))) {
        return res.status(403).json({ error: 'Only clinic staff can register walk-in appointments.' });
      }

      // Check existing bookings for same doctor + date for conflict & token calculation
      const { data: sameDayRows, error: slotQueryErr } = await sb
        .from('appointments')
        .select('doctor_id, date, time, status, token')
        .eq('doctor_id', doctorId)
        .eq('date', date);
      if (slotQueryErr) return handleDbError(res, slotQueryErr, 'Unable to verify slot availability.');

      if (hasActiveSlotConflict(sameDayRows || [], doctorId, date, time)) {
        return res.status(409).json({
          error: 'That time slot already has an active booking. Please choose another slot.',
        });
      }

      const assignedToken = isWalkIn
        ? computeNextServerToken(sameDayRows || [], doctorId, date)
        : 0;
      const apptRow = mapAppointmentPayloadToDbRow(
        a,
        { type: clinicRow.type, receptionist: clinicRow.receptionist },
        caller.uid,
        caller.name,
        assignedToken
      );

      const { error: apptErr } = await sb.from('appointments').insert(apptRow);
      if (apptErr) {
        if ((apptErr as { code?: string }).code === '23505') {
          return res.status(409).json({
            error: 'That time slot was just booked by another patient. Please select another time.',
          });
        }
        return handleDbError(res, apptErr, 'Unable to create appointment.');
      }

      if (body.payment && Number(body.payment.amountInr) > 0) {
        const p = body.payment;
        const payId = safeId(p.id);
        const mode = safeStr(p.mode, 10) || 'demo';
        const method = safeStr(p.method, 16) || paymentMethod;
        if (payId && VALID_PAY_MODE.has(mode) && VALID_PAY_METHOD.has(method)) {
          await sb.from('payments').insert({
            id: payId,
            appointment_id: id,
            clinic_id: clinicId,
            doctor_id: doctorId,
            patient_uid: caller.uid,
            patient_name: safeStr(a.patientName, 120) || caller.name || 'Patient',
            amount_inr: Math.max(1, Math.min(500000, Math.round(Number(p.amountInr)))),
            method,
            provider: method === 'razorpay' ? 'Razorpay' : 'Clinic Desk',
            mode,
            status: VALID_PAY_STATUS.has(safeStr(p.status, 24))
              ? safeStr(p.status, 24)
              : 'Unpaid',
            refund_status: 'None',
            order_id: optStr(p.orderId, 128),
            provider_payment_id: optStr(p.providerPaymentId, 128),
            idempotency_key: optStr(p.idempotencyKey, 128),
            collected_at: optStr(p.collectedAt, 64),
            collected_by: optStr(p.collectedBy, 120),
            collection_method_note: optStr(p.collectionMethodNote, 200),
            settlement_status: VALID_SETTLEMENT_STATUS.has(safeStr(p.settlementStatus, 32))
              ? safeStr(p.settlementStatus, 32)
              : method === 'clinic'
                ? 'Settled'
                : 'Pending Onboarding',
            route_transfer_id: optStr(p.routeTransferId, 128),
          });
        }
      }

      if (body.notification) {
        const n = body.notification;
        const notifId = safeId(n.id);
        const category = safeStr(n.category, 24);
        if (notifId && VALID_NOTIF_CAT.has(category)) {
          await sb.from('notifications').insert({
            id: notifId,
            sender_uid: caller.uid,
            recipient_uid: caller.uid,
            clinic_id: clinicId,
            doctor_id: doctorId,
            appointment_id: id,
            category,
            title: safeStr(n.title, 140) || 'Appointment update',
            message: safeStr(n.message, 500) || 'Appointment created.',
            target_roles: Array.isArray(n.targetRoles)
              ? n.targetRoles
              : ['Patient', 'Doctor', 'Receptionist', 'Hospital Admin', 'Admin'],
            read: false,
          });
        }
      }

      return res.status(201).json({
        ok: true,
        id,
        token: assignedToken,
        route: apptRow.route,
        status: apptRow.status,
      });
    } catch (err) {
      return handleDbError(res, err, 'Unable to create appointment.');
    }
  });

  // Update appointment status (role-based clinic workflow, server token assignment, auto-refund trigger)
  app.patch('/api/supabase/appointments/:id/status', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const apptId = safeId(req.params.id);
    if (!apptId) return res.status(400).json({ error: 'Invalid appointment ID.' });

    const body = (req.body || {}) as Record<string, unknown>;
    const nextStatus = safeStr(body.status, 20) as WorkflowApptStatus;
    if (!VALID_APPT_STATUS.has(nextStatus)) {
      return res.status(400).json({ error: 'Invalid appointment status.' });
    }

    try {
      const { data: existing } = await sb
        .from('appointments')
        .select('*')
        .eq('id', apptId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Appointment not found.' });

      const { data: clinicRow } = await sb
        .from('clinics')
        .select('type, receptionist')
        .eq('id', existing.clinic_id)
        .maybeSingle();
      if (!clinicRow) return res.status(404).json({ error: 'Clinic not found.' });

      const membership = await getClinicMembershipRole(sb, existing.clinic_id, caller);
      const isOwnerPatient = existing.patient_uid === caller.uid;

      const effectiveRole: WorkflowRole = caller.isAdmin
        ? 'Admin'
        : membership.staffRole || (isOwnerPatient ? 'Patient' : 'Patient');

      const authResult = authorizeAppointmentTransition({
        clinic: {
          type: clinicRow.type as WorkflowClinicType,
          receptionist: Boolean(clinicRow.receptionist),
        },
        currentStatus: existing.status as WorkflowApptStatus,
        nextStatus,
        callerRole: effectiveRole,
        isOwnerPatient,
        isClinicOwner: membership.isOwner,
      });

      if (!authResult.allowed) {
        const statusCode =
          !caller.isAdmin && !ALLOWED_TRANSITIONS[existing.status as WorkflowApptStatus]?.has(nextStatus)
            ? 409
            : 403;
        return res.status(statusCode).json({ error: authResult.reason || 'Not authorized.' });
      }

      const nowIso = new Date().toISOString();
      let assignedToken = Number(existing.token || 0);
      if (nextStatus === 'Accepted' && assignedToken <= 0) {
        const { data: dayRows } = await sb
          .from('appointments')
          .select('doctor_id, date, token')
          .eq('doctor_id', existing.doctor_id)
          .eq('date', existing.date);
        assignedToken = computeNextServerToken(
          dayRows || [],
          existing.doctor_id,
          existing.date
        );
      }

      let nextPayStatus = safeStr(body.paymentStatus, 24) || existing.payment_status;
      if (!VALID_PAY_STATUS.has(nextPayStatus)) nextPayStatus = existing.payment_status;

      // Trigger automatic Refund Pending on Paid Razorpay cancellation
      if (nextStatus === 'Cancelled') {
        const { data: linkedPay } = await sb
          .from('payments')
          .select('*')
          .eq('appointment_id', apptId)
          .maybeSingle();

        if (linkedPay) {
          const decision = resolveCancellationRefundDecision({
            paymentStatus: linkedPay.status,
            paymentMethod: linkedPay.method,
            refundStatus: linkedPay.refund_status,
          });
          if (decision.shouldInitiateRefund) {
            nextPayStatus = 'Refund Pending';
            await sb
              .from('payments')
              .update({
                status: 'Refund Pending',
                refund_status: 'Refund Pending',
                refund_amount_inr: linkedPay.amount_inr,
                refund_requested_at: nowIso,
                updated_at: nowIso,
              })
              .eq('id', linkedPay.id);
          }
        }
      }

      const existingEvents = Array.isArray(existing.events) ? existing.events : [];
      const eventEntry = {
        status: nextStatus,
        at: nowIso,
        by: safeStr(body.actor, 40) || effectiveRole,
        note: optStr(body.cancellationReason, 300) || undefined,
      };

      const patch: Record<string, unknown> = {
        status: nextStatus,
        token: assignedToken,
        accepted_date: nextStatus === 'Accepted' ? existing.accepted_date || nowIso : existing.accepted_date,
        cancellation_reason:
          nextStatus === 'Cancelled'
            ? optStr(body.cancellationReason, 300) || existing.cancellation_reason
            : existing.cancellation_reason,
        admin_note: caller.isAdmin ? optStr(body.adminNote, 400) || existing.admin_note : existing.admin_note,
        payment_status: nextPayStatus,
        slot_expired_processed:
          typeof body.slotExpiredProcessed === 'boolean'
            ? body.slotExpiredProcessed
            : existing.slot_expired_processed,
        events: [...existingEvents, eventEntry].slice(-30),
        updated_at: nowIso,
      };

      const { error } = await sb.from('appointments').update(patch).eq('id', apptId);
      if (error) return handleDbError(res, error, 'Unable to update appointment status.');
      return res.json({ ok: true, status: nextStatus, token: assignedToken, paymentStatus: nextPayStatus });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update appointment status.');
    }
  });

  // Record walk-in / clinic desk payment
  app.post('/api/supabase/payments', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const p = (req.body || {}) as Record<string, unknown>;
    const id = safeId(p.id);
    const appointmentId = safeId(p.appointmentId);
    const clinicId = safeId(p.clinicId);
    const amountInr = Math.round(Number(p.amountInr));
    const method = safeStr(p.method, 16) || 'clinic';
    const mode = safeStr(p.mode, 10) || 'demo';

    if (
      !id ||
      !appointmentId ||
      !clinicId ||
      !Number.isFinite(amountInr) ||
      amountInr <= 0 ||
      amountInr > 500000 ||
      !VALID_PAY_METHOD.has(method) ||
      !VALID_PAY_MODE.has(mode)
    ) {
      return res.status(400).json({ error: 'Invalid payment payload.' });
    }

    try {
      const allowed = caller.isAdmin || (await isClinicMember(sb, clinicId, caller.uid));
      if (!allowed) {
        return res.status(403).json({ error: 'Only clinic staff or admin can record clinic payments.' });
      }

      const { data: apptRow } = await sb
        .from('appointments')
        .select('patient_uid, doctor_id, patient_name')
        .eq('id', appointmentId)
        .maybeSingle();
      if (!apptRow) return res.status(404).json({ error: 'Appointment not found.' });

      const nowIso = new Date().toISOString();
      const { error } = await sb.from('payments').upsert({
        id,
        appointment_id: appointmentId,
        clinic_id: clinicId,
        doctor_id: optStr(p.doctorId, 128) || apptRow.doctor_id,
        patient_uid: apptRow.patient_uid,
        patient_name: safeStr(p.patientName, 120) || apptRow.patient_name || 'Patient',
        amount_inr: amountInr,
        method,
        provider: method === 'razorpay' ? 'Razorpay' : 'Clinic Desk',
        mode,
        status: 'Paid',
        refund_status: 'None',
        order_id: optStr(p.orderId, 128),
        provider_payment_id: optStr(p.providerPaymentId, 128),
        collected_at: optStr(p.collectedAt, 64) || nowIso,
        collected_by: safeStr(p.collectedBy, 120) || caller.name,
        collection_method_note: optStr(p.collectionMethodNote, 200),
        settlement_status: method === 'clinic' ? 'Settled' : 'Pending Onboarding',
        updated_at: nowIso,
      });
      if (error) return handleDbError(res, error, 'Unable to save payment record.');

      await sb
        .from('appointments')
        .update({
          payment_id: id,
          payment_status: 'Paid',
          payment_method: method,
          fee_inr: amountInr,
          updated_at: nowIso,
        })
        .eq('id', appointmentId);

      return res.status(201).json({ ok: true, id });
    } catch (err) {
      return handleDbError(res, err, 'Unable to record payment.');
    }
  });

  // Update refund state (confirm Refunded, mark Failed, or retry Refund Pending)
  app.patch('/api/supabase/payments/:id/refund', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const payId = safeId(req.params.id);
    if (!payId) return res.status(400).json({ error: 'Invalid payment ID.' });

    const body = (req.body || {}) as Record<string, unknown>;
    const refundStatus = safeStr(body.refundStatus, 24);
    if (!['Refund Pending', 'Refunded', 'Failed'].includes(refundStatus)) {
      return res.status(400).json({ error: 'Invalid refund status.' });
    }

    try {
      const { data: existing } = await sb
        .from('payments')
        .select('*')
        .eq('id', payId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Payment record not found.' });

      const allowed = caller.isAdmin || (await isClinicMember(sb, existing.clinic_id, caller.uid));
      if (!allowed) {
        return res.status(403).json({ error: 'Not authorized to manage refunds for this clinic.' });
      }

      const nowIso = new Date().toISOString();
      const nextPayStatus = refundStatus === 'Refunded' ? 'Refunded' : 'Refund Pending';
      const { error } = await sb
        .from('payments')
        .update({
          status: nextPayStatus,
          refund_status: refundStatus,
          refund_id:
            refundStatus === 'Refunded'
              ? optStr(body.refundId, 128) || existing.refund_id || `rfnd_demo_${Date.now().toString(36)}`
              : existing.refund_id,
          refund_confirmed_at: refundStatus === 'Refunded' ? nowIso : existing.refund_confirmed_at,
          refund_requested_at: refundStatus === 'Refund Pending' ? nowIso : existing.refund_requested_at,
          refund_failure_reason:
            refundStatus === 'Failed'
              ? optStr(body.refundFailureReason, 300) || 'Provider refund failed.'
              : null,
          updated_at: nowIso,
        })
        .eq('id', payId);
      if (error) return handleDbError(res, error, 'Unable to update refund record.');

      await sb
        .from('appointments')
        .update({ payment_status: nextPayStatus, updated_at: nowIso })
        .eq('id', existing.appointment_id);

      return res.json({ ok: true, status: nextPayStatus, refundStatus });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update refund record.');
    }
  });

  // Upsert editable subscription plan (Admin only)
  app.put('/api/supabase/subscription-plans/:id', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.isAdmin) {
      return res.status(403).json({ error: 'Admin privileges required.' });
    }

    const planId = safeId(req.params.id);
    if (!planId) return res.status(400).json({ error: 'Invalid plan ID.' });
    const p = (req.body || {}) as Record<string, unknown>;
    const code = safeStr(p.code, 40);
    const billingCycle = safeStr(p.billingCycle, 20);
    const clinicType = safeStr(p.eligibleClinicType, 40);
    if (
      !['small_clinic', 'small_with_receptionist', 'large_hospital'].includes(code) ||
      !VALID_BILLING_CYCLE.has(billingCycle) ||
      !VALID_CLINIC_TYPES.has(clinicType)
    ) {
      return res.status(400).json({ error: 'Invalid subscription plan fields.' });
    }

    try {
      const { error } = await sb.from('subscription_plans').upsert({
        id: planId,
        code,
        name: safeStr(p.name, 120) || 'Clinic Plan',
        price_inr: Math.max(0, Math.min(500000, Math.round(Number(p.priceInr) || 0))),
        billing_cycle: billingCycle,
        eligible_clinic_type: clinicType,
        requires_receptionist:
          typeof p.requiresReceptionist === 'boolean' ? p.requiresReceptionist : null,
        description: safeStr(p.description, 400),
        features: Array.isArray(p.features)
          ? p.features.map((f) => safeStr(f, 120)).filter(Boolean).slice(0, 12)
          : [],
        active: p.active !== false,
        updated_at: new Date().toISOString(),
      });
      if (error) return handleDbError(res, error, 'Unable to save subscription plan.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to save subscription plan.');
    }
  });

  // Create or update clinic subscription (Clinic Head / Owner / Admin)
  app.put('/api/supabase/subscriptions/:clinicId', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const clinicId = safeId(req.params.clinicId);
    if (!clinicId) return res.status(400).json({ error: 'Invalid clinic ID.' });

    try {
      const membership = await getClinicMembershipRole(sb, clinicId, caller);
      const allowed =
        caller.isAdmin ||
        membership.isOwner ||
        membership.staffRole === 'Hospital Admin' ||
        membership.staffRole === 'Doctor';
      if (!allowed) {
        return res.status(403).json({ error: 'Not authorized to manage clinic subscription.' });
      }

      const s = (req.body || {}) as Record<string, unknown>;
      const subId = safeId(s.id) || `sub_${clinicId}`;
      const billingCycle = safeStr(s.billingCycle, 20) || 'monthly';
      const subStatus = safeStr(s.status, 20) || 'Active';
      const mode = safeStr(s.mode, 10) || 'demo';

      if (
        !VALID_BILLING_CYCLE.has(billingCycle) ||
        !VALID_SUB_STATUS.has(subStatus) ||
        !VALID_PAY_MODE.has(mode)
      ) {
        return res.status(400).json({ error: 'Invalid subscription parameters.' });
      }

      const { error } = await sb.from('subscriptions').upsert({
        id: subId,
        clinic_id: clinicId,
        plan_id: safeStr(s.planId, 80) || 'plan_small',
        plan_name: safeStr(s.planName, 120) || 'Clinic Plan',
        amount_inr: Math.max(0, Math.min(500000, Math.round(Number(s.amountInr) || 0))),
        billing_cycle: billingCycle,
        status: subStatus,
        auto_renew: Boolean(s.autoRenew),
        consent_accepted: Boolean(s.consentAccepted),
        admin_approved: caller.isAdmin ? Boolean(s.adminApproved) : mode !== 'live',
        mode,
        started_at: optStr(s.startedAt, 64) || new Date().toISOString(),
        current_period_end: optStr(s.currentPeriodEnd, 64),
        next_renewal_date: optStr(s.nextRenewalDate, 64),
        cancelled_at: optStr(s.cancelledAt, 64),
        last_failure_reason: optStr(s.lastFailureReason, 300),
        payment_history: Array.isArray(s.paymentHistory) ? s.paymentHistory.slice(0, 50) : [],
        updated_at: new Date().toISOString(),
      });
      if (error) return handleDbError(res, error, 'Unable to update clinic subscription.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update clinic subscription.');
    }
  });

  // Mark notification read (recipient, clinic member, or admin)
  app.patch('/api/supabase/notifications/:id/read', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.emailVerified) {
      return res.status(401).json({ error: 'Verified sign-in is required.' });
    }

    const notifId = safeId(req.params.id);
    if (!notifId) return res.status(400).json({ error: 'Invalid notification ID.' });

    try {
      const { data: existing } = await sb
        .from('notifications')
        .select('recipient_uid, clinic_id')
        .eq('id', notifId)
        .maybeSingle();
      if (!existing) return res.status(404).json({ error: 'Notification not found.' });

      const allowed =
        caller.isAdmin ||
        existing.recipient_uid === caller.uid ||
        (existing.clinic_id && (await isClinicMember(sb, existing.clinic_id, caller.uid)));
      if (!allowed) return res.status(403).json({ error: 'Not authorized.' });

      const { error } = await sb
        .from('notifications')
        .update({ read: true, updated_at: new Date().toISOString() })
        .eq('id', notifId);
      if (error) return handleDbError(res, error, 'Unable to mark notification read.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to mark notification read.');
    }
  });

  // Update public site settings (admin only)
  app.put('/api/supabase/settings', async (req, res) => {
    const sb = getSupabaseClient();
    if (!sb) return res.status(503).json({ fallbackRequired: true });

    const caller = await verifyCaller(req, sb);
    if (!caller || !caller.isAdmin) {
      return res.status(403).json({ error: 'Admin privileges required.' });
    }

    const s = (req.body || {}) as Record<string, unknown>;
    const palette = safeStr(s.palette, 20);
    if (!VALID_PALETTES.has(palette)) return res.status(400).json({ error: 'Invalid palette.' });

    try {
      const contactInfoRaw =
        s.contactInfo && typeof s.contactInfo === 'object'
          ? (s.contactInfo as Record<string, unknown>)
          : {};
      const { error } = await sb.from('public_settings').upsert({
        id: 'site',
        name: safeStr(s.name, 100) || 'Smart Clinic',
        hero_heading: safeStr(s.heroHeading, 160) || 'Find the Right Care, Instantly.',
        hero_description: safeStr(s.heroDescription, 400),
        palette,
        primary_color: HEX_RE.test(safeStr(s.primaryColor, 7)) ? safeStr(s.primaryColor, 7) : '#102B46',
        secondary_color: HEX_RE.test(safeStr(s.secondaryColor, 7))
          ? safeStr(s.secondaryColor, 7)
          : '#1C4B78',
        accent_color: HEX_RE.test(safeStr(s.accentColor, 7)) ? safeStr(s.accentColor, 7) : '#0D9B91',
        background_color: HEX_RE.test(safeStr(s.backgroundColor, 7))
          ? safeStr(s.backgroundColor, 7)
          : '#EDF5FA',
        contact: s.contact !== false,
        availability: s.availability !== false,
        featured_clinic_ids: Array.isArray(s.featuredClinicIds)
          ? s.featuredClinicIds.map((x) => safeStr(x, 128)).filter(Boolean).slice(0, 12)
          : [],
        featured_doctor_ids: Array.isArray(s.featuredDoctorIds)
          ? s.featuredDoctorIds.map((x) => safeStr(x, 128)).filter(Boolean).slice(0, 12)
          : [],
        contact_info: {
          address: safeStr(contactInfoRaw.address, 260),
          phone: safeStr(contactInfoRaw.phone, 40),
          email: safeStr(contactInfoRaw.email, 180),
          hours: safeStr(contactInfoRaw.hours, 120),
        },
        updated_at: new Date().toISOString(),
      });
      if (error) return handleDbError(res, error, 'Unable to update site settings.');
      return res.json({ ok: true });
    } catch (err) {
      return handleDbError(res, err, 'Unable to update site settings.');
    }
  });
}
