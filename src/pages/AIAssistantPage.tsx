import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  CalendarPlus,
  Clock,
  Globe,
  Loader2,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  Mic,
  MicOff,
  Navigation,
  PhoneCall,
  RotateCcw,
  Send,
  Stethoscope,
  Trash2,
  UserRound,
  X,
} from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { BENGALURU_AREAS } from '../data/seedData';
import { dayOffset, todayKey } from '../utils/storage';
import {
  AI_COPY,
  AIChatMessage,
  AILanguage,
  buildCompactDoctorCatalog,
  buildDoctorCatalog,
  getDoctorMatchingSlotBadges,
  getMatchingSlotForDoctor,
  INITIAL_SEARCH_FILTERS,
  LANGUAGE_LABELS,
  runFriendlyFallbackSearch,
  SearchContextFilters,
  sortDoctorCatalogItems,
  SortByOption,
  tryInstantLocalTurn,
  verifyMatchesWithFilters,
} from '../utils/aiDoctorFinder';

interface BrowserSpeechRecognitionResult {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: { readonly transcript: string };
}

interface BrowserSpeechRecognitionEvent extends Event {
  readonly resultIndex: number;
  readonly results: {
    readonly length: number;
    [index: number]: BrowserSpeechRecognitionResult;
  };
}

interface BrowserSpeechRecognitionErrorEvent extends Event {
  readonly error: string;
}

interface BrowserSpeechRecognition extends EventTarget {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: BrowserSpeechRecognitionEvent) => void) | null;
  onerror: ((event: BrowserSpeechRecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

function makeMessageId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function nowTimeStamp(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function sanitizeAssistantText(text: string): string {
  return text
    .replace(/<thought>[\s\S]*?<\/thought>/gi, '')
    .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
    .replace(/\*\*/g, '')
    .trim();
}

export const AIAssistantPage: React.FC = () => {
  const {
    db,
    getClinic,
    getDoctor,
    navigate,
    lastWebsitePage,
    aiChat,
    setAiChat,
    resetAiChat,
    openBooking,
    openEmergencyModal,
    notify,
  } = useClinic();

  const {
    language,
    input,
    messages,
    activeFilters,
    cardSortBy,
    manualLocality,
    userCoords,
    userLocationLabel,
  } = aiChat;

  const setLanguage = useCallback(
    (nextLang: AILanguage) => setAiChat((prev) => ({ ...prev, language: nextLang })),
    [setAiChat]
  );
  const setInput = useCallback(
    (updater: string | ((prev: string) => string)) =>
      setAiChat((prev) => ({
        ...prev,
        input: typeof updater === 'function' ? updater(prev.input) : updater,
      })),
    [setAiChat]
  );
  const setManualLocality = useCallback(
    (val: string) => setAiChat((prev) => ({ ...prev, manualLocality: val })),
    [setAiChat]
  );
  const setMessages = useCallback(
    (updater: AIChatMessage[] | ((prev: AIChatMessage[]) => AIChatMessage[])) =>
      setAiChat((prev) => ({
        ...prev,
        messages: typeof updater === 'function' ? updater(prev.messages) : updater,
      })),
    [setAiChat]
  );
  const setActiveFilters = useCallback(
    (nextFilters: SearchContextFilters) =>
      setAiChat((prev) => ({ ...prev, activeFilters: nextFilters })),
    [setAiChat]
  );
  const setCardSortBy = useCallback(
    (nextSort: SortByOption) => setAiChat((prev) => ({ ...prev, cardSortBy: nextSort })),
    [setAiChat]
  );
  const setUserCoords = useCallback(
    (coords: { lat: number; lon: number } | null) =>
      setAiChat((prev) => ({ ...prev, userCoords: coords })),
    [setAiChat]
  );
  const setUserLocationLabel = useCallback(
    (label: string | null) => setAiChat((prev) => ({ ...prev, userLocationLabel: label })),
    [setAiChat]
  );

  const [isLoading, setIsLoading] = useState(false);
  const inFlightRef = useRef(false);

  // Location & voice transient UI status
  const [isLocating, setIsLocating] = useState(false);
  const [locationNotice, setLocationNotice] = useState('');

  // Voice search state
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [voiceError, setVoiceError] = useState('');
  const [voiceCapturedNotice, setVoiceCapturedNotice] = useState(false);

  // Independent conversation scrolling & Jump to Latest
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isNearBottomRef = useRef(true);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);

  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const copy = AI_COPY[language];

  const catalog = useMemo(
    () => buildDoctorCatalog(db.doctors, db.clinics, db.appointments, userCoords),
    [db.doctors, db.clinics, db.appointments, userCoords]
  );

  const catalogById = useMemo(() => new Map(catalog.map((d) => [d.id, d])), [catalog]);

  const scrollToLatest = (behavior: ScrollBehavior = 'smooth') => {
    const el = scrollContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
    isNearBottomRef.current = true;
    setShowJumpToLatest(false);
  };

  const handleConversationScroll = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom < 90;
    isNearBottomRef.current = nearBottom;
    setShowJumpToLatest(!nearBottom && messages.length > 0);
  };

  // Only auto-scroll when the user is already near the bottom (never force scroll while reading history)
  useEffect(() => {
    if (isNearBottomRef.current) {
      scrollToLatest('smooth');
    } else if (messages.length > 0) {
      setShowJumpToLatest(true);
    }
  }, [messages, isLoading]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup
      }
      try {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
      } catch {
        // ignore cleanup
      }
    };
  }, []);

  const stopVoiceCapture = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    } catch {
      // ignore
    }
    setIsListening(false);
  };

  const handleNewChat = () => {
    stopVoiceCapture();
    resetAiChat();
    setVoiceError('');
    setVoiceCapturedNotice(false);
    setLocationNotice('');
    setShowJumpToLatest(false);
    isNearBottomRef.current = true;
    inputRef.current?.focus();
  };

  const handleClearConversation = () => {
    stopVoiceCapture();
    resetAiChat();
    setVoiceError('');
    setVoiceCapturedNotice(false);
    setLocationNotice('');
    setShowJumpToLatest(false);
    isNearBottomRef.current = true;
  };

  const handleSendQuery = async (
    rawQuery: string,
    overrideCoords?: { lat: number; lon: number } | null,
    overrideLocationLabel?: string | null,
    overrideFilters?: SearchContextFilters,
    retryTargetMessageId?: string
  ) => {
    const trimmed = rawQuery.trim();
    if (!trimmed || isLoading || inFlightRef.current) return;

    setVoiceCapturedNotice(false);
    setVoiceError('');
    setLocationNotice('');

    const historySnapshot = retryTargetMessageId
      ? messages.filter((m) => m.id !== retryTargetMessageId)
      : messages;
    const filtersForTurn = overrideFilters || activeFilters;

    isNearBottomRef.current = true;
    if (retryTargetMessageId) {
      setMessages((prev) => prev.filter((m) => m.id !== retryTargetMessageId));
    } else {
      const userMessage: AIChatMessage = {
        id: makeMessageId('usr'),
        role: 'user',
        text: trimmed,
        timestamp: nowTimeStamp(),
        language,
      };
      setMessages((prev) => [...prev, userMessage]);
      setInput('');
    }

    const activeCatalog = overrideCoords
      ? buildDoctorCatalog(db.doctors, db.clinics, db.appointments, overrideCoords)
      : catalog;
    const effectiveLocationLabel =
      overrideLocationLabel !== undefined ? overrideLocationLabel : userLocationLabel;

    // Instant local turn for greetings, FAQs, single-doctor fee/address/slot follow-ups, and emergencies
    const instant = tryInstantLocalTurn({
      query: trimmed,
      language,
      catalog: activeCatalog,
      activeFilters: filtersForTurn,
    });
    if (instant) {
      setActiveFilters(instant.updatedFilters);
      setMessages((prev) => [
        ...prev,
        {
          id: makeMessageId('ast'),
          role: 'assistant',
          text: instant.reply,
          timestamp: nowTimeStamp(),
          language,
          intent: instant.intent,
          suggestedSpecialty: instant.updatedFilters.specialty,
          detectedLocality: instant.updatedFilters.locality,
          askForLocation: instant.askForLocation,
          isEmergency: instant.isEmergency,
          matchedDoctorIds: instant.matchedDoctorIds,
          alternativeDoctorIds: instant.alternativeDoctorIds,
          unmetCriteria: instant.unmetCriteria,
          appliedFiltersSnapshot: instant.updatedFilters,
          usedFallback: false,
        },
      ]);
      return;
    }

    inFlightRef.current = true;
    setIsLoading(true);

    const todayIso = todayKey();
    const todayWeekday = new Date().toLocaleDateString('en-US', { weekday: 'long' });
    const controller = new AbortController();
    const fetchTimeout = window.setTimeout(() => controller.abort(), 7500);

    try {
      const response = await fetch('/api/ai/doctor-finder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          query: trimmed,
          language,
          todayIso,
          todayWeekday,
          history: historySnapshot.slice(-10).map((m) => ({ role: m.role, text: m.text })),
          userLocationLabel: effectiveLocationLabel,
          activeFilters: filtersForTurn,
          doctors: buildCompactDoctorCatalog(activeCatalog),
        }),
      });

      const data = (await response.json()) as {
        fallbackRequired?: boolean;
        reason?: string;
        reply?: string;
        intent?: string;
        suggestedSpecialty?: string;
        detectedLocality?: string;
        maxFeeBudget?: number;
        preferredDate?: string;
        preferredDateLabel?: string;
        preferredTimeOfDay?: 'morning' | 'afternoon' | 'evening' | '';
        preferredGender?: 'Female' | 'Male' | '';
        sortBy?: SortByOption;
        focusedDoctorId?: string;
        askForLocation?: boolean;
        isEmergency?: boolean;
        showMoreRequested?: boolean;
        unmetCriteria?: string;
        matchedDoctorIds?: string[];
        alternativeDoctorIds?: string[];
        usedFallback?: boolean;
      };

      if (!response.ok || data.fallbackRequired || typeof data.reply !== 'string') {
        const fallback = runFriendlyFallbackSearch({
          query: trimmed,
          language,
          catalog: activeCatalog,
          activeFilters: filtersForTurn,
          userLocationLabel: effectiveLocationLabel,
          fallbackReason: data.reason,
          priorAssistantReplies: historySnapshot
            .filter((m) => m.role === 'assistant')
            .map((m) => m.text),
        });

        setActiveFilters(fallback.updatedFilters);
        if (fallback.updatedFilters.sortBy && fallback.updatedFilters.sortBy !== 'relevance') {
          setCardSortBy(fallback.updatedFilters.sortBy);
        }

        const canRetryLive = !response.ok || Boolean(data.fallbackRequired);
        setMessages((prev) => [
          ...prev,
          {
            id: makeMessageId('ast'),
            role: 'assistant',
            text: fallback.reply,
            timestamp: nowTimeStamp(),
            language,
            intent: fallback.intent,
            suggestedSpecialty: fallback.updatedFilters.specialty,
            detectedLocality: fallback.updatedFilters.locality,
            askForLocation: fallback.askForLocation,
            isEmergency: fallback.isEmergency,
            matchedDoctorIds: fallback.matchedDoctorIds,
            alternativeDoctorIds: fallback.alternativeDoctorIds,
            unmetCriteria: fallback.unmetCriteria,
            appliedFiltersSnapshot: fallback.updatedFilters,
            usedFallback: true,
            fallbackReason: fallback.fallbackReason,
            canRetry: canRetryLive,
            retryQuery: trimmed,
            retryFiltersSnapshot: filtersForTurn,
          },
        ]);
        return;
      }

      const validIds = new Set(activeCatalog.map((d) => d.id));
      let matchedIds = Array.isArray(data.matchedDoctorIds)
        ? data.matchedDoctorIds.filter((id) => validIds.has(id))
        : [];
      let alternativeIds = Array.isArray(data.alternativeDoctorIds)
        ? data.alternativeDoctorIds.filter((id) => validIds.has(id) && !matchedIds.includes(id))
        : [];

      const nextFilters: SearchContextFilters = {
        specialty: data.suggestedSpecialty ?? filtersForTurn.specialty,
        locality: data.detectedLocality ?? filtersForTurn.locality,
        maxBudget:
          typeof data.maxFeeBudget === 'number' ? data.maxFeeBudget : filtersForTurn.maxBudget,
        preferredDate: data.preferredDate ?? filtersForTurn.preferredDate,
        preferredDateLabel: data.preferredDateLabel ?? filtersForTurn.preferredDateLabel,
        preferredTimeOfDay:
          data.preferredTimeOfDay !== undefined
            ? data.preferredTimeOfDay
            : filtersForTurn.preferredTimeOfDay,
        preferredGender:
          data.preferredGender !== undefined
            ? data.preferredGender
            : filtersForTurn.preferredGender,
        sortBy: data.sortBy || filtersForTurn.sortBy,
        focusedDoctorId:
          data.focusedDoctorId || matchedIds[0] || filtersForTurn.focusedDoctorId,
        shownDoctorIds: filtersForTurn.shownDoctorIds,
      };

      let resolvedIntent = data.intent;
      let unmetCriteria = data.unmetCriteria || '';

      if (
        !data.isEmergency &&
        (data.intent === 'doctor_search' || data.intent === 'no_match') &&
        (nextFilters.specialty ||
          nextFilters.locality ||
          nextFilters.maxBudget > 0 ||
          nextFilters.preferredDate ||
          nextFilters.preferredTimeOfDay ||
          nextFilters.preferredGender ||
          matchedIds.length > 0)
      ) {
        const verified = verifyMatchesWithFilters({
          catalog: activeCatalog,
          filters: nextFilters,
          showMoreRequested: Boolean(data.showMoreRequested),
        });
        matchedIds = verified.matchedIds;
        if (matchedIds.length === 0) {
          resolvedIntent = 'no_match';
          alternativeIds =
            verified.alternativeIds.length > 0 ? verified.alternativeIds : alternativeIds;
          unmetCriteria = verified.unmetSummary || unmetCriteria;
        } else {
          alternativeIds = [];
          resolvedIntent = 'doctor_search';
        }
      }

      nextFilters.shownDoctorIds = Array.from(
        new Set([...filtersForTurn.shownDoctorIds, ...matchedIds])
      );
      if (matchedIds.length > 0) {
        nextFilters.focusedDoctorId = matchedIds[0];
      }

      setActiveFilters(nextFilters);
      if (nextFilters.sortBy !== 'relevance') {
        setCardSortBy(nextFilters.sortBy);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: makeMessageId('ast'),
          role: 'assistant',
          text: sanitizeAssistantText(data.reply || ''),
          timestamp: nowTimeStamp(),
          language,
          intent: resolvedIntent,
          suggestedSpecialty: nextFilters.specialty,
          detectedLocality: nextFilters.locality,
          askForLocation: Boolean(data.askForLocation),
          isEmergency: Boolean(data.isEmergency),
          matchedDoctorIds: matchedIds,
          alternativeDoctorIds: alternativeIds,
          unmetCriteria,
          appliedFiltersSnapshot: nextFilters,
          usedFallback: Boolean(data.usedFallback),
        },
      ]);
    } catch {
      const fallback = runFriendlyFallbackSearch({
        query: trimmed,
        language,
        catalog: activeCatalog,
        activeFilters: filtersForTurn,
        userLocationLabel: effectiveLocationLabel,
        priorAssistantReplies: historySnapshot
          .filter((m) => m.role === 'assistant')
          .map((m) => m.text),
      });

      setActiveFilters(fallback.updatedFilters);
      if (fallback.updatedFilters.sortBy && fallback.updatedFilters.sortBy !== 'relevance') {
        setCardSortBy(fallback.updatedFilters.sortBy);
      }

      setMessages((prev) => [
        ...prev,
        {
          id: makeMessageId('ast'),
          role: 'assistant',
          text: fallback.reply || copy.requestFailed,
          timestamp: nowTimeStamp(),
          language,
          intent: fallback.intent,
          suggestedSpecialty: fallback.updatedFilters.specialty,
          detectedLocality: fallback.updatedFilters.locality,
          askForLocation: fallback.askForLocation,
          isEmergency: fallback.isEmergency,
          matchedDoctorIds: fallback.matchedDoctorIds,
          alternativeDoctorIds: fallback.alternativeDoctorIds,
          unmetCriteria: fallback.unmetCriteria,
          appliedFiltersSnapshot: fallback.updatedFilters,
          usedFallback: true,
          canRetry: true,
          retryQuery: trimmed,
          retryFiltersSnapshot: filtersForTurn,
          isError: !fallback.reply,
        },
      ]);
    } finally {
      window.clearTimeout(fetchTimeout);
      inFlightRef.current = false;
      setIsLoading(false);
    }
  };

  const handleRequestLocation = (autoSearch = true) => {
    setLocationNotice('');
    if (!navigator.geolocation) {
      setLocationNotice(copy.gpsUnavailable);
      return;
    }

    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coords = {
          lat: position.coords.latitude,
          lon: position.coords.longitude,
        };
        const label = 'Current location';
        setUserCoords(coords);
        setUserLocationLabel(label);
        setIsLocating(false);
        setLocationNotice('');
        if (autoSearch) {
          const nextFilters: SearchContextFilters = {
            ...activeFilters,
            sortBy: 'nearest',
          };
          setCardSortBy('nearest');
          const queryText =
            language === 'hi'
              ? 'मेरे नजदीकी क्लीनिक में उपलब्ध डॉक्टर दिखाएं'
              : language === 'kn'
                ? 'ನನ್ನ ಹತ್ತಿರದ ಕ್ಲಿನಿಕ್‌ಗಳಲ್ಲಿ ಲಭ್ಯವಿರುವ ವೈದ್ಯರನ್ನು ತೋರಿಸಿ'
                : 'Show doctors near my current location';
          void handleSendQuery(queryText, coords, label, nextFilters);
        } else {
          notify(copy.gpsActiveLabel, 'success');
        }
      },
      () => {
        setIsLocating(false);
        setLocationNotice(copy.gpsDenied);
      },
      { timeout: 9000, maximumAge: 60000 }
    );
  };

  const handleManualLocalitySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const loc = manualLocality.trim();
    if (!loc) return;
    const queryText =
      language === 'hi'
        ? `${loc} में डॉक्टर दिखाएं`
        : language === 'kn'
          ? `${loc} ನಲ್ಲಿ ವೈದ್ಯರನ್ನು ತೋರಿಸಿ`
          : `Show doctors in ${loc}`;
    setManualLocality('');
    void handleSendQuery(queryText);
  };

  const handleStartVoiceSearch = async () => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }

    setVoiceError('');
    setVoiceCapturedNotice(false);

    const SpeechCtor = getSpeechRecognitionCtor();
    const hasMediaDevices = Boolean(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    if (!SpeechCtor && (!hasMediaDevices || typeof MediaRecorder === 'undefined')) {
      setVoiceError(copy.micUnavailable);
      inputRef.current?.focus();
      return;
    }

    let permissionStream: MediaStream | null = null;
    if (hasMediaDevices) {
      try {
        permissionStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      } catch (err) {
        const domErr = err as { name?: string };
        if (
          domErr?.name === 'NotAllowedError' ||
          domErr?.name === 'PermissionDeniedError' ||
          domErr?.name === 'SecurityError'
        ) {
          setVoiceError(copy.micDenied);
        } else {
          setVoiceError(copy.micUnavailable);
        }
        inputRef.current?.focus();
        return;
      }
    }

    if (SpeechCtor) {
      if (permissionStream) {
        permissionStream.getTracks().forEach((t) => t.stop());
      }

      try {
        const recognition = new SpeechCtor();
        recognitionRef.current = recognition;
        recognition.lang = LANGUAGE_LABELS[language].speechLocale;
        recognition.continuous = false;
        recognition.interimResults = true;

        const baseDraft = input.trim();
        let capturedTranscript = '';

        recognition.onresult = (event) => {
          let fullTranscript = '';
          for (let i = 0; i < event.results.length; i += 1) {
            fullTranscript += event.results[i][0].transcript;
          }
          capturedTranscript = fullTranscript.trim();
          const combined = baseDraft ? `${baseDraft} ${capturedTranscript}` : capturedTranscript;
          setInput(combined);
          setVoiceCapturedNotice(Boolean(capturedTranscript));
        };

        recognition.onerror = (event) => {
          setIsListening(false);
          if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
            setVoiceError(copy.micDenied);
          } else if (event.error === 'no-speech') {
            setVoiceError(copy.micNoSpeech);
          } else if (event.error !== 'aborted') {
            setVoiceError(copy.micUnavailable);
          }
          inputRef.current?.focus();
        };

        recognition.onend = () => {
          setIsListening(false);
          if (capturedTranscript) {
            setVoiceCapturedNotice(true);
            inputRef.current?.focus();
          }
        };

        setIsListening(true);
        recognition.start();
        return;
      } catch {
        setIsListening(false);
        setVoiceError(copy.micUnavailable);
        inputRef.current?.focus();
        return;
      }
    }

    if (permissionStream && typeof MediaRecorder !== 'undefined') {
      try {
        const recorder = new MediaRecorder(permissionStream);
        mediaRecorderRef.current = recorder;
        audioChunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
        };

        recorder.onstop = async () => {
          permissionStream?.getTracks().forEach((t) => t.stop());
          setIsListening(false);
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size === 0) {
            setVoiceError(copy.micNoSpeech);
            return;
          }
          setIsTranscribing(true);
          try {
            const base64 = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => {
                const res = String(reader.result || '');
                const commaIdx = res.indexOf(',');
                resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
              };
              reader.onerror = () => reject(new Error('Failed to read audio'));
              reader.readAsDataURL(blob);
            });

            const res = await fetch('/api/ai/transcribe', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                audioBase64: base64,
                mimeType: blob.type || 'audio/webm',
                language,
              }),
            });

            if (!res.ok) {
              setVoiceError(copy.micUnavailable);
              return;
            }
            const json = (await res.json()) as { transcript?: string };
            if (json.transcript) {
              setInput((prev) => (prev.trim() ? `${prev.trim()} ${json.transcript}` : json.transcript!));
              setVoiceCapturedNotice(true);
              inputRef.current?.focus();
            } else {
              setVoiceError(copy.micNoSpeech);
            }
          } catch {
            setVoiceError(copy.micUnavailable);
          } finally {
            setIsTranscribing(false);
          }
        };

        setIsListening(true);
        recorder.start();
        window.setTimeout(() => {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
        }, 7000);
      } catch {
        permissionStream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        setVoiceError(copy.micUnavailable);
      }
    }
  };

  const handleQuickAction = (
    action: 'find' | 'nearMe' | 'budget' | 'slots' | 'speak' | 'howItWorks'
  ) => {
    if (action === 'nearMe') {
      handleRequestLocation(true);
      return;
    }
    if (action === 'speak') {
      void handleStartVoiceSearch();
      return;
    }
    if (action === 'find') {
      const promptText =
        language === 'hi'
          ? 'मुझे डॉक्टर खोजना है'
          : language === 'kn'
            ? 'ನನಗೆ ವೈದ್ಯರನ್ನು ಹುಡುಕಲು ಸಹಾಯ ಬೇಕು'
            : 'I want to find a doctor for my health concern';
      void handleSendQuery(promptText);
      return;
    }
    if (action === 'budget') {
      const promptText =
        language === 'hi'
          ? '₹600 के अंदर उपलब्ध डॉक्टर दिखाएं'
          : language === 'kn'
            ? '₹600 ಒಳಗಿನ ಲಭ್ಯವಿರುವ ವೈದ್ಯರನ್ನು ತೋರಿಸಿ'
            : 'Show doctors with consultation fee under ₹600';
      void handleSendQuery(promptText);
      return;
    }
    if (action === 'slots') {
      const promptText =
        language === 'hi'
          ? 'आज और कल उपलब्ध अपॉइंटमेंट स्लॉट दिखाएं'
          : language === 'kn'
            ? 'ಇಂದು ಮತ್ತು ನಾಳೆ ಲಭ್ಯವಿರುವ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಸ್ಲಾಟ್‌ಗಳನ್ನು ತೋರಿಸಿ'
            : 'Check doctors with available slots today or tomorrow';
      void handleSendQuery(promptText, undefined, undefined, {
        ...activeFilters,
        preferredDate: dayOffset(0),
        preferredDateLabel: 'Today / Tomorrow',
        sortBy: 'earliest_slot',
      });
      return;
    }
    if (action === 'howItWorks') {
      const promptText =
        language === 'hi'
          ? 'Smart Clinic वेबसाइट कैसे काम करती है?'
          : language === 'kn'
            ? 'Smart Clinic ವೆಬ್‌ಸೈಟ್ ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ?'
            : 'How does Smart Clinic work?';
      void handleSendQuery(promptText);
    }
  };

  const renderDoctorCard = (
    itemId: string,
    filtersSnapshot?: Partial<SearchContextFilters>,
    isAlternative = false
  ) => {
    const item = catalogById.get(itemId);
    const doctorObj = getDoctor(itemId);
    if (!item || !doctorObj) return null;
    const clinicObj = getClinic(item.clinicId);
    const bestSlot = getMatchingSlotForDoctor(item, filtersSnapshot);
    const slotBadges = getDoctorMatchingSlotBadges(item, filtersSnapshot, 3);

    return (
      <article
        key={`${isAlternative ? 'alt' : 'mat'}-${item.id}`}
        className={`rounded-xl border p-4 shadow-xs transition ${
          isAlternative
            ? 'border-amber-200 bg-amber-50/40'
            : 'border-[#DCE5EE] bg-white hover:border-[#0D9B91]'
        }`}
      >
        <div className="flex items-start gap-3">
          <DoctorAvatar doctor={doctorObj} size="md" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-display text-sm font-bold text-[#102B46]">
                  {item.name}
                </h3>
                <p className="text-xs font-semibold text-[#0D9B91]">{item.specialty}</p>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-[#102B46] tabular-nums">{item.fee}</div>
                <div className="text-[11px] text-[#516678] tabular-nums">
                  {item.experience} {copy.experienceSuffix}
                </div>
              </div>
            </div>

            <div className="mt-2 space-y-1 text-xs text-[#193247]">
              <p className="font-semibold text-[#102B46]">{clinicObj?.name || item.clinicName}</p>
              <p className="flex items-start gap-1.5 text-[#516678]">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0D9B91]" />
                <span>
                  {[item.area, item.city].filter(Boolean).join(', ')}
                  {item.distanceKm !== null ? ` · ${item.distanceKm} km away` : ''}
                  {item.address ? ` — ${item.address}` : ''}
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Available Date & Time Slots */}
        <div className="mt-3 border-t border-[#EEF3F7] pt-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#516678]">
            <Clock className="h-3.5 w-3.5 text-[#0D9B91]" />
            <span>{copy.availableSlotsLabel}</span>
          </div>
          {slotBadges.length > 0 ? (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {slotBadges.map((s) => (
                <button
                  key={`${s.date}-${s.time24}`}
                  type="button"
                  onClick={() => openBooking({ clinicId: item.clinicId, doctorId: item.id, date: s.date, time: s.time24 })}
                  className="rounded-lg border border-[#DCE5EE] bg-[#F5F8FB] px-2.5 py-1.5 text-xs font-semibold text-[#102B46] tabular-nums cursor-pointer transition hover:border-[#0D9B91] hover:bg-[#E7F7F5]"
                >
                  {s.dayLabel} ({s.date}) · {s.time12}
                </button>
              ))}
            </div>
          ) : (
            <p className="mt-1 text-xs text-[#6E8294]">{copy.noSlotsNotice}</p>
          )}
        </div>

        {/* Profile & Booking Actions */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('doctor-detail', { doctorId: item.id })}
            className="sc-btn sc-btn-secondary sc-btn-sm min-h-[40px] min-w-[120px] flex-1"
          >
            <UserRound className="h-3.5 w-3.5 shrink-0" />
            {copy.viewProfile}
          </button>
          <button
            type="button"
            onClick={() =>
              openBooking({
                clinicId: item.clinicId,
                doctorId: item.id,
                date: bestSlot?.date,
                time: bestSlot?.time24,
              })
            }
            className="sc-btn sc-btn-primary sc-btn-sm min-h-[40px] min-w-[140px] flex-1"
          >
            <CalendarPlus className="h-3.5 w-3.5 shrink-0" />
            {copy.bookAppointment}
          </button>
        </div>
      </article>
    );
  };

  const quickButtons: Array<{
    key: 'find' | 'nearMe' | 'budget' | 'slots' | 'speak' | 'howItWorks';
    label: string;
  }> = [
    { key: 'find', label: copy.quickFind },
    { key: 'nearMe', label: copy.quickNearMe },
    { key: 'budget', label: copy.quickBudget },
    { key: 'slots', label: copy.quickSlots },
    { key: 'speak', label: copy.quickSpeak },
    { key: 'howItWorks', label: copy.quickHowItWorks },
  ];

  const activeFilterSummary = [
    activeFilters.specialty,
    activeFilters.locality,
    activeFilters.maxBudget > 0 ? `Max ₹${activeFilters.maxBudget}` : '',
    activeFilters.preferredGender,
    activeFilters.preferredDateLabel,
    activeFilters.preferredTimeOfDay,
  ].filter(Boolean);

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-h-[calc(100dvh-4rem)] max-w-5xl flex-col sm:px-6 sm:py-4 lg:px-8">
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-white sm:rounded-[20px] sm:border sm:border-[#CFE0EB] sm:shadow-[0_12px_32px_-8px_rgba(16,43,70,0.10),0_4px_12px_-4px_rgba(13,155,145,0.08)]">
        {/* Sticky AI Page Header */}
        <div className="shrink-0 border-b border-[#DCE5EE] bg-[#102B46] px-3 py-2.5 text-white sm:px-5 sm:py-3">
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <button
                type="button"
                onClick={() => navigate(lastWebsitePage || 'home')}
                data-testid="ai-back-to-website"
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white whitespace-nowrap cursor-pointer transition hover:bg-white/20 sm:h-9 sm:px-3"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                <span>{copy.backToWebsite}</span>
              </button>
              <div className="flex min-w-0 items-center gap-2">
                <span className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0D9B91] text-white sm:flex">
                  <Stethoscope className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h1 className="truncate font-display text-sm font-bold text-white sm:text-lg">
                      {copy.title}
                    </h1>
                    <span className="hidden text-xs font-medium text-[#E7F7F5]/85 sm:inline">
                      · {copy.aiIndicator}
                    </span>
                  </div>
                  <p className="hidden truncate text-xs text-white/75 sm:block">{copy.subtitle}</p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              {/* Language Selector (preserves conversation) */}
              <div className="flex items-center gap-1.5 rounded-lg bg-black/20 px-2 py-1">
                <Globe className="h-4 w-4 shrink-0 text-[#9EEAE4]" strokeWidth={1.9} aria-hidden="true" />
                <div role="group" aria-label="Select AI language" className="inline-flex gap-0.5">
                  {(['en', 'hi', 'kn'] as AILanguage[]).map((langKey) => {
                    const active = language === langKey;
                    return (
                      <button
                        key={langKey}
                        type="button"
                        onClick={() => setLanguage(langKey)}
                        className={`rounded px-2 py-1 text-xs font-semibold cursor-pointer transition sm:py-0.5 ${
                          active ? 'bg-white text-[#102B46]' : 'text-white/85 hover:text-white'
                        }`}
                      >
                        {LANGUAGE_LABELS[langKey].short}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleNewChat}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white cursor-pointer transition hover:bg-white/20"
              >
                <MessageSquarePlus className="h-4 w-4 shrink-0 text-[#9EEAE4]" strokeWidth={1.9} />
                <span>{copy.newChat}</span>
              </button>

              {messages.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearConversation}
                  aria-label={copy.clearConversation}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/20 bg-transparent px-2 text-xs font-medium text-white/90 cursor-pointer transition hover:bg-white/15 sm:px-2.5"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">{copy.clearConversation}</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Manual City/Locality Search & Optional GPS Location Bar */}
        <div className="shrink-0 border-b border-[#CFE0EB] bg-[#EDF5FA] px-3 py-2 sm:px-5 sm:py-2.5">
          <div className="flex items-center gap-1.5 sm:justify-between sm:gap-2">
            <form onSubmit={handleManualLocalitySubmit} className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2">
              <div className="relative min-w-0 flex-1">
                <MapPin
                  className="pointer-events-none absolute left-3 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#0D9B91]"
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                <input
                  type="text"
                  list="smart-clinic-localities"
                  value={manualLocality}
                  onChange={(e) => setManualLocality(e.target.value)}
                  placeholder={copy.manualLocationPlaceholder}
                  aria-label="Manual city or locality search"
                  className="sc-input h-9 w-full pl-10 pr-3 text-xs sm:h-8"
                />
                <datalist id="smart-clinic-localities">
                  {BENGALURU_AREAS.map((loc) => (
                    <option key={loc.area} value={loc.area} />
                  ))}
                  <option value="Bengaluru" />
                </datalist>
              </div>
              <button
                type="submit"
                disabled={!manualLocality.trim() || isLoading}
                className="sc-btn sc-btn-secondary sc-btn-sm h-9 shrink-0 px-2.5 sm:h-8 sm:px-3"
              >
                {copy.manualLocationApply}
              </button>
            </form>

            <div className="flex shrink-0 items-center">
              {userLocationLabel ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                  <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                  <span className="hidden sm:inline">{copy.gpsActiveLabel}</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleRequestLocation(true)}
                  disabled={isLocating || isLoading}
                  title={copy.shareLocationCta}
                  aria-label={copy.shareLocationCta}
                  className="sc-btn sc-btn-soft sc-btn-sm h-9 shrink-0 px-2.5 sm:h-8 sm:px-3"
                >
                  {isLocating ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Navigation className="h-3.5 w-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isLocating ? copy.gpsRequesting : copy.shareLocationCta}
                  </span>
                </button>
              )}
            </div>
          </div>

          {activeFilterSummary.length > 0 && (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[#516678]">
              <span className="font-semibold text-[#102B46]">Current search:</span>
              <span>{activeFilterSummary.join(' · ')}</span>
              <button
                type="button"
                onClick={() => setActiveFilters(INITIAL_SEARCH_FILTERS)}
                className="font-semibold text-[#0D9B91] underline cursor-pointer"
              >
                Clear filters
              </button>
            </div>
          )}
        </div>

        {/* Independently Scrollable Conversation Area */}
        <div className="relative min-h-0 flex-1 bg-[linear-gradient(180deg,#F4F9FC_0%,#EDF5FA_60%,rgba(181,224,227,0.28)_100%)]">
          <div
            ref={scrollContainerRef}
            onScroll={handleConversationScroll}
            className="h-full space-y-4 overflow-y-auto overflow-x-hidden overscroll-contain px-3 py-3.5 sm:px-6 sm:py-4"
          >
            {/* Initial Welcome Card */}
            <div className="rounded-xl border border-[#DCE5EE] bg-white p-4 shadow-xs sm:p-5">
              <div className="font-display text-base font-bold text-[#102B46]">
                {copy.welcomeTitle}
              </div>
              <p className="mt-1 text-sm leading-relaxed text-[#516678]">{copy.welcomeBody}</p>

              <div className="mt-3.5 flex flex-wrap gap-2">
                {quickButtons.map((btn) => (
                  <button
                    key={btn.key}
                    type="button"
                    disabled={isLoading || (btn.key === 'nearMe' && isLocating)}
                    onClick={() => handleQuickAction(btn.key)}
                    className="rounded-lg border border-[#C6D4E1] bg-[#F5F8FB] px-3 py-1.5 text-xs font-semibold text-[#102B46] cursor-pointer transition hover:border-[#0D9B91] hover:bg-[#E7F7F5] disabled:opacity-55"
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              <p className="mt-3.5 border-t border-[#EEF3F7] pt-2.5 text-[11px] text-[#6E8294]">
                {copy.privacyNote}
              </p>
            </div>

            {locationNotice && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                {locationNotice}
              </div>
            )}

            {/* Conversation Messages */}
            {messages.map((msg) => {
              if (msg.role === 'user') {
                return (
                  <div key={msg.id} className="flex flex-col items-end">
                    <div className="max-w-[92%] break-words rounded-2xl rounded-br-sm border border-[#BFE8E3] bg-[#E7F7F5] px-3.5 py-2.5 text-sm leading-relaxed text-[#102B46] shadow-xs sm:max-w-[75%] sm:px-4">
                      {msg.text}
                    </div>
                    <span className="mt-1 px-1 text-[11px] text-[#6E8294] tabular-nums">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              }

              const rawMatchedItems = (msg.matchedDoctorIds || [])
                .map((id) => catalogById.get(id))
                .filter((item): item is NonNullable<typeof item> => Boolean(item));
              const sortedMatchedItems = sortDoctorCatalogItems(
                rawMatchedItems,
                cardSortBy,
                msg.appliedFiltersSnapshot
              );

              const alternativeItems = (msg.alternativeDoctorIds || [])
                .map((id) => catalogById.get(id))
                .filter((item): item is NonNullable<typeof item> => Boolean(item));

              return (
                <div key={msg.id} className="space-y-3">
                  <div className="max-w-3xl rounded-2xl rounded-bl-sm border border-[#DCE5EE] bg-white p-4 shadow-xs">
                    {(msg.suggestedSpecialty || msg.usedFallback) && (
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#516678]">
                        <span>
                          {msg.suggestedSpecialty
                            ? `${copy.suggestedSpecialtyLabel}: ${msg.suggestedSpecialty}`
                            : copy.title}
                        </span>
                        {msg.usedFallback && (
                          <span className="font-semibold text-amber-700">{copy.fallbackBadge}</span>
                        )}
                      </div>
                    )}

                    <p className="whitespace-pre-line text-sm leading-relaxed text-[#193247]">
                      {sanitizeAssistantText(msg.text)}
                    </p>

                    {msg.canRetry && msg.retryQuery && (
                      <div
                        role={msg.isError ? 'alert' : undefined}
                        className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-950"
                      >
                        <span>{msg.isError ? copy.requestFailed : copy.retryHint}</span>
                        <button
                          type="button"
                          disabled={isLoading}
                          onClick={() =>
                            void handleSendQuery(
                              msg.retryQuery!,
                              userCoords,
                              userLocationLabel,
                              msg.retryFiltersSnapshot || activeFilters,
                              msg.id
                            )
                          }
                          data-testid="ai-retry-button"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-2.5 py-1 text-xs font-semibold text-[#102B46] cursor-pointer transition hover:border-[#0D9B91] hover:bg-[#E7F7F5] disabled:opacity-55"
                        >
                          <RotateCcw className="h-3.5 w-3.5 text-[#0D9B91]" />
                          {copy.retry}
                        </button>
                      </div>
                    )}

                    <div className="mt-2.5 flex items-center justify-between gap-2">
                      {msg.askForLocation && !userLocationLabel ? (
                        <button
                          type="button"
                          onClick={() => handleRequestLocation(true)}
                          disabled={isLocating}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#E7F7F5] px-3 py-1.5 text-xs font-semibold text-[#102B46] cursor-pointer hover:opacity-90"
                        >
                          <LocateFixed className="h-3.5 w-3.5 text-[#0D9B91]" />
                          {copy.shareLocationCta}
                        </button>
                      ) : (
                        <span />
                      )}
                      <span className="text-[11px] text-[#6E8294] tabular-nums">{msg.timestamp}</span>
                    </div>
                  </div>

                  {/* Emergency Notice */}
                  {msg.isEmergency && (
                    <div className="max-w-3xl rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-950 shadow-xs">
                      <div className="flex items-start gap-2.5">
                        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
                        <div className="space-y-2">
                          <div className="text-sm font-bold text-rose-900">
                            {copy.emergencyTitle}
                          </div>
                          <p className="text-xs leading-relaxed text-rose-900/90">
                            {copy.emergencyBody}
                          </p>
                          <div className="flex flex-wrap gap-2 pt-1">
                            <button
                              type="button"
                              onClick={openEmergencyModal}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-bold text-white cursor-pointer hover:bg-rose-700"
                            >
                              <AlertTriangle className="h-3.5 w-3.5" />
                              {copy.emergencyCta}
                            </button>
                            <a
                              href="tel:112"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                            >
                              <PhoneCall className="h-3.5 w-3.5" />
                              {copy.emergencyHelpline}
                            </a>
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Sort Controls + Doctor Cards */}
                  {sortedMatchedItems.length > 0 && (
                    <div className="space-y-2.5">
                      {sortedMatchedItems.length > 1 && (
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-semibold text-[#516678]">{copy.sortLabel}</span>
                          {(
                            [
                              { id: 'lowest_fee', label: copy.sortLowestFee },
                              { id: 'earliest_slot', label: copy.sortEarliestSlot },
                              ...(userCoords
                                ? [{ id: 'nearest' as const, label: copy.sortNearest }]
                                : []),
                            ] as Array<{ id: SortByOption; label: string }>
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setCardSortBy(opt.id)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer transition ${
                                cardSortBy === opt.id
                                  ? 'bg-[#102B46] text-white'
                                  : 'border border-[#DCE5EE] bg-white text-[#193247] hover:border-[#0D9B91]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid gap-3 md:grid-cols-2">
                        {sortedMatchedItems.map((item) =>
                          renderDoctorCard(item.id, msg.appliedFiltersSnapshot, false)
                        )}
                      </div>
                    </div>
                  )}

                  {/* Labeled Alternative Doctors on No-Match */}
                  {sortedMatchedItems.length === 0 && alternativeItems.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="text-xs font-semibold text-amber-800">
                        {copy.alternativesTitle}
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        {alternativeItems.map((item) => renderDoctorCard(item.id, undefined, true))}
                      </div>
                    </div>
                  )}

                  {/* Empty No-Match Notice */}
                  {msg.intent === 'no_match' &&
                    sortedMatchedItems.length === 0 &&
                    alternativeItems.length === 0 && (
                      <div className="max-w-2xl rounded-xl border border-dashed border-[#C6D4E1] bg-white p-4 text-center">
                        <p className="text-sm font-bold text-[#102B46]">{copy.emptyTitle}</p>
                        <p className="mt-1 text-xs text-[#516678]">{copy.emptyHint}</p>
                        <button
                          type="button"
                          onClick={() => navigate('doctors')}
                          className="sc-btn sc-btn-secondary sc-btn-sm mt-3"
                        >
                          {copy.browseAllDoctors}
                        </button>
                      </div>
                    )}
                </div>
              );
            })}

            {isLoading && (
              <div
                role="status"
                aria-live="polite"
                data-testid="ai-thinking-indicator"
                className="inline-flex items-center gap-2 px-1 py-1 text-xs font-medium text-[#516678]"
              >
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0D9B91]" aria-hidden="true" />
                <span>{copy.thinking}</span>
              </div>
            )}
          </div>

          {/* Jump to Latest Button (appears only when user scrolled up to read older messages) */}
          {showJumpToLatest && (
            <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center">
              <button
                type="button"
                onClick={() => scrollToLatest('smooth')}
                className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-[#C6D4E1] bg-[#102B46] px-3.5 py-1.5 text-xs font-semibold text-white shadow-lg cursor-pointer transition hover:bg-[#173D5D]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
                {copy.jumpToLatest}
              </button>
            </div>
          )}
        </div>

        {/* Fixed Bottom Message & Voice Composer */}
        <div className="shrink-0 border-t border-[#DCE5EE] bg-white p-3 sm:px-5 sm:py-3.5">
          {isListening && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
              <span className="flex items-center gap-2">
                <span className="h-2 w-2 animate-pulse rounded-full bg-rose-600" />
                {copy.listening}
              </span>
              <button
                type="button"
                onClick={stopVoiceCapture}
                className="rounded px-2 py-0.5 text-xs font-bold text-rose-700 underline cursor-pointer"
              >
                {copy.stopListening}
              </button>
            </div>
          )}

          {isTranscribing && (
            <div className="mb-2 flex items-center gap-2 rounded-lg border border-[#DCE5EE] bg-[#F5F8FB] px-3 py-2 text-xs font-medium text-[#193247]">
              <Loader2 className="h-4 w-4 animate-spin text-[#0D9B91]" />
              <span>{copy.transcribing}</span>
            </div>
          )}

          {voiceError && (
            <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>{voiceError}</span>
              <button
                type="button"
                onClick={() => setVoiceError('')}
                aria-label="Dismiss voice notice"
                className="shrink-0 text-amber-800 cursor-pointer hover:text-amber-950"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {voiceCapturedNotice && !isListening && (
            <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-[#E7F7F5] px-3 py-1.5 text-xs font-medium text-[#102B46]">
              <span>{copy.reviewVoiceBanner}</span>
              <button
                type="button"
                onClick={() => {
                  setInput('');
                  setVoiceCapturedNotice(false);
                  inputRef.current?.focus();
                }}
                className="shrink-0 font-bold text-[#0D9B91] underline cursor-pointer"
              >
                {copy.clearText}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void handleSendQuery(input);
            }}
            className="flex items-center gap-2"
          >
            <button
              type="button"
              onClick={handleStartVoiceSearch}
              disabled={isLoading || isTranscribing}
              aria-label={isListening ? copy.stopListening : copy.micTooltip}
              title={isListening ? copy.stopListening : copy.micTooltip}
              className={`flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-semibold cursor-pointer transition ${
                isListening
                  ? 'border-rose-500 bg-rose-600 text-white'
                  : 'border-[#C6D4E1] bg-[#F5F8FB] text-[#102B46] hover:border-[#0D9B91] hover:bg-[#E7F7F5]'
              }`}
            >
              {isListening ? (
                <MicOff className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
              ) : (
                <Mic className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
              )}
              <span className="hidden sm:inline">
                {isListening ? copy.stopListening : ''}
              </span>
            </button>

            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={isLoading}
              placeholder={copy.placeholder}
              aria-label={copy.placeholder}
              className="sc-input h-11 flex-1 text-sm disabled:opacity-60"
            />

            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label={copy.send}
              className="sc-btn sc-btn-primary h-11 px-4 text-sm"
            >
              <Send className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} />
              <span className="hidden sm:inline">{copy.send}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
