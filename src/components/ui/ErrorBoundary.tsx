import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error caught by ErrorBoundary:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full flex items-center justify-center p-6 bg-[#F4F1EA] text-[#181A1C] font-sans">
          <div className="max-w-md w-full bg-white p-8 rounded-[22px] border border-black/[0.055] shadow-[0_14px_34px_-12px_rgba(24,26,28,0.12)] text-center space-y-4">
            <div className="w-12 h-12 rounded-[14px] bg-[#181A1C] text-amber-300 flex items-center justify-center mx-auto text-xl shadow-sm">
              📖
            </div>
            <h1 className="text-2xl font-normal font-display text-[#181A1C] tracking-tight">Something went wrong</h1>
            <p className="text-xs text-[#64748B] leading-relaxed">
              Liread encountered an unexpected error while initializing. Please reload the page to resume your session.
            </p>
            {this.state.error && (
              <pre className="p-3 bg-[#F5F2EA] rounded-[14px] text-[10px] text-left text-rose-600 font-mono overflow-x-auto max-h-32">
                {this.state.error.message}
              </pre>
            )}
            <button
              type="button"
              onClick={() => {
                window.location.hash = '';
                window.location.reload();
              }}
              className="w-full py-3 px-6 rounded-full bg-[#181A1C] hover:bg-[#2c2f33] text-white text-xs font-semibold shadow-sm transition-colors cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
