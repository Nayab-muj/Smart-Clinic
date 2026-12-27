import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { LargeClinicWorkspaceCards } from './LargeClinicWorkspaceCards';
import { SmallClinicWorkspaceCards } from './SmallClinicWorkspaceCards';

interface WorkspaceCardsProps {
  categoryFilter?: 'All' | 'Large Hospital' | 'Small Clinic';
  compact?: boolean;
}

export const WorkspaceCards: React.FC<WorkspaceCardsProps> = ({
  categoryFilter = 'All',
  compact = false,
}) => {
  const { db, openClinicWorkspace } = useClinic();

  const clinics = db.clinics.filter(
    (c) => c.active !== false && (categoryFilter === 'All' || c.type === categoryFilter)
  );

  if (clinics.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-[#C6D4E1] bg-brand-bg p-4 text-sm text-[#516678]">
        No active clinics match this category.
      </p>
    );
  }

  return (
    <div className="space-y-5">
      {clinics.map((clinic) => {
        const isLarge = clinic.type === 'Large Hospital';

        return (
          <div key={clinic.id} className="sc-card p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#DCE5EE] pb-3.5">
              <div>
                <h4 className="font-display text-base font-bold text-brand-primary">{clinic.name}</h4>
                <p className="mt-0.5 text-xs text-[#516678]">
                  {clinic.type} · {clinic.area || clinic.city} ·{' '}
                  {isLarge
                    ? 'Clinic Head + Receptionist + Doctors'
                    : clinic.receptionist
                      ? 'Single doctor + Receptionist desk'
                      : 'Single doctor (direct management)'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => openClinicWorkspace(clinic.id)}
                className="sc-btn sc-btn-soft sc-btn-sm"
              >
                Open full workspace
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {isLarge ? (
              <LargeClinicWorkspaceCards clinic={clinic} compact={compact} />
            ) : (
              <SmallClinicWorkspaceCards clinic={clinic} compact={compact} />
            )}
          </div>
        );
      })}
    </div>
  );
};
