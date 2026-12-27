import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readable = 'An unexpected error occurred while loading Smart Clinic.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string | null;
      };
      if (parsed && parsed.operationType) {
        readable = `Could not complete ${parsed.operationType} on ${parsed.path || 'cloud data'}: ${parsed.error || 'Permission denied.'}`;
      }
    } catch {
      if (error?.message) {
        readable = error.message;
      }
    }
    return { hasError: true, message: readable };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Smart Clinic ErrorBoundary caught:', error, info.componentStack);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="sc-ocean-shell flex min-h-screen items-center justify-center px-4 py-12 text-[#193247]">
        <div className="sc-card w-full max-w-lg rounded-[20px] border border-[#CFE0EB] bg-white p-7 text-center shadow-[0_14px_38px_rgba(16,43,70,0.08)]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
            <AlertTriangle className="h-6 w-6" strokeWidth={1.9} />
          </div>
          <h1 className="mt-4 font-display text-xl font-bold text-brand-primary">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#516678]">
            {this.state.message}
          </p>
          <div className="mt-6 flex justify-center">
            <button
              type="button"
              onClick={this.handleReload}
              className="sc-btn sc-btn-primary inline-flex items-center gap-2"
            >
              <RotateCcw className="h-4 w-4" strokeWidth={1.9} />
              Reload Smart Clinic
            </button>
          </div>
        </div>
      </div>
    );
  }
}
