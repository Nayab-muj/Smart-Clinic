import React from 'react';

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'default' | 'teal' | 'amber' | 'emerald' | 'sky';
}

const VALUE_TONES = {
  default: 'text-brand-primary',
  teal: 'theme-teal-text',
  amber: 'text-amber-700',
  emerald: 'text-emerald-700',
  sky: 'text-brand-secondary',
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  hint,
  tone = 'default',
}) => (
  <div className="sc-card px-5 py-4">
    <div className="text-xs font-semibold text-[#516678]">{label}</div>
    <div className={`mt-1.5 font-display text-2xl font-bold tabular-nums ${VALUE_TONES[tone]}`}>
      {value}
    </div>
    {hint && <div className="mt-1 text-xs text-[#6E8294]">{hint}</div>}
  </div>
);
