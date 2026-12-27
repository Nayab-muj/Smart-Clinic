import { Appointment, Clinic, Doctor } from '../types/clinic';
import { BENGALURU_AREAS } from '../data/seedData';
import {
  clinicPoint,
  dayOffset,
  distanceKm,
  formatShortDate,
  formatSlot24To12,
  slotList,
  todayKey,
  workingDay,
} from './storage';

export type AILanguage = 'en' | 'hi' | 'kn';
export type TimeOfDay = 'morning' | 'afternoon' | 'evening' | '';
export type SortByOption = 'relevance' | 'lowest_fee' | 'earliest_slot' | 'nearest';

export interface SlotEntry {
  time24: string;
  time12: string;
  period: 'morning' | 'afternoon' | 'evening';
}

export interface DateSlotsEntry {
  date: string;
  dayLabel: string;
  slots: SlotEntry[];
}

export interface DoctorCatalogPayload {
  id: string;
  name: string;
  specialty: string;
  gender?: 'Male' | 'Female' | 'Other';
  qualification: string;
  clinicId: string;
  clinicName: string;
  clinicStatus: 'Open' | 'Temporarily Closed';
  clinicType: string;
  hasReceptionist: boolean;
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
  slotsByDate: DateSlotsEntry[];
  distanceKm: number | null;
}

export interface SearchContextFilters {
  specialty: string;
  locality: string;
  maxBudget: number;
  preferredDate: string;
  preferredDateLabel: string;
  preferredTimeOfDay: TimeOfDay;
  preferredGender: 'Female' | 'Male' | '';
  sortBy: SortByOption;
  focusedDoctorId: string;
  shownDoctorIds: string[];
}

export const INITIAL_SEARCH_FILTERS: SearchContextFilters = {
  specialty: '',
  locality: '',
  maxBudget: 0,
  preferredDate: '',
  preferredDateLabel: '',
  preferredTimeOfDay: '',
  preferredGender: '',
  sortBy: 'relevance',
  focusedDoctorId: '',
  shownDoctorIds: [],
};

export interface AIChatSessionState {
  language: AILanguage;
  messages: AIChatMessage[];
  activeFilters: SearchContextFilters;
  cardSortBy: SortByOption;
  input: string;
  manualLocality: string;
  userCoords: { lat: number; lon: number } | null;
  userLocationLabel: string | null;
}

export const INITIAL_AI_CHAT_STATE: AIChatSessionState = {
  language: 'en',
  messages: [],
  activeFilters: INITIAL_SEARCH_FILTERS,
  cardSortBy: 'relevance',
  input: '',
  manualLocality: '',
  userCoords: null,
  userLocationLabel: null,
};

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  language: AILanguage;
  intent?: string;
  suggestedSpecialty?: string;
  detectedLocality?: string;
  askForLocation?: boolean;
  isEmergency?: boolean;
  usedFallback?: boolean;
  fallbackReason?: string;
  canRetry?: boolean;
  retryQuery?: string;
  retryFiltersSnapshot?: SearchContextFilters;
  isError?: boolean;
  matchedDoctorIds?: string[];
  alternativeDoctorIds?: string[];
  unmetCriteria?: string;
  appliedFiltersSnapshot?: Partial<SearchContextFilters>;
}

export const LANGUAGE_LABELS: Record<AILanguage, { native: string; short: string; speechLocale: string }> = {
  en: { native: 'English', short: 'EN', speechLocale: 'en-IN' },
  hi: { native: 'हिन्दी (Hindi)', short: 'हिन्दी', speechLocale: 'hi-IN' },
  kn: { native: 'ಕನ್ನಡ (Kannada)', short: 'ಕನ್ನಡ', speechLocale: 'kn-IN' },
};

export interface AICopySet {
  launcherLabel: string;
  title: string;
  aiIndicator: string;
  subtitle: string;
  minimize: string;
  close: string;
  clearChat: string;
  welcomeTitle: string;
  welcomeBody: string;
  privacyNote: string;
  quickFind: string;
  quickNearMe: string;
  quickBudget: string;
  quickSlots: string;
  quickSpeak: string;
  quickHowItWorks: string;
  placeholder: string;
  send: string;
  thinking: string;
  listening: string;
  transcribing: string;
  reviewVoiceBanner: string;
  clearText: string;
  micTooltip: string;
  stopMicTooltip: string;
  micDenied: string;
  micUnavailable: string;
  micNoSpeech: string;
  gpsActiveLabel: string;
  gpsRequesting: string;
  gpsDenied: string;
  gpsUnavailable: string;
  shareLocationCta: string;
  fallbackBadge: string;
  suggestedSpecialtyLabel: string;
  sortLabel: string;
  sortLowestFee: string;
  sortEarliestSlot: string;
  sortNearest: string;
  availableSlotsLabel: string;
  noSlotsNotice: string;
  viewProfile: string;
  bookAppointment: string;
  alternativesTitle: string;
  emptyTitle: string;
  emptyHint: string;
  browseAllDoctors: string;
  emergencyTitle: string;
  emergencyBody: string;
  emergencyCta: string;
  emergencyHelpline: string;
  experienceSuffix: string;
  feeLabel: string;
  newChat: string;
  clearConversation: string;
  jumpToLatest: string;
  stopListening: string;
  backLabel: string;
  backToWebsite: string;
  retry: string;
  retryHint: string;
  requestFailed: string;
  manualLocationPlaceholder: string;
  manualLocationApply: string;
}

export const AI_COPY: Record<AILanguage, AICopySet> = {
  en: {
    launcherLabel: 'Smart Clinic AI',
    title: 'Smart Clinic AI',
    aiIndicator: 'AI Doctor & Slot Assistant',
    subtitle: 'Natural conversation, specialist discovery, fees & real clinic availability',
    minimize: 'Minimize',
    close: 'Close',
    clearChat: 'Reset',
    welcomeTitle: 'Hello! Welcome to Smart Clinic AI.',
    welcomeBody:
      'Tell me what kind of doctor you are looking for, or describe your concern. I can help you find nearby specialists.',
    privacyNote:
      'Temporary current conversation · Not saved automatically · Appointment history stays separate · Informational help only (not medical advice or diagnosis).',
    quickFind: 'Find a Doctor',
    quickNearMe: 'Search Near Me',
    quickBudget: 'Find Within Budget',
    quickSlots: 'Check Available Slots',
    quickSpeak: 'Speak to Search',
    quickHowItWorks: 'How Smart Clinic Works',
    placeholder: 'Ask me anything about finding a doctor...',
    send: 'Send',
    thinking: 'Finding matches...',
    listening: 'Listening... speak naturally, then edit or send.',
    transcribing: 'Converting speech to text...',
    reviewVoiceBanner: 'Recognized speech — review or edit below before sending:',
    clearText: 'Clear',
    micTooltip: 'Speak to search',
    stopMicTooltip: 'Stop Listening',
    micDenied:
      'Microphone permission was denied. Allow mic access in browser settings or type your message below.',
    micUnavailable:
      'Voice input is unavailable in this browser. Please type your message below.',
    micNoSpeech: 'No speech detected. Try speaking clearly or type below.',
    gpsActiveLabel: 'Nearby location active',
    gpsRequesting: 'Checking location...',
    gpsDenied:
      'Location permission denied. You can type any locality instead (e.g., Indiranagar, Koramangala).',
    gpsUnavailable: 'Location services unavailable. Please type your locality manually.',
    shareLocationCta: 'Use My Location',
    fallbackBadge: 'Local Search Fallback (No Live AI)',
    suggestedSpecialtyLabel: 'Specialty',
    sortLabel: 'Sort:',
    sortLowestFee: 'Lowest fee',
    sortEarliestSlot: 'Earliest available appointment',
    sortNearest: 'Nearest clinic',
    availableSlotsLabel: 'Available date & time',
    noSlotsNotice: 'Check calendar in booking form',
    viewProfile: 'View Profile',
    bookAppointment: 'Book Appointment',
    alternativesTitle: 'Alternative options (different date or nearby locality)',
    emptyTitle: 'No doctors matched all of those criteria',
    emptyHint: 'Try another date, nearby locality (Indiranagar / Koramangala), or browse all doctors.',
    browseAllDoctors: 'Browse All Doctors',
    emergencyTitle: 'Possible Emergency Symptoms',
    emergencyBody:
      'If you or someone nearby has chest pain, severe breathing trouble, heavy bleeding, sudden weakness, or unconsciousness, please seek immediate emergency medical help.',
    emergencyCta: 'Open Emergency Guidance',
    emergencyHelpline: 'Call 112 / 108',
    experienceSuffix: 'exp',
    feeLabel: 'Fee',
    newChat: 'New Chat',
    clearConversation: 'Clear Conversation',
    jumpToLatest: 'Jump to Latest',
    stopListening: 'Stop Listening',
    backLabel: 'Back',
    backToWebsite: 'Back to Website',
    retry: 'Retry',
    retryHint: 'Live AI response could not be completed. Showing local clinic search results below — you can retry anytime.',
    requestFailed: 'Could not complete the AI request. Please try again.',
    manualLocationPlaceholder: 'Filter city or locality (e.g., Indiranagar, Koramangala)...',
    manualLocationApply: 'Set Locality',
  },
  hi: {
    launcherLabel: 'Smart Clinic AI से पूछें',
    title: 'Smart Clinic AI',
    aiIndicator: 'AI सहायक',
    subtitle: 'डॉक्टर खोजें, फ़ीस और स्लॉट देखें',
    minimize: 'छोटा करें',
    close: 'बंद करें',
    clearChat: 'रीसेट',
    welcomeTitle: 'नमस्ते! Smart Clinic AI में आपका स्वागत है।',
    welcomeBody:
      'बताएं कि आप किस तरह के डॉक्टर ढूंढ रहे हैं, या अपनी स्वास्थ्य समस्या लिखें। मैं आस-पास के सही विशेषज्ञ खोजने में मदद कर सकता हूँ।',
    privacyNote:
      'अस्थायी सत्र चैट · अपने-आप सहेजी नहीं जाती · केवल जानकारी के लिए (कोई चिकित्सा निदान नहीं)।',
    quickFind: 'डॉक्टर खोजें',
    quickNearMe: 'मेरे पास खोजें',
    quickBudget: 'बजट में खोजें',
    quickSlots: 'उपलब्ध स्लॉट देखें',
    quickSpeak: 'बोलकर खोजें',
    quickHowItWorks: 'Smart Clinic कैसे काम करता है',
    placeholder: 'डॉक्टर खोजने के बारे में कुछ भी पूछें...',
    send: 'भेजें',
    thinking: 'खोज रहे हैं...',
    listening: 'सुन रहा हूँ... बोलें, फिर भेजने से पहले जांचें।',
    transcribing: 'आवाज़ को टेक्स्ट में बदला जा रहा है...',
    reviewVoiceBanner: 'आवाज़ पहचानी गई — भेजने से पहले जांचें या बदलें:',
    clearText: 'साफ़ करें',
    micTooltip: 'बोलकर खोजें',
    stopMicTooltip: 'रोकें',
    micDenied:
      'माइक्रोफ़ोन की अनुमति नहीं मिली। ब्राउज़र सेटिंग से अनुमति दें या नीचे टाइप करें।',
    micUnavailable:
      'इस ब्राउज़र में वॉइस इनपुट उपलब्ध नहीं है। कृपया नीचे टाइप करें।',
    micNoSpeech: 'कोई आवाज़ नहीं मिली। फिर बोलें या नीचे लिखें।',
    gpsActiveLabel: 'आस-पास की लोकेशन सक्रिय',
    gpsRequesting: 'लोकेशन देखी जा रही है...',
    gpsDenied:
      'लोकेशन अनुमति अस्वीकृत हुई। आप इलाका टाइप कर सकते हैं (जैसे Indiranagar, Koramangala)।',
    gpsUnavailable: 'लोकेशन सेवा उपलब्ध नहीं है। कृपया इलाका स्वयं लिखें।',
    shareLocationCta: 'मेरी लोकेशन उपयोग करें',
    fallbackBadge: 'डेमो फ़ॉलबैक',
    suggestedSpecialtyLabel: 'विशेषज्ञता',
    sortLabel: 'क्रम:',
    sortLowestFee: 'कम फ़ीस',
    sortEarliestSlot: 'जल्द स्लॉट',
    sortNearest: 'नजदीकी क्लीनिक',
    availableSlotsLabel: 'उपलब्ध तारीख और समय',
    noSlotsNotice: 'बुकिंग फॉर्म में कैलेंडर देखें',
    viewProfile: 'प्रोफ़ाइल देखें',
    bookAppointment: 'अपॉइंटमेंट बुक करें',
    alternativesTitle: 'वैकल्पिक सुझाव (अन्य तारीख या नजदीकी इलाका)',
    emptyTitle: 'सभी शर्तों से मेल खाने वाले डॉक्टर नहीं मिले',
    emptyHint: 'कोई अन्य तारीख, नजदीकी इलाका (Indiranagar / Koramangala) आज़माएं या सभी डॉक्टर देखें।',
    browseAllDoctors: 'सभी डॉक्टर देखें',
    emergencyTitle: 'संभावित आपातकालीन लक्षण',
    emergencyBody:
      'सीने में दर्द, सांस लेने में गंभीर दिक्कत, भारी रक्तस्राव या बेहोशी होने पर तुरंत आपातकालीन चिकित्सा सहायता लें।',
    emergencyCta: 'आपातकालीन सहायता खोलें',
    emergencyHelpline: '112 / 108 पर कॉल करें',
    experienceSuffix: 'अनुभव',
    feeLabel: 'फ़ीस',
    newChat: 'नई चैट',
    clearConversation: 'बातचीत साफ़ करें',
    jumpToLatest: 'नवीनतम पर जाएं',
    stopListening: 'सुनना बंद करें',
    backLabel: 'वापस',
    backToWebsite: 'वेबसाइट पर वापस जाएं',
    retry: 'पुनः प्रयास करें',
    retryHint: 'लाइव AI उत्तर पूरा नहीं हो सका। नीचे स्थानीय क्लीनिक परिणाम दिखाए जा रहे हैं — आप फिर से प्रयास कर सकते हैं।',
    requestFailed: 'AI अनुरोध पूरा नहीं हो सका। कृपया पुनः प्रयास करें।',
    manualLocationPlaceholder: 'शहर या इलाका लिखें (जैसे Indiranagar, Koramangala)...',
    manualLocationApply: 'इलाका चुनें',
  },
  kn: {
    launcherLabel: 'Smart Clinic AI ಕೇಳಿ',
    title: 'Smart Clinic AI',
    aiIndicator: 'AI ಸಹಾಯಕ',
    subtitle: 'ವೈದ್ಯರು, ಶುಲ್ಕ ಮತ್ತು ಸಮಯ ಹುಡುಕಿ',
    minimize: 'ಚಿಕ್ಕದು ಮಾಡಿ',
    close: 'ಮುಚ್ಚಿ',
    clearChat: 'ಮರುಹೊಂದಿಸಿ',
    welcomeTitle: 'ನಮಸ್ಕಾರ! Smart Clinic AI ಗೆ ಸ್ವಾಗತ.',
    welcomeBody:
      'ನೀವು ಯಾವ ರೀತಿಯ ವೈದ್ಯರನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ ಎಂದು ತಿಳಿಸಿ, ಅಥವಾ ನಿಮ್ಮ ಆರೋಗ್ಯ ಸಮಸ್ಯೆಯನ್ನು ವಿವರಿಸಿ. ಹತ್ತಿರದ ತಜ್ಞರನ್ನು ಹುಡುಕಲು ನಾನು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ.',
    privacyNote:
      'ತಾತ್ಕಾಲಿಕ ಸೆಷನ್ ಚಾಟ್ · ಸ್ವಯಂಚಾಲಿತವಾಗಿ ಉಳಿಸಲಾಗುವುದಿಲ್ಲ · ಮಾಹಿತಿ ಸಹಾಯ ಮಾತ್ರ (ರೋಗನಿರ್ಣಯವಲ್ಲ).',
    quickFind: 'ವೈದ್ಯರನ್ನು ಹುಡುಕಿ',
    quickNearMe: 'ನನ್ನ ಹತ್ತಿರ ಹುಡುಕಿ',
    quickBudget: 'ಬಜೆಟ್ ಒಳಗೆ ಹುಡುಕಿ',
    quickSlots: 'ಲಭ್ಯವಿರುವ ಸ್ಲಾಟ್ ನೋಡಿ',
    quickSpeak: 'ಮಾತನಾಡಿ ಹುಡುಕಿ',
    quickHowItWorks: 'Smart Clinic ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    placeholder: 'ವೈದ್ಯರನ್ನು ಹುಡುಕುವ ಬಗ್ಗೆ ಏನನ್ನಾದರೂ ಕೇಳಿ...',
    send: 'ಕಳುಹಿಸಿ',
    thinking: 'ಹುಡುಕುತ್ತಿದೆ...',
    listening: 'ಕೇಳಿಸಿಕೊಳ್ಳಲಾಗುತ್ತಿದೆ... ಮಾತನಾಡಿ, ನಂತರ ಕಳುಹಿಸುವ ಮೊದಲು ಪರಿಶೀಲಿಸಿ.',
    transcribing: 'ಧ್ವನಿಯನ್ನು ಪಠ್ಯಕ್ಕೆ ಪರಿವರ್ತಿಸಲಾಗುತ್ತಿದೆ...',
    reviewVoiceBanner: 'ಧ್ವನಿ ಗುರುತಿಸಲಾಗಿದೆ — ಕಳುಹಿಸುವ ಮೊದಲು ಕೆಳಗೆ ಪರಿಶೀಲಿಸಿ:',
    clearText: 'ತೆರವುಗೊಳಿಸಿ',
    micTooltip: 'ಮಾತನಾಡಿ ಹುಡುಕಿ',
    stopMicTooltip: 'ನಿಲ್ಲಿಸಿ',
    micDenied:
      'ಮೈಕ್ರೊಫೋನ್ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ಬ್ರೌಸರ್ ಸೆಟ್ಟಿಂಗ್‌ನಲ್ಲಿ ಅನುಮತಿ ನೀಡಿ ಅಥವಾ ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    micUnavailable:
      'ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಧ್ವನಿ ಇನ್‌ಪುಟ್ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಕೆಳಗೆ ಟೈಪ್ ಮಾಡಿ.',
    micNoSpeech: 'ಯಾವುದೇ ಧ್ವನಿ ಕೇಳಿಸಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಟೈಪ್ ಮಾಡಿ.',
    gpsActiveLabel: 'ಹತ್ತಿರದ ಸ್ಥಳ ಸಕ್ರಿಯವಾಗಿದೆ',
    gpsRequesting: 'ಸ್ಥಳವನ್ನು ಪರಿಶೀಲಿಸಲಾಗುತ್ತಿದೆ...',
    gpsDenied:
      'ಸ್ಥಳ ಅನುಮತಿ ನಿರಾಕರಿಸಲಾಗಿದೆ. ನೀವು ಪ್ರದೇಶವನ್ನು ಟೈಪ್ ಮಾಡಬಹುದು (ಉದಾ: Indiranagar, Koramangala).',
    gpsUnavailable: 'ಸ್ಥಳ ಸೇವೆ ಲಭ್ಯವಿಲ್ಲ. ದಯವಿಟ್ಟು ಪ್ರದೇಶವನ್ನು ನೀವೇ ಟೈಪ್ ಮಾಡಿ.',
    shareLocationCta: 'ನನ್ನ ಸ್ಥಳ ಬಳಸಿ',
    fallbackBadge: 'ಡೆಮೋ ಫಾಲ್‌ಬ್ಯಾಕ್',
    suggestedSpecialtyLabel: 'ತಜ್ಞತೆ',
    sortLabel: 'ವಿಂಗಡಿಸಿ:',
    sortLowestFee: 'ಕಡಿಮೆ ಶುಲ್ಕ',
    sortEarliestSlot: 'ಮೊದಲ ಸಮಯ',
    sortNearest: 'ಹತ್ತಿರದ ಕ್ಲಿನಿಕ್',
    availableSlotsLabel: 'ಲಭ್ಯವಿರುವ ದಿನಾಂಕ ಮತ್ತು ಸಮಯ',
    noSlotsNotice: 'ಬುಕಿಂಗ್ ಫಾರ್ಮ್‌ನಲ್ಲಿ ಕ್ಯಾಲೆಂಡರ್ ನೋಡಿ',
    viewProfile: 'ಪ್ರೊಫೈಲ್ ನೋಡಿ',
    bookAppointment: 'ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ',
    alternativesTitle: 'ಪರ್ಯಾಯ ಆಯ್ಕೆಗಳು (ಬೇರೆ ದಿನಾಂಕ ಅಥವಾ ಹತ್ತಿರದ ಪ್ರದೇಶ)',
    emptyTitle: 'ಈ ಎಲ್ಲಾ ಷರತ್ತುಗಳಿಗೆ ಹೊಂದಾಣಿಕೆಯ ವೈದ್ಯರು ಸಿಗಲಿಲ್ಲ',
    emptyHint: 'ದಯವಿಟ್ಟು ಬೇರೆ ದಿನಾಂಕ, ಹತ್ತಿರದ ಪ್ರದೇಶ (Indiranagar / Koramangala) ಪ್ರಯತ್ನಿಸಿ ಅಥವಾ ಎಲ್ಲಾ ವೈದ್ಯರನ್ನು ನೋಡಿ.',
    browseAllDoctors: 'ಎಲ್ಲಾ ವೈದ್ಯರನ್ನು ನೋಡಿ',
    emergencyTitle: 'ಸಂಭಾವ್ಯ ತುರ್ತು ಲಕ್ಷಣಗಳು',
    emergencyBody:
      'ಎದೆ ನೋವು, ಉಸಿರಾಟದ ತೀವ್ರ ತೊಂದರೆ, ಅತಿಯಾದ ರಕ್ತಸ್ರಾವ ಅಥವಾ ಪ್ರಜ್ಞಾಹೀನತೆ ಇದ್ದರೆ ತಕ್ಷಣ ತುರ್ತು ವೈದ್ಯಕೀಯ ಸಹಾಯ ಪಡೆಯಿರಿ.',
    emergencyCta: 'ತುರ್ತು ಮಾರ್ಗದರ್ಶನ ತೆರೆಯಿರಿ',
    emergencyHelpline: '112 / 108 ಗೆ ಕರೆ ಮಾಡಿ',
    experienceSuffix: 'ಅನುಭವ',
    feeLabel: 'ಶುಲ್ಕ',
    newChat: 'ಹೊಸ ಚಾಟ್',
    clearConversation: 'ಸಂಭಾಷಣೆ ತೆರವುಗೊಳಿಸಿ',
    jumpToLatest: 'ಇತ್ತೀಚಿನದಕ್ಕೆ ಹೋಗಿ',
    stopListening: 'ಕೇಳುವುದನ್ನು ನಿಲ್ಲಿಸಿ',
    backLabel: 'ಹಿಂದೆ',
    backToWebsite: 'ವೆಬ್‌ಸೈಟ್‌ಗೆ ಹಿಂತಿರುಗಿ',
    retry: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
    retryHint: 'ಲೈವ್ AI ಪ್ರತಿಕ್ರಿಯೆ ಪೂರ್ಣಗೊಳ್ಳಲಿಲ್ಲ. ಕೆಳಗೆ ಸ್ಥಳೀಯ ಕ್ಲಿನಿಕ್ ಫಲಿತಾಂಶಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ — ನೀವು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಬಹುದು.',
    requestFailed: 'AI ವಿನಂತಿಯನ್ನು ಪೂರ್ಣಗೊಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    manualLocationPlaceholder: 'ನಗರ ಅಥವಾ ಪ್ರದೇಶ ನಮೂದಿಸಿ (ಉದಾ: Indiranagar, Koramangala)...',
    manualLocationApply: 'ಪ್ರದೇಶ ಹೊಂದಿಸಿ',
  },
};

export function parseFeeNumber(feeText?: string): number {
  const digits = String(feeText || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

export function classifySlotPeriod(hhmm: string): 'morning' | 'afternoon' | 'evening' {
  const [hStr] = hhmm.split(':');
  const h = parseInt(hStr, 10) || 0;
  if (h < 12) return 'morning';
  if (h < 16) return 'afternoon';
  return 'evening';
}

function isSlotPastToday(dateIso: string, hhmm: string): boolean {
  if (dateIso !== todayKey()) return false;
  const [hStr, mStr] = hhmm.split(':');
  const now = new Date();
  return (parseInt(hStr, 10) || 0) * 60 + (parseInt(mStr, 10) || 0) <= now.getHours() * 60 + now.getMinutes();
}

export function getDoctorSlotsByDate(
  doctor: Doctor,
  clinic: Clinic,
  appointments: Appointment[],
  horizonDays = 7
): DateSlotsEntry[] {
  if (clinic.status === 'Temporarily Closed') return [];

  const result: DateSlotsEntry[] = [];
  const baseSlots = slotList(doctor.hours);
  const startDay = doctor.today ? 0 : 1;

  for (let offset = startDay; offset <= horizonDays; offset += 1) {
    const dateKey = offset === 0 ? todayKey() : dayOffset(offset);
    if (!workingDay(doctor.days, dateKey)) continue;

    const bookedTimes = new Set(
      appointments
        .filter((a) => a.doctorId === doctor.id && a.date === dateKey && a.status !== 'Cancelled')
        .map((a) => a.time)
    );

    const openSlots: SlotEntry[] = [];
    for (const slot of baseSlots) {
      if (bookedTimes.has(slot) || isSlotPastToday(dateKey, slot)) continue;
      openSlots.push({
        time24: slot,
        time12: formatSlot24To12(slot),
        period: classifySlotPeriod(slot),
      });
    }

    if (openSlots.length > 0) {
      const dayLabel = offset === 0 ? 'Today' : offset === 1 ? 'Tomorrow' : formatShortDate(dateKey);
      result.push({
        date: dateKey,
        dayLabel,
        slots: openSlots,
      });
    }
  }

  return result;
}

export function getMatchingSlotForDoctor(
  item: DoctorCatalogPayload,
  filters?: Partial<SearchContextFilters>
): { date: string; dayLabel: string; time24: string; time12: string } | null {
  for (const dayEntry of item.slotsByDate) {
    if (filters?.preferredDate && dayEntry.date !== filters.preferredDate) continue;
    for (const s of dayEntry.slots) {
      if (filters?.preferredTimeOfDay && s.period !== filters.preferredTimeOfDay) continue;
      return {
        date: dayEntry.date,
        dayLabel: dayEntry.dayLabel,
        time24: s.time24,
        time12: s.time12,
      };
    }
  }
  const firstDay = item.slotsByDate[0];
  const firstSlot = firstDay?.slots[0];
  if (!firstDay || !firstSlot) return null;
  return {
    date: firstDay.date,
    dayLabel: firstDay.dayLabel,
    time24: firstSlot.time24,
    time12: firstSlot.time12,
  };
}

export function getDoctorMatchingSlotBadges(
  item: DoctorCatalogPayload,
  filters?: Partial<SearchContextFilters>,
  limit = 3
): Array<{ date: string; dayLabel: string; time24: string; time12: string }> {
  const out: Array<{ date: string; dayLabel: string; time24: string; time12: string }> = [];
  for (const dayEntry of item.slotsByDate) {
    if (filters?.preferredDate && dayEntry.date !== filters.preferredDate) continue;
    for (const s of dayEntry.slots) {
      if (filters?.preferredTimeOfDay && s.period !== filters.preferredTimeOfDay) continue;
      out.push({
        date: dayEntry.date,
        dayLabel: dayEntry.dayLabel,
        time24: s.time24,
        time12: s.time12,
      });
      if (out.length >= limit) return out;
    }
  }
  // If no slots matched strict filter, return general upcoming slots
  if (out.length === 0) {
    for (const dayEntry of item.slotsByDate) {
      for (const s of dayEntry.slots) {
        out.push({
          date: dayEntry.date,
          dayLabel: dayEntry.dayLabel,
          time24: s.time24,
          time12: s.time12,
        });
        if (out.length >= limit) return out;
      }
    }
  }
  return out;
}

export function sortDoctorCatalogItems(
  items: DoctorCatalogPayload[],
  sortBy: SortByOption,
  filters?: Partial<SearchContextFilters>
): DoctorCatalogPayload[] {
  const copy = [...items];
  if (sortBy === 'lowest_fee') {
    copy.sort((a, b) => a.feeNum - b.feeNum || Number(b.availableToday) - Number(a.availableToday));
  } else if (sortBy === 'nearest') {
    copy.sort((a, b) => {
      if (a.distanceKm !== null && b.distanceKm !== null && a.distanceKm !== b.distanceKm) {
        return a.distanceKm - b.distanceKm;
      }
      return a.feeNum - b.feeNum;
    });
  } else if (sortBy === 'earliest_slot') {
    copy.sort((a, b) => {
      const sa = getMatchingSlotForDoctor(a, filters);
      const sb = getMatchingSlotForDoctor(b, filters);
      if (!sa && !sb) return a.feeNum - b.feeNum;
      if (!sa) return 1;
      if (!sb) return -1;
      const ka = `${sa.date}T${sa.time24}`;
      const kb = `${sb.date}T${sb.time24}`;
      return ka.localeCompare(kb) || a.feeNum - b.feeNum;
    });
  }
  return copy;
}

export function buildDoctorCatalog(
  doctors: Doctor[],
  clinics: Clinic[],
  appointments: Appointment[],
  userCoords?: { lat: number; lon: number } | null
): DoctorCatalogPayload[] {
  const clinicMap = new Map(clinics.map((c) => [c.id, c]));

  return doctors
    .filter((d) => d.active !== false)
    .map<DoctorCatalogPayload | null>((d) => {
      const clinic = clinicMap.get(d.clinicId);
      if (!clinic || clinic.active === false) return null;

      let dist: number | null = null;
      if (userCoords) {
        const pt = clinicPoint(clinic, BENGALURU_AREAS);
        if (pt) {
          dist = Number(distanceKm(userCoords.lat, userCoords.lon, pt.lat, pt.lon).toFixed(1));
        }
      }

      const slotsByDate = getDoctorSlotsByDate(d, clinic, appointments, 7);
      const nextSlots = slotsByDate
        .flatMap((day) => day.slots.map((s) => `${day.dayLabel} ${s.time12}`))
        .slice(0, 3);

      return {
        id: d.id,
        name: d.name,
        specialty: d.specialty,
        gender: d.gender,
        qualification: d.qualification,
        clinicId: clinic.id,
        clinicName: clinic.name,
        clinicStatus: clinic.status,
        clinicType: clinic.type,
        hasReceptionist: clinic.receptionist,
        area: clinic.area || '',
        city: clinic.city || d.city,
        address: clinic.address,
        experience: d.experience,
        fee: d.fee,
        feeNum: parseFeeNumber(d.fee),
        languages: d.languages,
        days: d.days,
        hours: d.hours,
        availableToday: Boolean(
          clinic.status === 'Open' &&
            slotsByDate.some((entry) => entry.date === todayKey() && entry.slots.length > 0)
        ),
        nextSlots,
        slotsByDate,
        distanceKm: dist,
      };
    })
    .filter((item): item is DoctorCatalogPayload => item !== null);
}

const EMERGENCY_KEYWORDS = [
  'chest pain',
  'heart attack',
  'cant breathe',
  "can't breathe",
  'cannot breathe',
  'breathing difficulty',
  'shortness of breath',
  'severe bleeding',
  'heavy bleeding',
  'unconscious',
  'fainted',
  'stroke',
  'paralysis',
  'seizure',
  'suicid',
  'poison',
  'seene mein dard',
  'sine mein dard',
  'chhati mein dard',
  'chati me dard',
  'saans lene mein dikkat',
  'saans phool',
  'saans nahi',
  'behosh',
  'khoon beh',
  'सीने में दर्द',
  'सांस लेने में',
  'बेहोश',
  'तेज रक्तस्राव',
  'ಎದೆ ನೋವು',
  'ಉಸಿರಾಟದ ತೊಂದರೆ',
  'ಪ್ರಜ್ಞಾಹೀನ',
  'ರಕ್ತಸ್ರಾವ',
];

const SPECIALTY_KEYWORD_RULES: Array<{ specialty: string; keywords: string[] }> = [
  {
    specialty: 'Dermatology',
    keywords: [
      'skin',
      'rash',
      'rashes',
      'acne',
      'pimple',
      'itch',
      'itching',
      'eczema',
      'allergy',
      'hair fall',
      'dandruff',
      'fungal',
      'dermat',
      'twacha',
      'khujli',
      'daane',
      'chamdi',
      'त्वचा',
      'खुजली',
      'रैश',
      'दाने',
      'ಚರ್ಮ',
      'ದದ್ದು',
      'ತುರಿಕೆ',
    ],
  },
  {
    specialty: 'Cardiology',
    keywords: [
      'heart',
      'cardio',
      'bp',
      'blood pressure',
      'palpitation',
      'cholesterol',
      'dil',
      'dhadkan',
      'हृदय',
      'दिल',
      'बीपी',
      'ಹೃದಯ',
      'ರಕ್ತದೊತ್ತಡ',
    ],
  },
  {
    specialty: 'Paediatrics',
    keywords: [
      'child',
      'children',
      'baby',
      'infant',
      'kid',
      'kids',
      'paediatric',
      'pediatric',
      'vaccination',
      'vaccine',
      'baccha',
      'bacche',
      'bacha',
      'बच्चा',
      'बच्चे',
      'शिशु',
      'ಮಗು',
      'ಮಕ್ಕಳ',
    ],
  },
  {
    specialty: 'Orthopaedics',
    keywords: [
      'bone',
      'joint',
      'knee',
      'back pain',
      'spine',
      'fracture',
      'shoulder',
      'sprain',
      'ortho',
      'arthritis',
      'haddi',
      'ghutne',
      'kamar dard',
      'हड्डी',
      'घुटने',
      'कमर दर्द',
      'जोड़ों',
      'ಮೂಳೆ',
      'ಕೀಲು',
      'ಬೆನ್ನು ನೋವು',
      'ಮಂಡಿ',
    ],
  },
  {
    specialty: 'Neurology',
    keywords: [
      'headache',
      'migraine',
      'nerve',
      'neuro',
      'dizzy',
      'vertigo',
      'memory',
      'numbness',
      'tremor',
      'sir dard',
      'sar dard',
      'chakkar',
      'सिरदर्द',
      'चक्कर',
      'माइग्रेन',
      'ತಲೆನೋವು',
      'ನರ',
      'ತಲೆಸುತ್ತು',
    ],
  },
  {
    specialty: 'ENT',
    keywords: [
      'ear',
      'nose',
      'throat',
      'sinus',
      'tonsil',
      'ent',
      'hearing',
      'sore throat',
      'kaan',
      'naak',
      'gala',
      'gale mein',
      'कान',
      'नाक',
      'गला',
      'ಗಂಟಲು',
      'ಕಿವಿ',
      'ಮೂಗು',
    ],
  },
  {
    specialty: 'Gynaecology',
    keywords: [
      'gynae',
      'gynec',
      'women',
      'pregnancy',
      'pregnant',
      'period',
      'pcos',
      'prenatal',
      'mahila',
      'stri',
      'महिला',
      'गर्भावस्था',
      'ಮಹಿಳಾ',
      'ಗರ್ಭಧಾರಣೆ',
    ],
  },
  {
    specialty: 'Ophthalmology',
    keywords: [
      'eye',
      'eyes',
      'vision',
      'blurry',
      'glasses',
      'cataract',
      'ophthal',
      'aankh',
      'aankhon',
      'nazar',
      'आँख',
      'आंख',
      'दृष्टि',
      'ಕಣ್ಣು',
      'ದೃಷ್ಟಿ',
    ],
  },
  {
    specialty: 'Psychiatry',
    keywords: [
      'stress',
      'anxiety',
      'sleep',
      'insomnia',
      'depression',
      'mental',
      'panic',
      'psych',
      'tension',
      'neend',
      'ghabrahat',
      'तनाव',
      'नींद',
      'चिंता',
      'ಮಾನಸಿಕ',
      'ನಿದ್ರೆ',
      'ಒತ್ತಡ',
    ],
  },
  {
    specialty: 'Dental Care',
    keywords: [
      'tooth',
      'teeth',
      'dental',
      'dentist',
      'gum',
      'cavity',
      'root canal',
      'daant',
      'dant',
      'masoode',
      'दांत',
      'दाँत',
      'ಹಲ್ಲು',
      'ದಂತ',
    ],
  },
  {
    specialty: 'Urology',
    keywords: [
      'kidney',
      'urine',
      'urinary',
      'urology',
      'bladder',
      'stone',
      'peshab',
      'gurde',
      'किडनी',
      'पेशाब',
      'ಮೂತ್ರಪಿಂಡ',
      'ಮೂತ್ರ',
    ],
  },
  {
    specialty: 'Pulmonology',
    keywords: [
      'asthma',
      'lung',
      'lungs',
      'wheezing',
      'chronic cough',
      'pulmon',
      'khansi',
      'dama',
      'फेफड़े',
      'खांसी',
      'दमा',
      'ಶ್ವಾಸಕೋಶ',
      'ಕೆಮ್ಮು',
      'ಅಸ್ತಮಾ',
    ],
  },
  {
    specialty: 'General Medicine',
    keywords: [
      'fever',
      'cold',
      'cough',
      'flu',
      'viral',
      'weakness',
      'stomach',
      'acidity',
      'diabetes',
      'thyroid',
      'checkup',
      'general',
      'physician',
      'family',
      'bukhar',
      'zukham',
      'pet dard',
      'बुखार',
      'सर्दी',
      'जुकाम',
      'पेट दर्द',
      'ಜ್ವರ',
      'ಶೀತ',
      'ಹೊಟ್ಟೆ ನೋವು',
    ],
  },
];

const LOCALITY_ALIASES: Array<{ canonical: string; patterns: string[] }> = [
  { canonical: 'Indiranagar', patterns: ['indiranagar', 'indira nagar', 'इंदिरानगर', 'ಇಂದಿರಾನಗರ'] },
  { canonical: 'Koramangala', patterns: ['koramangala', 'kormangala', 'कोरमंगला', 'ಕೋರಮಂಗಲ'] },
  { canonical: 'MG Road', patterns: ['mg road', 'm.g. road', 'एमजी रोड', 'ಎಂಜಿ ರೋಡ್'] },
  { canonical: 'Whitefield', patterns: ['whitefield', 'व्हाइटफील्ड', 'ವೈಟ್‌ಫೀಲ್ಡ್'] },
  { canonical: 'Jayanagar', patterns: ['jayanagar', 'जयनगर', 'ಜಯನಗರ'] },
  { canonical: 'HSR Layout', patterns: ['hsr', 'hsr layout', 'एचएसआर'] },
  { canonical: 'Malleshwaram', patterns: ['malleshwaram', 'malleswaram', 'मल्लेश्वरम', 'ಮಲ್ಲೇಶ್ವರಂ'] },
  { canonical: 'Electronic City', patterns: ['electronic city', 'e-city', 'इलेक्ट्रॉनिक सिटी'] },
  { canonical: 'Banaswadi', patterns: ['banaswadi', 'बनसवाड़ी', 'ಬಾಣಸವಾಡಿ'] },
  { canonical: 'JP Nagar', patterns: ['jp nagar', 'j p nagar', 'जेपी नगर', 'ಜೆಪಿ ನಗರ'] },
  { canonical: 'Bengaluru', patterns: ['bengaluru', 'bangalore', 'blr', 'बेंगलुरु', 'बैंगलोर', 'ಬೆಂಗಳೂರು'] },
];

const EXTERNAL_CITY_CHECK = [
  'mumbai',
  'delhi',
  'new delhi',
  'hyderabad',
  'chennai',
  'pune',
  'kolkata',
  'jaipur',
  'ahmedabad',
  'lucknow',
  'mysore',
  'mysuru',
  'मुंबई',
  'दिल्ली',
  'ಮುಂಬೈ',
  'ದೆಹಲಿ',
];

function nextWeekdayIso(targetDayIndex: number): string {
  const now = new Date();
  const cur = now.getDay();
  let delta = (targetDayIndex - cur + 7) % 7;
  if (delta === 0) delta = 0; // today if same day, or user asked weekday
  return delta === 0 ? todayKey() : dayOffset(delta);
}

function extractDatePreference(text: string): { date: string; label: string } | null {
  const lower = text.toLowerCase();
  if (/\b(today|aaj|आज|ಇಂದು)\b/i.test(lower)) {
    return { date: todayKey(), label: 'Today' };
  }
  if (/\b(tomorrow|kal|tmrw|कल|ನಾಳೆ)\b/i.test(lower)) {
    return { date: dayOffset(1), label: 'Tomorrow' };
  }
  const weekdays: Array<{ idx: number; label: string; regex: RegExp }> = [
    { idx: 0, label: 'Sunday', regex: /\b(sunday|ravivar|रविवार|ಭಾನುವಾರ)\b/i },
    { idx: 1, label: 'Monday', regex: /\b(monday|somvar|सोमवार|ಸೋಮವಾರ)\b/i },
    { idx: 2, label: 'Tuesday', regex: /\b(tuesday|mangalvar|मंगलवार|ಮಂಗಳವಾರ)\b/i },
    { idx: 3, label: 'Wednesday', regex: /\b(wednesday|budhvar|बुधवार|ಬುಧವಾರ)\b/i },
    { idx: 4, label: 'Thursday', regex: /\b(thursday|guruvar|गुरुवार|ಗುರುವಾರ)\b/i },
    { idx: 5, label: 'Friday', regex: /\b(friday|shukravar|शुक्रवार|ಶುಕ್ರವಾರ)\b/i },
    { idx: 6, label: 'Saturday', regex: /\b(saturday|shanivar|शनिवार|ಶನಿವಾರ)\b/i },
  ];
  for (const w of weekdays) {
    if (w.regex.test(lower)) {
      const iso = nextWeekdayIso(w.idx);
      return { date: iso, label: w.label };
    }
  }
  return null;
}

function extractTimeOfDay(text: string): TimeOfDay {
  const lower = text.toLowerCase();
  if (/\b(morning|subah|am|सुबह|ಬೆಳಿಗ್ಗೆ)\b/i.test(lower)) return 'morning';
  if (/\b(afternoon|dopahar|दोपहर|ಮಧ್ಯಾಹ್ನ)\b/i.test(lower)) return 'afternoon';
  if (/\b(evening|shaam|sham|night|शाम|ಸಂಜೆ)\b/i.test(lower)) return 'evening';
  return '';
}

function extractGenderPreference(text: string): 'Female' | 'Male' | '' {
  const lower = text.toLowerCase();
  if (/\b(female|lady|woman|women|mahila|महिला|ಮಹಿಳಾ)\b/i.test(lower)) return 'Female';
  if (/\b(male|man|men|purush|पुरुष)\b/i.test(lower)) return 'Male';
  return '';
}

function extractBudget(text: string): number {
  const lower = text.toLowerCase();
  const patterns = [
    /(?:under|below|less than|within|max|upto|up to|<=|<|budget)\s*(?:₹|rs\.?|inr|rupees|rupaye)?\s*(\d{2,5})/i,
    /(?:₹|rs\.?|inr)?\s*(\d{2,5})\s*(?:rupees|rupaye|rs|inr)?\s*(?:tak|ke andar|ke under|se kam|or less|max|below|under|olage|(?:ka\s+)?budget|mein|wala)/i,
  ];
  for (const pat of patterns) {
    const match = lower.match(pat);
    if (match?.[1]) {
      return Number(match[1]);
    }
  }
  // Bare numbers like "Indiranagar, budget 700" or "under 700"
  const budgetWordMatch = lower.match(/(?:budget|fee|fees)\s*(?:is|of|:)?\s*(?:₹|rs\.?)?\s*(\d{3,4})/i);
  if (budgetWordMatch?.[1]) return Number(budgetWordMatch[1]);
  return 0;
}

function detectLocality(
  text: string,
  catalog: DoctorCatalogPayload[]
): { locality: string; isExternalCity: boolean } {
  const lower = text.toLowerCase();

  for (const alias of LOCALITY_ALIASES) {
    if (alias.patterns.some((p) => lower.includes(p))) {
      return { locality: alias.canonical, isExternalCity: false };
    }
  }

  for (const doc of catalog) {
    const area = doc.area.trim();
    const city = doc.city.trim();
    if (area && lower.includes(area.toLowerCase())) {
      return { locality: area, isExternalCity: false };
    }
    if (city && lower.includes(city.toLowerCase())) {
      return { locality: city, isExternalCity: false };
    }
  }

  for (const ext of EXTERNAL_CITY_CHECK) {
    if (lower.includes(ext)) {
      return {
        locality: ext.charAt(0).toUpperCase() + ext.slice(1),
        isExternalCity: true,
      };
    }
  }

  return { locality: '', isExternalCity: false };
}

function detectSpecialty(text: string, catalog: DoctorCatalogPayload[]): string {
  const lower = text.toLowerCase();
  const uniqueSpecialties = Array.from(new Set(catalog.map((d) => d.specialty)));

  for (const spec of uniqueSpecialties) {
    if (lower.includes(spec.toLowerCase())) return spec;
  }

  for (const rule of SPECIALTY_KEYWORD_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      if (
        rule.specialty === 'General Medicine' &&
        !uniqueSpecialties.includes('General Medicine') &&
        uniqueSpecialties.includes('Family Medicine')
      ) {
        return 'Family Medicine';
      }
      return rule.specialty;
    }
  }

  return '';
}

function isPureGreeting(text: string): boolean {
  const clean = text
    .trim()
    .toLowerCase()
    .replace(/[!?.,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return /^(hi|hello|hey|namaste|namaskara|namaskar|hii|helo|good morning|good afternoon|good evening|hello kaise ho|kaise ho|kya haal|how are you|hello there|hi there|नमस्ते|हैलो|ನಮಸ್ಕಾರ)$/i.test(
    clean
  );
}

function isHowItWorksQuery(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /how (does )?smart clinic work|how (to|do i) book|smart clinic kaise kaam|kaise book|clinic workflow|appointment slip|how it works|ಹೇಗೆ ಕೆಲಸ/.test(
      lower
    )
  );
}

function isFaqLocationsOrFees(text: string): 'fees' | 'locations' | null {
  const lower = text.toLowerCase();
  if (/what are (the )?(consultation )?fees|fee range|how much (are )?fees|fees kitni|ಶುಲ್ಕ ಎಷ್ಟು/.test(lower) && !detectSpecialty(text, [])) {
    return 'fees';
  }
  if (/where are (the )?clinics|clinic locations|which areas|clinics kahan|कौन से इलाके|ಎಲ್ಲಿವೆ/.test(lower)) {
    return 'locations';
  }
  return null;
}

function isHinglishText(text: string): boolean {
  return /\b(kaise|kaisa|kaisi|haal|hoon|hun|hai|hain|chahiye|mujhe|mera|mere|meri|aap|aapko|kis|kya|kal|aaj|shaam|subah|dopahar|dhoondh|dikhao|dikha|wala|wali|kam|jyada|zyada|bilkul|aur|mein|se|tak|nahi|kaun|kahan|kitni|kitna|batao|bataiye|madad|theek|shukriya|dhanyawad|namaste)\b/i.test(
    text
  );
}

export interface FriendlyFallbackResult {
  reply: string;
  intent: string;
  updatedFilters: SearchContextFilters;
  askForLocation: boolean;
  isEmergency: boolean;
  matchedDoctorIds: string[];
  alternativeDoctorIds: string[];
  unmetCriteria: string;
  usedFallback: boolean;
  fallbackReason?: string;
}

export function runFriendlyFallbackSearch(params: {
  query: string;
  language: AILanguage;
  catalog: DoctorCatalogPayload[];
  activeFilters: SearchContextFilters;
  userLocationLabel?: string | null;
  fallbackReason?: string;
  priorAssistantReplies?: string[];
}): FriendlyFallbackResult {
  const {
    query,
    language,
    catalog,
    activeFilters,
    userLocationLabel,
    fallbackReason,
    priorAssistantReplies = [],
  } = params;
  const lower = query.toLowerCase();
  const hinglish = isHinglishText(query) && language !== 'kn';
  const pickFresh = (options: string[]) =>
    options.find((opt) => !priorAssistantReplies.some((prev) => prev.trim() === opt.trim())) ||
    options[priorAssistantReplies.length % options.length];

  // 1. Emergency check first
  if (EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw))) {
    const reply =
      language === 'hi'
        ? 'आपके बताए लक्षण गंभीर हो सकते हैं। कृपया ऑनलाइन स्लॉट का इंतज़ार न करें—तुरंत 112 या 108 पर कॉल करें या नजदीकी आपातकालीन अस्पताल जाएं।'
        : language === 'kn'
          ? 'ನೀವು ತಿಳಿಸಿದ ಲಕ್ಷಣಗಳು ತುರ್ತು ಸ್ಥಿತಿಯಾಗಿರಬಹುದು. ದಯವಿಟ್ಟು ಆನ್‌ಲೈನ್ ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್‌ಗಾಗಿ ಕಾಯಬೇಡಿ—ತಕ್ಷಣ 112 ಅಥವಾ 108 ಗೆ ಕರೆ ಮಾಡಿ ಅಥವಾ ಹತ್ತಿರದ ತುರ್ತು ಆಸ್ಪತ್ರೆಗೆ ಭೇಟಿ ನೀಡಿ.'
          : 'Those symptoms could require urgent medical care. Please do not wait for an online slot—call 112 / 108 or visit the nearest emergency hospital immediately.';
    return {
      reply,
      intent: 'emergency',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: true,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 2. Friendly Greeting (mirrors Hinglish and avoids repeating the same reply)
  if (isPureGreeting(query)) {
    const reply = hinglish
      ? pickFresh([
          'Hello! Main Smart Clinic AI hoon. Aaj aapko kis cheez mein help chahiye?',
          'Namaste! Main Smart Clinic AI assistant hoon. Batayein, kis type ke doctor dhoondh rahe hain?',
          'Hi! Main yahan hoon aapki madad ke liye—koi health concern ya doctor search share karein.',
        ])
      : language === 'hi'
        ? pickFresh([
            'नमस्ते! मैं Smart Clinic AI हूँ। आज आपको किस चीज़ में मदद चाहिए?',
            'हैलो! मैं Smart Clinic का AI सहायक हूँ। बताएं, आप किस तरह के डॉक्टर ढूंढ रहे हैं?',
          ])
        : language === 'kn'
          ? pickFresh([
              'ನಮಸ್ಕಾರ! ನಾನು Smart Clinic AI. ಇಂದು ನಾನು ನಿಮಗೆ ಹೇಗೆ ಸಹಾಯ ಮಾಡಲಿ?',
              'ನಮಸ್ಕಾರ! ನೀವು ಯಾವ ರೀತಿಯ ವೈದ್ಯರನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ ಎಂದು ತಿಳಿಸಿ.',
            ])
          : pickFresh([
              'Hello! I am Smart Clinic AI. How can I help you today?',
              'Hi there! I am Smart Clinic’s AI assistant. What kind of doctor are you looking for?',
            ]);
    return {
      reply,
      intent: 'greeting',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 3. How Smart Clinic Works FAQ
  if (isHowItWorksQuery(query)) {
    const reply =
      language === 'hi'
        ? 'Smart Clinic में आप अपनी समस्या, इलाके और बजट के अनुसार डॉक्टर खोज सकते हैं। किसी भी डॉक्टर कार्ड पर "अपॉइंटमेंट बुक करें" चुनने पर सामान्य बुकिंग फ़ॉर्म खुलता है। रिसेप्शनिस्ट वाले क्लीनिक में अनुरोध पहले रिसेप्शनिस्ट स्वीकार करते हैं, और बिना रिसेप्शनिस्ट वाले छोटे क्लीनिक में डॉक्टर सीधे स्वीकार कर आपको टोकन व अपॉइंटमेंट स्लिप देते हैं।'
        : language === 'kn'
          ? 'Smart Clinic ನಲ್ಲಿ ನೀವು ನಿಮ್ಮ ಸಮಸ್ಯೆ, ಪ್ರದೇಶ ಮತ್ತು ಬಜೆಟ್ ಪ್ರಕಾರ ವೈದ್ಯರನ್ನು ಹುಡುಕಬಹುದು. ಯಾವುದೇ ವೈದ್ಯರ ಕಾರ್ಡ್‌ನಲ್ಲಿ "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ" ಒತ್ತಿದರೆ ಸಾಮಾನ್ಯ ಬುಕಿಂಗ್ ಫಾರ್ಮ್ ತೆರೆಯುತ್ತದೆ. ರಿಸೆಪ್ಷನಿಸ್ಟ್ ಇರುವ ಕ್ಲಿನಿಕ್‌ಗಳಲ್ಲಿ ರಿಸೆಪ್ಷನಿಸ್ಟ್ ವಿನಂತಿಯನ್ನು ಸ್ವೀಕರಿಸುತ್ತಾರೆ, ಮತ್ತು ರಿಸೆಪ್ಷನಿಸ್ಟ್ ಇಲ್ಲದ ಸಣ್ಣ ಕ್ಲಿನಿಕ್‌ಗಳಲ್ಲಿ ವೈದ್ಯರೇ ನೇರವಾಗಿ ಸ್ವೀಕರಿಸಿ ಟೋಕನ್ ಹಾಗೂ ಸ್ಲಿಪ್ ನೀಡುತ್ತಾರೆ.'
          : 'On Smart Clinic, I help you discover suitable doctors by concern, locality, budget, and open slots. Clicking "Book Appointment" opens the regular booking form: clinics with a receptionist route requests through Receptionist → Doctor, while smaller clinics without a receptionist route directly to the Doctor, issuing your token and printable appointment slip.';
    return {
      reply,
      intent: 'faq',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 4. General fees / locations FAQ (when not asking for a specific doctor's search)
  const faqType = isFaqLocationsOrFees(query);
  if (faqType === 'fees' && !/is doctor|this doctor|unke|unki/i.test(lower)) {
    const fees = catalog.map((d) => d.feeNum).filter((n) => n > 0);
    const minFee = fees.length ? Math.min(...fees) : 400;
    const maxFee = fees.length ? Math.max(...fees) : 900;
    const reply =
      language === 'hi'
        ? `Smart Clinic के पंजीकृत डॉक्टरों की परामर्श फ़ीस ₹${minFee} से ₹${maxFee} तक है (जैसे सामान्य चिकित्सा ₹400–₹500 और विशेषज्ञ ₹550–₹900)। अपनी समस्या या बजट बताएं ताकि मैं सही विकल्प दिखा सकूँ।`
        : language === 'kn'
          ? `Smart Clinic ನಲ್ಲಿ ನೋಂದಾಯಿತ ವೈದ್ಯರ ಸಮಾಲೋಚನೆ ಶುಲ್ಕ ₹${minFee} ರಿಂದ ₹${maxFee} ವರೆಗೆ ಇದೆ. ನಿಮ್ಮ ಸಮಸ್ಯೆ ಅಥವಾ ಬಜೆಟ್ ತಿಳಿಸಿದರೆ ನಾನು ಸೂಕ್ತ ವೈದ್ಯರನ್ನು ತೋರಿಸುತ್ತೇನೆ.`
          : `Consultation fees across active Smart Clinic doctors range from ₹${minFee} to ₹${maxFee} depending on specialty. Tell me your budget or health concern and I will match doctors for you.`;
    return {
      reply,
      intent: 'faq',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  if (faqType === 'locations') {
    const areas = Array.from(
      new Set(catalog.map((d) => [d.area, d.city].filter(Boolean).join(', ')).filter(Boolean))
    );
    const clinicsList = Array.from(new Set(catalog.map((d) => `${d.clinicName} (${d.area || d.city})`)));
    const reply =
      language === 'hi'
        ? `वर्तमान में सक्रिय क्लीनिक ${clinicsList.join(' और ')} में स्थित हैं (${areas.join('; ')})। आप किस इलाके में डॉक्टर देखना चाहेंगे?`
        : language === 'kn'
          ? `ಪ್ರಸ್ತುತ ಸಕ್ರಿಯ ಕ್ಲಿನಿಕ್‌ಗಳು ${clinicsList.join(' ಮತ್ತು ')} ನಲ್ಲಿವೆ. ನೀವು ಯಾವ ಪ್ರದೇಶದಲ್ಲಿ ವೈದ್ಯರನ್ನು ನೋಡಲು ಬಯಸುತ್ತೀರಿ?`
          : `Active clinics are currently located at ${clinicsList.join(' and ')}. Which locality would you like me to search in?`;
    return {
      reply,
      intent: 'faq',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 5. Focused doctor follow-up question ("Is doctor ki fees kitni hai?", "Ye clinic kahan hai?")
  const focusedDoc = activeFilters.focusedDoctorId
    ? catalog.find((d) => d.id === activeFilters.focusedDoctorId)
    : undefined;
  const askingFocusedFee =
    focusedDoc && /(is doctor|this doctor|unk[ie]|doctor'?s?)\s*(ki\s*)?(fee|fees|charge|kitni|ಹೆಚ್ಚು|ಶುಲ್ಕ)/i.test(lower);
  const askingFocusedAddress =
    focusedDoc && /(ye clinic|this clinic|clinic|kahan|where is|address|पता|कहाँ|ಎಲ್ಲಿದೆ|ವಿಳಾಸ)/i.test(lower);

  if (askingFocusedFee && focusedDoc) {
    const reply =
      language === 'hi'
        ? `${focusedDoc.name} (${focusedDoc.specialty}) की परामर्श फ़ीस ${focusedDoc.fee} है। वे ${focusedDoc.clinicName}, ${focusedDoc.area || focusedDoc.city} में परामर्श देते हैं।`
        : language === 'kn'
          ? `${focusedDoc.name} (${focusedDoc.specialty}) ಅವರ ಸಮಾಲೋಚನೆ ಶುಲ್ಕ ${focusedDoc.fee} ಆಗಿದೆ. ಅವರು ${focusedDoc.clinicName}, ${focusedDoc.area || focusedDoc.city} ನಲ್ಲಿ ಲಭ್ಯವಿದ್ದಾರೆ.`
          : `${focusedDoc.name} (${focusedDoc.specialty}) has a consultation fee of ${focusedDoc.fee} at ${focusedDoc.clinicName} (${focusedDoc.area || focusedDoc.city}).`;
    return {
      reply,
      intent: 'doctor_detail_question',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [focusedDoc.id],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  const askingFocusedNextSlot =
    focusedDoc &&
    /(next available|next slot|available slot|kab available|sl[o0]ts? kya)/i.test(lower);

  if (askingFocusedNextSlot && focusedDoc) {
    const slotText =
      focusedDoc.nextSlots.length > 0
        ? focusedDoc.nextSlots.join(', ')
        : `${focusedDoc.days} · ${focusedDoc.hours}`;
    const reply =
      language === 'hi'
        ? `${focusedDoc.name} (${focusedDoc.specialty}) के अगले उपलब्ध स्लॉट: ${slotText}। बुकिंग के लिए कार्ड पर "अपॉइंटमेंट बुक करें" दबाएं।`
        : language === 'kn'
          ? `${focusedDoc.name} (${focusedDoc.specialty}) ಅವರ ಮುಂದಿನ ಲಭ್ಯವಿರುವ ಸಮಯ: ${slotText}. ಬುಕ್ ಮಾಡಲು ಕಾರ್ಡ್‌ನಲ್ಲಿ "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ" ಒತ್ತಿರಿ.`
          : `Next available appointment slots for ${focusedDoc.name} (${focusedDoc.specialty}): ${slotText}. Click "Book Appointment" or any time slot to open the booking form.`;
    return {
      reply,
      intent: 'doctor_detail_question',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [focusedDoc.id],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  if (askingFocusedAddress && focusedDoc) {
    const reply =
      language === 'hi'
        ? `${focusedDoc.clinicName} का पता है: ${focusedDoc.address}। समय: ${focusedDoc.days} · ${focusedDoc.hours}।`
        : language === 'kn'
          ? `${focusedDoc.clinicName} ವಿಳಾಸ: ${focusedDoc.address}. ಸಮಯ: ${focusedDoc.days} · ${focusedDoc.hours}.`
          : `${focusedDoc.clinicName} is located at: ${focusedDoc.address}. Visiting hours for ${focusedDoc.name}: ${focusedDoc.days} · ${focusedDoc.hours}.`;
    return {
      reply,
      intent: 'doctor_detail_question',
      updatedFilters: { ...activeFilters },
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [focusedDoc.id],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 6. Update stateful filters from current message
  const nextFilters: SearchContextFilters = { ...activeFilters };

  const newSpecialty = detectSpecialty(query, catalog);
  if (newSpecialty && newSpecialty !== activeFilters.specialty) {
    // Switching to a new specialty resets old date/time/gender/budget filters unless re-stated in this query
    nextFilters.specialty = newSpecialty;
    nextFilters.maxBudget = 0;
    nextFilters.preferredDate = '';
    nextFilters.preferredDateLabel = '';
    nextFilters.preferredTimeOfDay = '';
    nextFilters.preferredGender = '';
    nextFilters.shownDoctorIds = [];
  } else if (newSpecialty) {
    nextFilters.specialty = newSpecialty;
  }

  const locCheck = detectLocality(query, catalog);
  if (locCheck.locality) {
    nextFilters.locality = locCheck.locality;
  } else if (!nextFilters.locality && userLocationLabel) {
    nextFilters.locality = 'Bengaluru';
  }

  const parsedBudget = extractBudget(query);
  if (parsedBudget > 0) {
    nextFilters.maxBudget = parsedBudget;
  } else if (/(lower fee|kam fee|kam fees|cheaper|sasta|affordable|less fee|कम फ़ीस|कमी शुल्क)/i.test(lower)) {
    nextFilters.sortBy = 'lowest_fee';
    // If there is a focused or shown doctor with a fee, set cap strictly lower or keep sorted lowest
    const currentFees = activeFilters.shownDoctorIds
      .map((id) => catalog.find((d) => d.id === id)?.feeNum || 0)
      .filter((n) => n > 0);
    if (currentFees.length > 0 && parsedBudget === 0) {
      const minCurrent = Math.min(...currentFees);
      if (minCurrent > 400) nextFilters.maxBudget = minCurrent - 50;
    }
  }

  const parsedDate = extractDatePreference(query);
  if (parsedDate) {
    nextFilters.preferredDate = parsedDate.date;
    nextFilters.preferredDateLabel = parsedDate.label;
  }

  const parsedTod = extractTimeOfDay(query);
  if (parsedTod) {
    nextFilters.preferredTimeOfDay = parsedTod;
  }

  const parsedGender = extractGenderPreference(query);
  if (parsedGender) {
    nextFilters.preferredGender = parsedGender;
  }

  if (/(nearest|closest|near me|पास|ಹತ್ತಿರ)/i.test(lower) && catalog.some((d) => d.distanceKm !== null)) {
    nextFilters.sortBy = 'nearest';
  } else if (/(earliest|soonest|jaldi|जल्दी|ಬೇಗ)/i.test(lower)) {
    nextFilters.sortBy = 'earliest_slot';
  }

  const showMoreRequested = /(other options|more options|doosre|aur doctor|aur dikhao|show more|next doctor|अन्य विकल्प|ಬೇರೆ ಆಯ್ಕೆ)/i.test(
    lower
  );

  // If only symptom mentioned and NO locality yet (and not asking near me / all Bengaluru), ask ONE polite question first
  const hasAnyCriterion = Boolean(
    nextFilters.specialty ||
      nextFilters.locality ||
      nextFilters.maxBudget > 0 ||
      nextFilters.preferredDate ||
      nextFilters.preferredTimeOfDay ||
      nextFilters.preferredGender ||
      showMoreRequested
  );

  if (!hasAnyCriterion) {
    // Casual / unrecognized message -> politely steer back without repeating
    const reply = hinglish
      ? pickFresh([
          'Main Smart Clinic AI hoon. Aap mujhe apna health concern ya area bata sakte hain, main sahi doctor dhoondh dunga.',
          'Samajh gaya! Agar aapko koi doctor, fee, ya available slot dekhna ho to batayein.',
        ])
      : language === 'hi'
        ? pickFresh([
            'मैं Smart Clinic AI हूँ। अपनी स्वास्थ्य समस्या या पसंदीदा इलाका बताएं ताकि मैं सही डॉक्टर दिखा सकूँ।',
            'बिल्कुल! अगर आप कोई डॉक्टर, फ़ीस या उपलब्ध स्लॉट खोजना चाहते हैं तो बताएं।',
          ])
        : language === 'kn'
          ? pickFresh([
              'ನಾನು Smart Clinic AI. ಸೂಕ್ತ ವೈದ್ಯರನ್ನು ಹುಡುಕಲು ನಿಮ್ಮ ಆರೋಗ್ಯ ಸಮಸ್ಯೆ ಅಥವಾ ಪ್ರದೇಶವನ್ನು ತಿಳಿಸಿ.',
              'ಖಂಡಿತ! ನಿಮಗೆ ವೈದ್ಯರು, ಶುಲ್ಕ ಅಥವಾ ಲಭ್ಯವಿರುವ ಸಮಯ ಬೇಕಿದ್ದರೆ ತಿಳಿಸಿ.',
            ])
          : pickFresh([
              'I am Smart Clinic AI. Tell me your health concern or preferred area, and I will help find a matching doctor.',
              'Happy to help! Let me know what kind of specialist, fee range, or clinic area you are looking for.',
            ]);
    return {
      reply,
      intent: 'casual',
      updatedFilters: nextFilters,
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  if (
    nextFilters.specialty &&
    !nextFilters.locality &&
    !userLocationLabel &&
    nextFilters.maxBudget === 0 &&
    !nextFilters.preferredDate &&
    !nextFilters.preferredTimeOfDay
  ) {
    const reply = hinglish
      ? `Bilkul! Main aapko ${nextFilters.specialty} specialist dhoondhne mein help karta hoon. Aap kis area mein doctor dhoondh rahe hain?`
      : language === 'hi'
        ? `बिल्कुल! मैं आपको ${nextFilters.specialty} विशेषज्ञ खोजने में मदद कर सकता हूँ। आप किस इलाके में डॉक्टर ढूंढ रहे हैं?`
        : language === 'kn'
          ? `ಖಂಡಿತ! ${nextFilters.specialty} ತಜ್ಞರನ್ನು ಹುಡುಕಲು ಸಹಾಯ ಮಾಡುತ್ತೇನೆ. ನೀವು ಯಾವ ಪ್ರದೇಶದಲ್ಲಿ ವೈದ್ಯರನ್ನು ಹುಡುಕುತ್ತಿದ್ದೀರಿ?`
          : `Sure! I can help you find a ${nextFilters.specialty} specialist. Which area are you looking in?`;
    return {
      reply,
      intent: 'clarify_location',
      updatedFilters: nextFilters,
      askForLocation: true,
      isEmergency: false,
      matchedDoctorIds: [],
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 7. Apply strict filters to catalog
  const applyFilters = (f: SearchContextFilters, skipExcluded = true) => {
    let list = [...catalog];

    if (locCheck.isExternalCity) return [];

    if (f.locality && f.locality.toLowerCase() !== 'bengaluru') {
      const tok = f.locality.toLowerCase();
      list = list.filter((d) => `${d.area} ${d.city} ${d.address} ${d.clinicName}`.toLowerCase().includes(tok));
    }

    if (f.specialty) {
      const specL = f.specialty.toLowerCase();
      list = list.filter((d) => {
        if (d.specialty.toLowerCase() === specL) return true;
        if (specL === 'general medicine' && d.specialty.toLowerCase() === 'family medicine') return true;
        if (specL === 'family medicine' && d.specialty.toLowerCase() === 'general medicine') return true;
        return false;
      });
    }

    if (f.maxBudget > 0) {
      list = list.filter((d) => d.feeNum > 0 && d.feeNum <= f.maxBudget);
    }

    if (f.preferredGender) {
      list = list.filter((d) => d.gender === f.preferredGender);
    }

    if (f.preferredDate || f.preferredTimeOfDay) {
      list = list.filter((d) =>
        d.slotsByDate.some((day) => {
          if (f.preferredDate && day.date !== f.preferredDate) return false;
          return day.slots.some((s) => !f.preferredTimeOfDay || s.period === f.preferredTimeOfDay);
        })
      );
    }

    if (showMoreRequested && skipExcluded && (f.shownDoctorIds?.length || 0) > 0) {
      const shown = f.shownDoctorIds || [];
      const unshown = list.filter((d) => !shown.includes(d.id));
      if (unshown.length > 0) list = unshown;
    }

    return sortDoctorCatalogItems(list, f.sortBy, f);
  };

  const strictMatches = applyFilters(nextFilters, true);

  if (strictMatches.length > 0) {
    const picked = strictMatches.slice(0, 4);
    const updatedShown = Array.from(
      new Set([...(nextFilters.shownDoctorIds || []), ...picked.map((d) => d.id)])
    );
    nextFilters.shownDoctorIds = updatedShown;
    nextFilters.focusedDoctorId = picked[0].id;

    const filterBits = [
      nextFilters.locality || null,
      nextFilters.maxBudget > 0 ? `≤ ₹${nextFilters.maxBudget}` : null,
      nextFilters.preferredGender || null,
      nextFilters.preferredDateLabel || null,
      nextFilters.preferredTimeOfDay || null,
    ]
      .filter(Boolean)
      .join(' · ');

    const specDisplay = nextFilters.specialty || (language === 'hi' ? 'पंजीकृत डॉक्टर' : language === 'kn' ? 'ನೋಂದಾಯಿತ ವೈದ್ಯರು' : 'matching doctors');

    const reply =
      language === 'hi'
        ? `${filterBits ? `${filterBits} के लिए ` : ''}${picked.length} ${specDisplay} और उनके उपलब्ध स्लॉट नीचे दिए गए हैं। किसी भी कार्ड पर "अपॉइंटमेंट बुक करें" से सामान्य बुकिंग फ़ॉर्म खोलें।`
        : language === 'kn'
          ? `${filterBits ? `${filterBits} ಗಾಗಿ ` : ''}${picked.length} ${specDisplay} ಮತ್ತು ಲಭ್ಯವಿರುವ ಸಮಯಗಳನ್ನು ಕೆಳಗೆ ತೋರಿಸಲಾಗಿದೆ. ಬುಕ್ ಮಾಡಲು "ಅಪಾಯಿಂಟ್‌ಮೆಂಟ್ ಬುಕ್ ಮಾಡಿ" ಒತ್ತಿರಿ.`
          : `Here ${picked.length === 1 ? 'is' : 'are'} ${picked.length} matching ${specDisplay}${filterBits ? ` (${filterBits})` : ''} with real available slots. Click "Book Appointment" on any card to open the clinic booking form.`;

    return {
      reply,
      intent: 'doctor_search',
      updatedFilters: nextFilters,
      askForLocation: false,
      isEmergency: false,
      matchedDoctorIds: picked.map((d) => d.id),
      alternativeDoctorIds: [],
      unmetCriteria: '',
      usedFallback: true,
      fallbackReason,
    };
  }

  // 8. Zero strict matches -> explain unmet criteria & offer honest alternatives (different date or nearby locality; never silently ignore budget!)
  const unmetParts: string[] = [];
  if (locCheck.isExternalCity) unmetParts.push(`locality (${nextFilters.locality})`);
  if (nextFilters.preferredDateLabel || nextFilters.preferredTimeOfDay) {
    unmetParts.push(
      [nextFilters.preferredDateLabel, nextFilters.preferredTimeOfDay].filter(Boolean).join(' ')
    );
  }
  if (nextFilters.maxBudget > 0) unmetParts.push(`budget ≤ ₹${nextFilters.maxBudget}`);
  if (nextFilters.preferredGender) unmetParts.push(`${nextFilters.preferredGender} doctor`);
  if (nextFilters.locality && !locCheck.isExternalCity) unmetParts.push(nextFilters.locality);

  // Try relaxing ONLY date/time or locality (keeping budget intact) for honest alternative cards
  let alternatives: DoctorCatalogPayload[] = [];
  if (!locCheck.isExternalCity && (nextFilters.preferredDate || nextFilters.preferredTimeOfDay)) {
    alternatives = applyFilters(
      { ...nextFilters, preferredDate: '', preferredDateLabel: '', preferredTimeOfDay: '' },
      false
    ).slice(0, 2);
  }
  if (alternatives.length === 0 && nextFilters.locality && !locCheck.isExternalCity) {
    alternatives = applyFilters({ ...nextFilters, locality: 'Bengaluru' }, false).slice(0, 2);
  }

  const unmetSummary = unmetParts.join(', ') || 'exact criteria';

  const reply =
    language === 'hi'
      ? `माफ़ कीजिए, आपकी सभी शर्तों (${unmetSummary}) के अनुसार कोई पंजीकृत डॉक्टर उपलब्ध नहीं मिला। ${
          alternatives.length > 0
            ? 'नीचे वैकल्पिक तारीख या नज़दीकी इलाके के विकल्प दिए गए हैं (फ़ीस शर्त बनाए रखते हुए)। '
            : ''
        }क्या आप कोई दूसरी तारीख, नज़दीकी इलाका या अधिक बजट देखना चाहेंगे?`
      : language === 'kn'
        ? `ಕ್ಷಮಿಸಿ, ನಿಮ್ಮ ಎಲ್ಲಾ ಷರತ್ತುಗಳಿಗೆ (${unmetSummary}) ಹೊಂದಾಣಿಕೆಯ ವೈದ್ಯರು ಸಿಗಲಿಲ್ಲ. ${
            alternatives.length > 0
              ? 'ಕೆಳಗೆ ಬೇರೆ ದಿನಾಂಕ ಅಥವಾ ಹತ್ತಿರದ ಪ್ರದೇಶದ ಪರ್ಯಾಯ ಆಯ್ಕೆಗಳನ್ನು ತೋರಿಸಲಾಗಿದೆ. '
              : ''
          }ನೀವು ಬೇರೆ ದಿನಾಂಕ, ಹತ್ತಿರದ ಪ್ರದೇಶ ಅಥವಾ ಹೆಚ್ಚಿನ ಬಜೆಟ್ ನೋಡಲು ಬಯಸುವಿರಾ?`
        : `No registered doctor matched all criteria (${unmetSummary}). ${
            alternatives.length > 0
              ? 'I included alternative dates or nearby locality matches below without changing your budget limit. '
              : ''
          }Would you like to check another date, try a nearby locality like Indiranagar/Koramangala, or raise your fee limit?`;

  return {
    reply,
    intent: 'no_match',
    updatedFilters: nextFilters,
    askForLocation: false,
    isEmergency: false,
    matchedDoctorIds: [],
    alternativeDoctorIds: alternatives.map((d) => d.id),
    unmetCriteria: unmetSummary,
    usedFallback: true,
    fallbackReason,
  };
}

export interface CompactDoctorPayload {
  id: string;
  name: string;
  specialty: string;
  gender?: 'Male' | 'Female' | 'Other';
  clinicName: string;
  clinicStatus: 'Open' | 'Temporarily Closed';
  area: string;
  city: string;
  fee: string;
  feeNum: number;
  days: string;
  hours: string;
  availableToday: boolean;
  distanceKm: number | null;
}

export function buildCompactDoctorCatalog(
  catalog: DoctorCatalogPayload[]
): CompactDoctorPayload[] {
  return catalog.map((d) => ({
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
    distanceKm: d.distanceKm,
  }));
}

/**
 * Handles urgent emergency keywords locally in <10ms so critical safety guidance
 * never waits on a network request. All conversational turns (greetings, FAQs,
 * symptom chats, follow-ups) go to the live Gemini model for natural replies.
 */
export function tryInstantLocalTurn(params: {
  query: string;
  language: AILanguage;
  catalog: DoctorCatalogPayload[];
  activeFilters: SearchContextFilters;
}): FriendlyFallbackResult | null {
  const { query, language, catalog, activeFilters } = params;
  const lower = query.toLowerCase();

  const isEmergency = EMERGENCY_KEYWORDS.some((kw) => lower.includes(kw));
  if (!isEmergency) {
    return null;
  }

  const result = runFriendlyFallbackSearch({
    query,
    language,
    catalog,
    activeFilters,
  });

  return {
    ...result,
    usedFallback: false,
  };
}

/**
 * Verifies exact doctor matches and alternatives against live slot schedules, fee caps,
 * gender, and locality so the LLM only needs compact metadata without hundreds of slot tokens.
 */
export function verifyMatchesWithFilters(params: {
  catalog: DoctorCatalogPayload[];
  filters: SearchContextFilters;
  showMoreRequested?: boolean;
}): {
  matchedIds: string[];
  alternativeIds: string[];
  unmetSummary: string;
} {
  const { catalog, filters, showMoreRequested } = params;

  const filterList = (f: SearchContextFilters, skipShown: boolean) => {
    let list = [...catalog];

    if (f.locality && f.locality.toLowerCase() !== 'bengaluru') {
      const tok = f.locality.toLowerCase();
      const locMatched = list.filter((d) =>
        `${d.area} ${d.city} ${d.clinicName}`.toLowerCase().includes(tok)
      );
      list = locMatched;
    }

    if (f.specialty) {
      const specL = f.specialty.toLowerCase();
      list = list.filter((d) => {
        if (d.specialty.toLowerCase() === specL) return true;
        if (specL === 'general medicine' && d.specialty.toLowerCase() === 'family medicine') return true;
        if (specL === 'family medicine' && d.specialty.toLowerCase() === 'general medicine') return true;
        return false;
      });
    }

    if (f.maxBudget > 0) {
      list = list.filter((d) => d.feeNum > 0 && d.feeNum <= f.maxBudget);
    }

    if (f.preferredGender) {
      list = list.filter((d) => d.gender === f.preferredGender);
    }

    if (f.preferredDate || f.preferredTimeOfDay) {
      list = list.filter((d) =>
        d.slotsByDate.some((day) => {
          if (f.preferredDate && day.date !== f.preferredDate) return false;
          return day.slots.some((s) => !f.preferredTimeOfDay || s.period === f.preferredTimeOfDay);
        })
      );
    }

    if (skipShown && showMoreRequested && (f.shownDoctorIds?.length || 0) > 0) {
      const shown = f.shownDoctorIds || [];
      const fresh = list.filter((d) => !shown.includes(d.id));
      if (fresh.length > 0) list = fresh;
    }

    return sortDoctorCatalogItems(list, f.sortBy, f);
  };

  const strict = filterList(filters, true);
  if (strict.length > 0) {
    return {
      matchedIds: strict.slice(0, 4).map((d) => d.id),
      alternativeIds: [],
      unmetSummary: '',
    };
  }

  let alternatives: DoctorCatalogPayload[] = [];
  if (filters.preferredDate || filters.preferredTimeOfDay) {
    alternatives = filterList(
      { ...filters, preferredDate: '', preferredDateLabel: '', preferredTimeOfDay: '' },
      false
    ).slice(0, 2);
  }
  if (alternatives.length === 0 && filters.locality && filters.locality.toLowerCase() !== 'bengaluru') {
    alternatives = filterList({ ...filters, locality: 'Bengaluru' }, false).slice(0, 2);
  }

  const unmetParts = [
    filters.locality || null,
    filters.maxBudget > 0 ? `≤ ₹${filters.maxBudget}` : null,
    filters.preferredGender || null,
    [filters.preferredDateLabel, filters.preferredTimeOfDay].filter(Boolean).join(' ') || null,
  ].filter(Boolean);

  return {
    matchedIds: [],
    alternativeIds: alternatives.map((d) => d.id),
    unmetSummary: unmetParts.join(', '),
  };
}

