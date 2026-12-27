import React from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useClinic();
  if (toasts.length === 0) return null;

  return (
    <div
      className="no-print fixed right-4 bottom-20 z-[60] flex w-full max-w-sm flex-col gap-2 pointer-events-none sm:right-6 sm:bottom-24"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const icon =
          toast.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          ) : toast.type === 'error' ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          ) : (
            <Info className="h-4 w-4 shrink-0 theme-teal-text" />
          );

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 rounded-xl border border-[#DCE5EE] bg-white px-4 py-3 text-sm text-[#193247] shadow-[0_10px_28px_rgba(16,43,70,0.12)]"
          >
            <div className="mt-0.5">{icon}</div>
            <p className="flex-1 leading-snug">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#6E8294] cursor-pointer hover:text-brand-primary"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
