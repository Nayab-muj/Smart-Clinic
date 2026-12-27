import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useClinic } from '../context/ClinicContext';
import { AuthFlow } from '../components/AuthFlow';
import { BrandMarkIcon } from '../components/MedicalIcons';
import { OceanWaves } from '../components/OceanWaves';

interface AuthPageProps {
  mode: 'signin' | 'signup';
}

export const AuthPage: React.FC<AuthPageProps> = ({ mode }) => {
  const { db, authGroup, authClinicType, navigate } = useClinic();

  const isSignIn = mode === 'signin';

  return (
    <div className="bg-transparent">
      {/* Subtle branded header banner */}
      <section className="theme-hero-gradient relative overflow-hidden pb-8 text-white sm:pb-10">
        <div className="relative z-10 mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C7D7E5] cursor-pointer transition hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Home
            </button>

            <div className="inline-flex rounded-xl border border-white/20 bg-white/10 p-1 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => navigate('signin')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer transition ${
                  isSignIn
                    ? 'bg-white text-brand-primary shadow-xs'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => navigate('signup')}
                className={`rounded-lg px-4 py-1.5 text-xs font-semibold cursor-pointer transition ${
                  !isSignIn
                    ? 'bg-white text-brand-primary shadow-xs'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                Sign Up
              </button>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15 text-[#9EEAE4]">
              <BrandMarkIcon className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#9EEAE4]">
                {db.settings.name || 'Smart Clinic'} · Local Demo Access
              </p>
              <h1 className="mt-0.5 font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {isSignIn ? 'Sign in to your workspace' : 'Create a demo account or clinic'}
              </h1>
            </div>
          </div>
          <p className="mt-3 max-w-2xl text-sm leading-relaxed text-[#D8E5F0]">
            {isSignIn
              ? 'Select Hospital / Clinic, Patient, or Website Admin to open a clearly labeled local demonstration workspace.'
              : 'Choose Hospital / Clinic, Patient, or Website Admin to register locally in your browser storage.'}
          </p>
        </div>
        <OceanWaves variant="hero-bottom" className="h-9 sm:h-12" />
      </section>

      {/* Main auth flow */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <AuthFlow
          mode={mode}
          initialGroup={authGroup}
          initialClinicType={authClinicType}
        />

        <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE5EE] pt-6 text-sm text-[#516678]">
          <span>
            {isSignIn ? 'New to Smart Clinic?' : 'Already have a local demo account?'}
          </span>
          <button
            type="button"
            onClick={() => navigate(isSignIn ? 'signup' : 'signin')}
            className="sc-btn sc-btn-secondary sc-btn-sm"
          >
            {isSignIn ? 'Go to Sign Up' : 'Go to Sign In'}
          </button>
        </div>
      </section>
    </div>
  );
};
