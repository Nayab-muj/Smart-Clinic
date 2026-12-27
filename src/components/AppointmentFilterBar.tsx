import React from 'react';
import { CalendarRange, RotateCcw, Search } from 'lucide-react';
import {
  APPOINTMENT_SCOPE_OPTIONS,
  AppointmentScopeFilter,
} from '../utils/appointmentFilters';
import { formatShortDate, previousWeek } from '../utils/storage';

interface AppointmentFilterBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  queryPlaceholder?: string;
  scope: AppointmentScopeFilter;
  onScopeChange: (scope: AppointmentScopeFilter) => void;
  allowedScopes?: AppointmentScopeFilter[];
  defaultScope?: AppointmentScopeFilter;
  customStart: string;
  customEnd: string;
  onCustomStartChange: (value: string) => void;
  onCustomEndChange: (value: string) => void;
  extraFilters?: React.ReactNode;
  extraActiveCount?: number;
  onClearAll?: () => void;
  resultCount?: number;
}

export const AppointmentFilterBar: React.FC<AppointmentFilterBarProps> = ({
  query,
  onQueryChange,
  queryPlaceholder = 'Search patient, doctor, or token...',
  scope,
  onScopeChange,
  allowedScopes,
  defaultScope = 'all',
  customStart,
  customEnd,
  onCustomStartChange,
  onCustomEndChange,
  extraFilters,
  extraActiveCount = 0,
  onClearAll,
  resultCount,
}) => {
  const [prevStart, prevEnd] = previousWeek();
  const visibleScopes = allowedScopes
    ? APPOINTMENT_SCOPE_OPTIONS.filter((opt) => allowedScopes.includes(opt.id))
    : APPOINTMENT_SCOPE_OPTIONS;

  const hasActiveFilters =
    query.trim().length > 0 ||
    scope !== defaultScope ||
    Boolean(customStart) ||
    Boolean(customEnd) ||
    extraActiveCount > 0;

  const handleClearAll = () => {
    onQueryChange('');
    onScopeChange(defaultScope);
    onCustomStartChange('');
    onCustomEndChange('');
    onClearAll?.();
  };

  return (
    <div className="sc-card space-y-3 p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:max-w-xs sm:min-w-[200px] sm:flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 z-10 h-[18px] w-[18px] -translate-y-1/2 text-[#6E8294]"
              strokeWidth={1.9}
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder={queryPlaceholder}
              className="sc-input w-full pl-11 pr-3"
            />
          </div>
          {extraFilters}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 lg:justify-end">
          {typeof resultCount === 'number' && (
            <div className="text-xs font-semibold text-[#516678] tabular-nums" aria-live="polite">
              {resultCount} {resultCount === 1 ? 'record' : 'records'}
            </div>
          )}
          <button
            type="button"
            onClick={handleClearAll}
            disabled={!hasActiveFilters}
            className="sc-btn sc-btn-secondary sc-btn-sm shrink-0 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Clear Filters
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-t border-[#EEF3F7] pt-3">
        {visibleScopes.map((opt) => {
          const active = scope === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onScopeChange(opt.id)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold cursor-pointer transition ${
                active
                  ? 'border-brand-primary bg-brand-primary text-white'
                  : 'border-[#DCE5EE] bg-white text-[#516678] hover:border-brand-accent hover:text-brand-primary'
              }`}
            >
              {opt.id === 'custom' && <CalendarRange className="h-3.5 w-3.5" />}
              {opt.label}
            </button>
          );
        })}
      </div>

      {scope === 'prevWeek' && (
        <div className="rounded-lg border border-brand-accent/25 bg-brand-accent-soft/55 px-3 py-2 text-xs text-brand-primary tabular-nums">
          Previous Week range: <strong>{formatShortDate(prevStart)} – {formatShortDate(prevEnd)}</strong> (Mon–Sun)
        </div>
      )}

      {scope === 'custom' && (
        <div className="flex flex-col gap-3 rounded-xl border border-[#DCE5EE] bg-brand-bg/60 p-3 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label className="sc-label text-xs">From Date</label>
            <input
              type="date"
              value={customStart}
              onChange={(e) => onCustomStartChange(e.target.value)}
              className="sc-input tabular-nums"
            />
          </div>
          <div className="flex-1">
            <label className="sc-label text-xs">To Date</label>
            <input
              type="date"
              value={customEnd}
              min={customStart || undefined}
              onChange={(e) => onCustomEndChange(e.target.value)}
              className="sc-input tabular-nums"
            />
          </div>
          {(customStart || customEnd) && (
            <button
              type="button"
              onClick={() => {
                onCustomStartChange('');
                onCustomEndChange('');
              }}
              className="sc-btn sc-btn-secondary sc-btn-sm shrink-0"
            >
              Clear Dates
            </button>
          )}
        </div>
      )}
    </div>
  );
};
