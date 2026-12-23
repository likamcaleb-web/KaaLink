import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected application error occurred.' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('KaaLink ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    let displayMessage = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message);
      if (parsed?.error) {
        displayMessage = `${parsed.error} (${parsed.operationType || 'operation'} on ${parsed.path || 'database'})`;
      }
    } catch {
      // plain string error
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6F8] dark:bg-[#0B131F] p-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#101B2B] p-8">
          <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6 shrink-0" />
            <h1 className="font-display text-xl font-bold text-[#101B2B] dark:text-[#F4F6F8]">
              Something interrupted your session
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[#5B6B7D] dark:text-[#8B9AAA] break-words">
            {displayMessage}
          </p>
          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#101B2B] dark:bg-[#35D6B0] px-4 py-2.5 text-sm font-semibold text-white dark:text-[#101B2B] transition hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <RefreshCw className="h-4 w-4" />
              Reload Application
            </button>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-700 px-4 py-2.5 text-sm font-medium text-[#101B2B] dark:text-[#F4F6F8] hover:bg-slate-50 dark:hover:bg-slate-800/60 transition whitespace-nowrap shrink-0"
            >
              Try Again
            </button>
          </div>
        </div>
      </div>
    );
  }
}
