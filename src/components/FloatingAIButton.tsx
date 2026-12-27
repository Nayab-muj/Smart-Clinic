import React from 'react';
import { MessageCircle, Sparkles } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';

export const FloatingAIButton: React.FC = () => {
  const { page, modal, navigate } = useClinic();

  // Hide on the dedicated full-page AI assistant itself or while a dialog modal is open
  if (page === 'ai-assistant' || modal !== null) return null;

  return (
    <button
      type="button"
      onClick={() => navigate('ai-assistant')}
      aria-label="Ask Smart Clinic AI"
      data-testid="floating-ai-button"
      className="no-print fixed right-4 bottom-4 z-30 inline-flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full border border-white/20 bg-[#102B46] px-3.5 py-2.5 text-xs font-bold text-white shadow-[0_10px_28px_rgba(16,43,70,0.28)] cursor-pointer transition hover:-translate-y-0.5 hover:bg-[#173D5D] hover:shadow-[0_14px_34px_rgba(16,43,70,0.34)] focus-visible:outline-2 focus-visible:outline-[#0D9B91] sm:right-6 sm:bottom-6 sm:gap-2.5 sm:px-4 sm:py-3 sm:text-sm"
    >
      <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#0D9B91] text-white sm:h-8 sm:w-8">
        <MessageCircle className="h-[18px] w-[18px] sm:h-5 sm:w-5" strokeWidth={1.9} aria-hidden="true" />
        <Sparkles
          className="absolute -top-0.5 -right-0.5 h-3 w-3 rounded-full bg-[#102B46] p-0.5 text-[#9EEAE4]"
          strokeWidth={2.2}
          aria-hidden="true"
        />
      </span>
      <span className="whitespace-nowrap">Ask Smart Clinic AI</span>
    </button>
  );
};
