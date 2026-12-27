import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  title: string;
  subtitle?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  onClose: () => void;
  children: React.ReactNode;
}

const WIDTHS = {
  sm: 'max-w-md',
  md: 'max-w-xl',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
};

export const Modal: React.FC<ModalProps> = ({
  title,
  subtitle,
  size = 'md',
  onClose,
  children,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-brand-primary/55 p-2.5 backdrop-blur-[2px] sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`relative my-auto w-full ${WIDTHS[size]} rounded-2xl border border-[#DCE5EE] bg-white shadow-[0_24px_56px_rgba(16,43,70,0.22)]`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#DCE5EE] px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold tracking-tight text-brand-primary sm:text-lg">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#516678] sm:text-sm">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE5EE] text-[#516678] cursor-pointer transition hover:border-[#C6D4E1] hover:bg-brand-bg hover:text-brand-primary sm:h-8 sm:w-8"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[calc(100dvh-5.5rem)] overflow-y-auto px-4 py-4 sm:max-h-[calc(90dvh-5rem)] sm:px-6 sm:py-5">{children}</div>
      </div>
    </div>
  );
};
