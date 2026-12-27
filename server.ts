import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { registerSupabaseRoutes } from './server/supabase.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const PRIMARY_MODEL_ID = 'gemini-3.5-flash-lite';
const FALLBACK_MODEL_ID = 'gemini-helium';
const AI_TIMEOUT_MS = 6500;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('AI response timed out') as Error & { isTimeout?: boolean };
      err.isTimeout = true;
      reject(err);
    }, ms);
    promise
      .then((val) => {
        clearTimeout(timer);
        resolve(val);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

interface SlotEntry {
  time24: string;
  time12: string;
  period: 'morning' | 'afternoon' | 'evening';
}

interface DateSlotsEntry {
  date: string;
  dayLabel: string;
  slots: SlotEntry[];
}

interface DoctorCatalogItem {
  id: string;
  name: string;
  specialty: string;
  gender?: 'Male' | 'Female' | 'Other';
  qualification?: string;
  clinicId: string;
  clinicName: string;
  clinicStatus: string;
  clinicType?: string;
  hasReceptionist?: boolean;
  area: string;
  city: string;
  address: string;
  experience: string;
  fee: string;
  feeNum: number;
  languages: string;
  days: string;
  hours: string;
  availableToday: boolean;
  nextSlots: string[];
  slotsByDate?: DateSlotsEntry[];
  distanceKm?: number | null;
}

interface SearchContextFilters {
  specialty?: string;
  locality?: string;
  maxBudget?: number;
  preferredDate?: string;
  preferredDateLabel?: string;
  preferredTimeOfDay?: 'morning' | 'afternoon' | 'evening' | '';
  preferredGender?: 'Female' | 'Male' | '';
  sortBy?: 'relevance' | 'lowest_fee' | 'earliest_slot' | 'nearest';
  focusedDoctorId?: string;
  shownDoctorIds?: string[];
}

interface DoctorFinderBody {
  query?: string;
  language?: 'en' | 'hi' | 'kn';
  todayIso?: string;
  todayWeekday?: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  userLocationLabel?: string | null;
  activeFilters?: SearchContextFilters;
  doctors?: DoctorCatalogItem[];
}

interface TranscribeBody {
  audioBase64?: string;
  mimeType?: string;
  language?: 'en' | 'hi' | 'kn';
}

const DOCTOR_FINDER_SCHEMA = {
  type: 'object',
  properties: {
    reply: {
      type: 'string',
      description:
        'Short, warm, friendly, ChatGPT-like reply matching the patient language/style (mirror Hinglish naturally when user writes Hinglish, English for English, Hindi Devanagari for Hindi, Kannada for Kannada). Ask at most one question at a time. Never repeat the same response. Never diagnose or prescribe medicines.',
    },
    intent: {
      type: 'string',
      enum: [
        'greeting',
        'faq',
        'doctor_search',
        'clarify_location',
        'doctor_detail_question',
        'no_match',
        'emergency',
        'casual',
      ],
    },
    suggestedSpecialty: {
      type: 'string',
      description: 'Medical specialty carried forward or detected, or empty string.',
    },
    detectedLocality: {
      type: 'string',
      description: 'Locality/city carried forward or updated, or empty string.',
    },
    maxFeeBudget: {
      type: 'number',
      description: 'Max INR consultation fee carried forward or updated, or 0 for no cap.',
    },
    preferredDate: {
      type: 'string',
      description: 'ISO date YYYY-MM-DD carried forward or updated, or empty string.',
    },
    preferredDateLabel: {
      type: 'string',
      description: 'Short human label like Today, Tomorrow, Saturday, or empty string.',
    },
    preferredTimeOfDay: {
      type: 'string',
      enum: ['', 'morning', 'afternoon', 'evening'],
    },
    preferredGender: {
      type: 'string',
      enum: ['', 'Female', 'Male'],
    },
    sortBy: {
      type: 'string',
      enum: ['relevance', 'lowest_fee', 'earliest_slot', 'nearest'],
    },
    focusedDoctorId: {
      type: 'string',
      description: 'ID of the specific doctor currently in focus (for fee/address follow-up questions), or empty string.',
    },
    askForLocation: {
      type: 'boolean',
    },
    isEmergency: {
      type: 'boolean',
    },
    showMoreRequested: {
      type: 'boolean',
      description: 'True if user asked for more/other options ("doosre options dikhao", "show more").',
    },
    unmetCriteria: {
      type: 'string',
      description: 'Brief note of which filter could not be matched when matchedDoctorIds is empty, or empty string.',
    },
    matchedDoctorIds: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Ordered list of exact doctor IDs (max 4) matching ALL active filters (specialty, locality, budget, gender, date/time slots). Empty array for pure greetings/FAQs/emergencies/no-match.',
    },
    alternativeDoctorIds: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Optional up to 3 alternative doctor IDs (e.g. nearby locality or another date) ONLY when matchedDoctorIds is empty during a search. Never raise budget silently without noting it.',
    },
  },
  required: [
    'reply',
    'intent',
    'suggestedSpecialty',
    'detectedLocality',
    'maxFeeBudget',
    'preferredDate',
    'preferredDateLabel',
    'preferredTimeOfDay',
    'preferredGender',
    'sortBy',
    'focusedDoctorId',
    'askForLocation',
    'isEmergency',
    'showMoreRequested',
    'unmetCriteria',
    'matchedDoctorIds',
    'alternativeDoctorIds',
  ],
};

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractInteractionText(interaction: unknown): string {
  const obj = interaction as {
    output_text?: string;
    outputs?: Array<{ type?: string; text?: string }>;
  };
  if (typeof obj?.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text;
  }
  if (Array.isArray(obj?.outputs)) {
    const textPart = obj.outputs.find((item) => item?.type === 'text' && typeof item?.text === 'string');
    if (textPart?.text) return textPart.text;
  }
  return '';
}

async function startServer() {
  const app = express();
  const processedWebhookEvents = new Set<string>();
  const createdOrderCache = new Map<string, { orderId: string; amountPaise: number; currency: string }>();

  app.use(
    express.json({
      limit: '6mb',
      verify: (req, _res, buf) => {
        if ((req.url || '').startsWith('/api/payments/webhook')) {
          (req as express.Request & { rawBody?: string }).rawBody = buf.toString('utf8');
        }
      },
    })
  );

  // --- Supabase PostgreSQL Proxy Endpoints (server-side secrets only) ---
  registerSupabaseRoutes(app);

  // --- Razorpay Backend Proxy Endpoints (server-side secrets only) ---
  function getRazorpayCredentials(): { keyId: string; keySecret: string; webhookSecret: string } | null {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim() || '';
    if (!keyId || !keySecret) return null;
    return { keyId, keySecret, webhookSecret };
  }

  function safeHexEqual(a: string, b: string): boolean {
    if (!a || !b || a.length !== b.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
    } catch {
      return false;
    }
  }

  app.get('/api/payments/config', (_req, res) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.json({
        mode: 'demo',
        configured: false,
        keyId: null,
        webhookConfigured: false,
        message:
          'Razorpay server credentials are not configured (RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET). Using clearly labeled Demo Payment Mode — no real money is transferred.',
      });
    }
    return res.json({
      mode: 'live',
      configured: true,
      keyId: creds.keyId,
      webhookConfigured: Boolean(creds.webhookSecret),
      message: 'Live Razorpay server credentials detected.',
    });
  });

  app.post('/api/payments/create-order', async (req, res) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.status(503).json({
        demoRequired: true,
        reason:
          'Live Razorpay backend keys are not configured. Use Demo Payment Mode for testing.',
      });
    }

    const body = (req.body || {}) as {
      amountInr?: number;
      purpose?: string;
      referenceId?: string;
      idempotencyKey?: string;
      clinicId?: string;
      clinicLinkedAccountId?: string;
    };

    const amountInr = Number(body.amountInr);
    const purpose =
      body.purpose === 'appointment' || body.purpose === 'walk_in' || body.purpose === 'subscription'
        ? body.purpose
        : null;
    const referenceId = typeof body.referenceId === 'string' ? body.referenceId.trim().slice(0, 64) : '';
    const idempotencyKey =
      typeof body.idempotencyKey === 'string' ? body.idempotencyKey.trim().slice(0, 96) : '';

    if (!purpose || !Number.isFinite(amountInr) || amountInr <= 0 || amountInr > 500000 || !referenceId) {
      return res.status(400).json({ error: 'Invalid payment order request parameters.' });
    }

    if (idempotencyKey && createdOrderCache.has(idempotencyKey)) {
      const cached = createdOrderCache.get(idempotencyKey)!;
      return res.json({ ...cached, keyId: creds.keyId, deduplicated: true });
    }

    const amountPaise = Math.round(amountInr * 100);
    const authHeader = `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;

    const orderPayload: Record<string, unknown> = {
      amount: amountPaise,
      currency: 'INR',
      receipt: referenceId.slice(0, 40),
      notes: {
        purpose,
        referenceId,
        clinicId: typeof body.clinicId === 'string' ? body.clinicId.slice(0, 64) : '',
      },
    };

    // Route consultation settlements to the onboarded clinic linked account when present
    if (
      (purpose === 'appointment' || purpose === 'walk_in') &&
      typeof body.clinicLinkedAccountId === 'string' &&
      body.clinicLinkedAccountId.trim().startsWith('acc_')
    ) {
      orderPayload.transfers = [
        {
          account: body.clinicLinkedAccountId.trim(),
          amount: amountPaise,
          currency: 'INR',
          notes: { purpose, referenceId },
          on_hold: purpose === 'appointment' ? 1 : 0,
        },
      ];
    }

    try {
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(orderPayload),
      });
      const data = (await response.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
      if (!response.ok || !data?.id) {
        return res.status(502).json({
          error: data?.error?.description || 'Razorpay declined order creation.',
        });
      }
      const result = {
        orderId: data.id,
        amountPaise: data.amount || amountPaise,
        currency: data.currency || 'INR',
      };
      if (idempotencyKey) {
        createdOrderCache.set(idempotencyKey, result);
      }
      return res.json({ ...result, keyId: creds.keyId });
    } catch (error) {
      console.error('Razorpay order creation error:', error);
      return res.status(502).json({ error: 'Unable to reach Razorpay API.' });
    }
  });

  app.post('/api/payments/verify', (req, res) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.status(503).json({
        demoRequired: true,
        reason: 'Razorpay verification keys are not configured on the server.',
      });
    }

    const body = (req.body || {}) as { orderId?: string; paymentId?: string; signature?: string };
    const orderId = typeof body.orderId === 'string' ? body.orderId.trim() : '';
    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const signature = typeof body.signature === 'string' ? body.signature.trim() : '';

    if (!orderId || !paymentId || !signature) {
      return res.status(400).json({ error: 'Missing orderId, paymentId, or signature.' });
    }

    const expected = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeHexEqual(expected, signature)) {
      return res.status(400).json({ ok: false, verified: false, error: 'Payment signature mismatch.' });
    }

    return res.json({ ok: true, verified: true });
  });

  app.post('/api/payments/refund', async (req, res) => {
    const creds = getRazorpayCredentials();
    if (!creds) {
      return res.status(503).json({
        demoRequired: true,
        reason: 'Razorpay credentials not configured. Refund tracked in Demo Mode.',
      });
    }

    const body = (req.body || {}) as {
      paymentId?: string;
      amountInr?: number;
      appointmentId?: string;
      reason?: string;
    };

    const paymentId = typeof body.paymentId === 'string' ? body.paymentId.trim() : '';
    const amountInr = Number(body.amountInr);
    if (!/^pay_[A-Za-z0-9]+$/.test(paymentId) || !Number.isFinite(amountInr) || amountInr <= 0) {
      return res.status(400).json({ error: 'Valid Razorpay payment ID and refund amount are required.' });
    }

    const authHeader = `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`;
    try {
      const response = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          speed: 'normal',
          notes: {
            appointmentId: typeof body.appointmentId === 'string' ? body.appointmentId.slice(0, 64) : '',
            reason: typeof body.reason === 'string' ? body.reason.slice(0, 120) : 'Declined or expired',
          },
        }),
      });
      const data = (await response.json()) as { id?: string; status?: string; error?: { description?: string } };
      if (!response.ok || !data?.id) {
        return res.status(502).json({ error: data?.error?.description || 'Razorpay refund request failed.' });
      }
      return res.json({ ok: true, refundId: data.id, status: data.status || 'processed' });
    } catch (error) {
      console.error('Razorpay refund error:', error);
      return res.status(502).json({ error: 'Unable to reach Razorpay refund API.' });
    }
  });

  app.post('/api/payments/webhook', (req, res) => {
    const creds = getRazorpayCredentials();
    if (!creds?.webhookSecret) {
      return res.status(503).json({ error: 'RAZORPAY_WEBHOOK_SECRET not configured.' });
    }

    const sig = String(req.headers['x-razorpay-signature'] || '');
    const eventId = String(req.headers['x-razorpay-event-id'] || '');
    const rawBody = (req as express.Request & { rawBody?: string }).rawBody || JSON.stringify(req.body || {});

    const expected = crypto
      .createHmac('sha256', creds.webhookSecret)
      .update(rawBody)
      .digest('hex');

    if (!safeHexEqual(expected, sig)) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    if (eventId && processedWebhookEvents.has(eventId)) {
      return res.json({ ok: true, deduplicated: true });
    }
    if (eventId) {
      processedWebhookEvents.add(eventId);
    }

    return res.json({ ok: true, received: true });
  });

  app.post('/api/ai/doctor-finder', async (req, res) => {
    const body = (req.body || {}) as DoctorFinderBody;
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const language = body.language === 'hi' || body.language === 'kn' ? body.language : 'en';
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const doctors = Array.isArray(body.doctors) ? body.doctors.slice(0, 60) : [];
    const userLocationLabel =
      typeof body.userLocationLabel === 'string' ? body.userLocationLabel.trim() : '';
    const activeFilters = body.activeFilters || {};
    const todayIso = typeof body.todayIso === 'string' ? body.todayIso : '';
    const todayWeekday = typeof body.todayWeekday === 'string' ? body.todayWeekday : '';

    if (!query) {
      return res.status(400).json({ error: 'Query is required.' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        fallbackRequired: true,
        reason: 'No live AI model is connected (GEMINI_API_KEY missing on server). Showing local clinic search fallback.',
      });
    }

    const languageInstruction =
      language === 'hi'
        ? 'If the user writes in Hinglish (Hindi in English letters like "Hello, kaise ho?"), mirror natural, friendly Hinglish. If they write in Devanagari Hindi or select Hindi with an English prompt, respond warmly in natural, easy-to-read Hindi (Devanagari). Always understand Hindi, Hinglish, English, and Kannada seamlessly.'
        : language === 'kn'
          ? 'Respond warmly and naturally in polite Kannada script. Always understand Kannada, English, Hinglish, and Hindi seamlessly.'
          : 'Mirror the patient’s language naturally: if they write Hinglish (like "Hello, kaise ho?", "Mujhe skin specialist chahiye", "Kal shaam ko kaun available hai?"), respond in natural, friendly Hinglish! If they write Hindi Devanagari, respond in Hindi; if Kannada, respond in Kannada; if English, respond in warm, clear English.';

    const catalogSummary = doctors.map((d) => ({
      id: d.id,
      name: d.name,
      specialty: d.specialty,
      gender: d.gender,
      clinicName: d.clinicName,
      clinicStatus: d.clinicStatus,
      area: d.area,
      city: d.city,
      fee: d.fee,
      feeNum: d.feeNum,
      days: d.days,
      hours: d.hours,
      availableToday: d.availableToday,
      distanceKm: d.distanceKm ?? undefined,
    }));

    // Compute exact tomorrow ISO + weekday so phrases like "kal shaam" map accurately
    let tomorrowInfo = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) {
      const [y, m, d] = todayIso.split('-').map(Number);
      const tmr = new Date(y, m - 1, d + 1);
      const tmrIso = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, '0')}-${String(tmr.getDate()).padStart(2, '0')}`;
      const tmrDay = tmr.toLocaleDateString('en-US', { weekday: 'long' });
      tomorrowInfo = `${tmrIso} (${tmrDay})`;
    }

    const conversationContext = history
      .slice(-10)
      .map((m) => `${m.role === 'user' ? 'Patient' : 'Assistant'}: ${m.text}`)
      .join('\n');

    const systemInstruction = `You are Smart Clinic AI — a warm, friendly, natural, ChatGPT-like healthcare navigation assistant for Smart Clinic.

IDENTITY & SAFETY RULES:
1. ${languageInstruction}
2. Always clearly be Smart Clinic AI (an AI assistant, never a real doctor). Keep replies short, natural, polite, and human-sounding (usually 1–3 concise sentences). Do NOT use markdown bold (**) or bullet dumps unless genuinely helpful.
3. NEVER diagnose illnesses, interpret medical tests, prescribe medicines, or promise a cure. Gently suggest a relevant medical specialty instead.
4. NEVER invent doctor names, clinics, addresses, consultation fees, or appointment slots. Use ONLY the provided catalog JSON. Exact booked/open slots are verified live by the app from the clinic schedule.
5. Check emergency red flags (chest pain, difficulty breathing, severe bleeding, stroke, paralysis, unconsciousness, severe allergic reaction, suicidal thoughts in English/Hinglish/Hindi/Kannada). If urgent emergency symptoms appear, set intent="emergency", isEmergency=true, urge immediate emergency help (112/108 or emergency room), and leave matchedDoctorIds=[].

CONVERSATIONAL STYLE (VERY IMPORTANT):
6. NATURAL CONVERSATION & NO REPETITION:
   - Read the Recent Conversation carefully. Never repeat the same greeting or phrasing you already sent earlier!
   - If the patient says "Hello, kaise ho?", reply naturally and warmly, e.g.: "Hello! Main Smart Clinic AI hoon. Aaj aapko kis cheez mein help chahiye?" (Vary phrasing naturally on later greetings.)
   - Answer casual small talk politely and gently offer to help find a doctor, check fees, or view available slots. Leave matchedDoctorIds=[].
7. ASK ONLY ONE QUESTION AT A TIME:
   - When the patient only gives a concern or specialty (e.g., "Mujhe skin specialist chahiye"), confirm the specialty warmly and ask ONLY ONE simple follow-up question—such as which area they prefer (e.g., "Bilkul! Aap kis area mein doctor dhoondh rahe hain?"). Do NOT bundle area + budget + date + gender into one message!
   - If locality is still missing and they haven't mentioned budget/date/time/gender yet, set askForLocation=true and matchedDoctorIds=[].
8. REMEMBER CONTEXT & HANDLE FOLLOW-UPS NATURALLY:
   - Carry forward activeFilters (specialty, locality, maxFeeBudget, preferredDate, preferredDateLabel, preferredTimeOfDay, preferredGender, sortBy, focusedDoctorId) unless the patient changes or clears them.
   - Example flow:
     * Turn 1: "Hello, kaise ho?" -> "Hello! Main Smart Clinic AI hoon. Aaj aapko kis cheez mein help chahiye?"
     * Turn 2: "Mujhe skin specialist chahiye." -> "Bilkul! Aap kis area mein doctor dhoondh rahe hain?"
     * Turn 3: "Indiranagar, budget ₹700." -> Set specialty=Dermatology, locality=Indiranagar, maxFeeBudget=700, check matching doctors naturally ("Main aapke ₹700 budget mein Indiranagar ke skin specialists check kar raha hoon.").
     * Turn 4: "Kal shaam ko kaun available hai?" -> Keep specialty=Dermatology, locality=Indiranagar, maxFeeBudget=700; update preferredDate=${tomorrowInfo ? tomorrowInfo.split(' ')[0] : 'tomorrow'}, preferredDateLabel="Tomorrow", preferredTimeOfDay="evening", and let the app verify actual open slots!
   - Also handle:
     * "Thoda kam fees wala dikhao": lower maxFeeBudget strictly below the current fee (or sortBy="lowest_fee").
     * "Female doctor dikhao" / "Male doctor": update preferredGender.
     * "Is doctor ki fees kitni hai?" / "Ye clinic kahan hai?" / "Next available slot kya hai?": answer accurately from catalog for focusedDoctorId, set intent="doctor_detail_question".
     * "Doosre options dikhao": set showMoreRequested=true.
9. CLINIC / WEBSITE FAQs ("How does Smart Clinic work?", "fees?", "locations?"):
   - Answer concisely from real catalog facts: clicking "Book Appointment" opens the regular booking form; clinics with a receptionist route through Receptionist → Doctor, while smaller clinics without a receptionist route directly to the Doctor, issuing a token and visit slip.
10. NO-MATCH HANDLING:
   - If 0 doctors match ALL active filters, set matchedDoctorIds=[], intent="no_match", state which exact filter didn't match, and ask if they want to check another date, nearby area, or slightly higher budget. Never silently raise their budget.
11. NORMAL BOOKING ONLY:
   - Remind users when showing doctor cards that clicking "Book Appointment" opens the normal booking form.`;

    const prompt = `Current local date: ${todayIso} (${todayWeekday})${tomorrowInfo ? `\nTomorrow: ${tomorrowInfo}` : ''}
Selected UI language: ${language}
GPS location shared: ${userLocationLabel || 'No'}
Current Active Search Context (JSON):
${JSON.stringify(activeFilters)}

Recent Conversation:
${conversationContext || '(start of conversation)'}

Latest Patient Message:
"${query}"

Active Registered Doctors Catalog (JSON):
${JSON.stringify(catalogSummary)}`;

    try {
      let interaction: unknown;
      try {
        interaction = await withTimeout(
          ai.interactions.create({
            model: PRIMARY_MODEL_ID,
            system_instruction: systemInstruction,
            input: prompt,
            response_format: {
              type: 'text',
              mime_type: 'application/json',
              schema: DOCTOR_FINDER_SCHEMA,
            },
            generation_config: {
              thinking_level: 'low',
            },
            store: false,
          }),
          AI_TIMEOUT_MS
        );
      } catch (primaryError) {
        const errObj = primaryError as { status?: number; isTimeout?: boolean };
        if (errObj?.isTimeout) {
          return res.status(504).json({
            fallbackRequired: true,
            reason: 'Live AI response timed out.',
          });
        }
        if (errObj?.status === 503 || errObj?.status === 429 || errObj?.status === 404) {
          interaction = await withTimeout(
            ai.interactions.create({
              model: FALLBACK_MODEL_ID,
              system_instruction: systemInstruction,
              input: prompt,
              response_format: {
                type: 'text',
                mime_type: 'application/json',
                schema: DOCTOR_FINDER_SCHEMA,
              },
              store: false,
            }),
            AI_TIMEOUT_MS
          );
        } else {
          throw primaryError;
        }
      }

      const rawText = extractInteractionText(interaction);
      if (!rawText) {
        return res.status(502).json({
          fallbackRequired: true,
          reason: 'Empty response from AI model.',
        });
      }

      const cleanedJson = rawText
        .replace(/^```(?:json)?\s*/i, '')
        .replace(/\s*```$/i, '')
        .trim();
      const parsed = JSON.parse(cleanedJson) as Record<string, unknown>;
      const validIds = new Set(doctors.map((d) => d.id));

      const matchedDoctorIds = Array.isArray(parsed.matchedDoctorIds)
        ? parsed.matchedDoctorIds
            .filter((id): id is string => typeof id === 'string' && validIds.has(id))
            .slice(0, 4)
        : [];

      const alternativeDoctorIds = Array.isArray(parsed.alternativeDoctorIds)
        ? parsed.alternativeDoctorIds
            .filter((id): id is string => typeof id === 'string' && validIds.has(id))
            .slice(0, 3)
        : [];

      const rawReply = typeof parsed.reply === 'string' ? parsed.reply : '';
      const cleanReply = rawReply
        .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
        .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
        .trim();

      return res.json({
        reply: cleanReply,
        intent: typeof parsed.intent === 'string' ? parsed.intent : 'doctor_search',
        suggestedSpecialty:
          typeof parsed.suggestedSpecialty === 'string' ? parsed.suggestedSpecialty : '',
        detectedLocality:
          typeof parsed.detectedLocality === 'string' ? parsed.detectedLocality : '',
        maxFeeBudget: typeof parsed.maxFeeBudget === 'number' ? parsed.maxFeeBudget : 0,
        preferredDate: typeof parsed.preferredDate === 'string' ? parsed.preferredDate : '',
        preferredDateLabel:
          typeof parsed.preferredDateLabel === 'string' ? parsed.preferredDateLabel : '',
        preferredTimeOfDay:
          parsed.preferredTimeOfDay === 'morning' ||
          parsed.preferredTimeOfDay === 'afternoon' ||
          parsed.preferredTimeOfDay === 'evening'
            ? parsed.preferredTimeOfDay
            : '',
        preferredGender:
          parsed.preferredGender === 'Female' || parsed.preferredGender === 'Male'
            ? parsed.preferredGender
            : '',
        sortBy:
          parsed.sortBy === 'lowest_fee' ||
          parsed.sortBy === 'earliest_slot' ||
          parsed.sortBy === 'nearest'
            ? parsed.sortBy
            : 'relevance',
        focusedDoctorId:
          typeof parsed.focusedDoctorId === 'string' && validIds.has(parsed.focusedDoctorId)
            ? parsed.focusedDoctorId
            : '',
        askForLocation: Boolean(parsed.askForLocation),
        isEmergency: Boolean(parsed.isEmergency),
        showMoreRequested: Boolean(parsed.showMoreRequested),
        unmetCriteria: typeof parsed.unmetCriteria === 'string' ? parsed.unmetCriteria : '',
        matchedDoctorIds,
        alternativeDoctorIds,
        usedFallback: false,
      });
    } catch (error) {
      console.error('AI Doctor Finder server error:', error);
      return res.status(502).json({
        fallbackRequired: true,
        reason: 'Live AI service temporarily unavailable.',
      });
    }
  });

  app.post('/api/ai/transcribe', async (req, res) => {
    const body = (req.body || {}) as TranscribeBody;
    const audioBase64 = typeof body.audioBase64 === 'string' ? body.audioBase64 : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType : 'audio/webm';
    const language = body.language === 'hi' || body.language === 'kn' ? body.language : 'en';

    if (!audioBase64) {
      return res.status(400).json({ error: 'Audio payload is required.' });
    }

    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error: 'Speech transcription service unavailable without API key.',
      });
    }

    const langHint =
      language === 'hi'
        ? 'Hindi or Hinglish (transcribe naturally as spoken)'
        : language === 'kn'
          ? 'Kannada or English'
          : 'English, Hinglish, Hindi, or Kannada';

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: [
          {
            type: 'text',
            text: `Transcribe this short patient voice search query accurately in ${langHint}. Return ONLY the transcribed text with no extra commentary or quotes.`,
          },
          {
            type: 'audio',
            data: audioBase64,
            mime_type: mimeType,
          },
        ],
        generation_config: {
          thinking_level: 'low',
        },
        store: false,
      });

      const transcript = extractInteractionText(interaction).trim();
      return res.json({ transcript });
    } catch (error) {
      console.error('AI voice transcribe error:', error);
      return res.status(502).json({ error: 'Could not transcribe audio.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Smart Clinic server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start Smart Clinic server:', err);
  process.exit(1);
});
