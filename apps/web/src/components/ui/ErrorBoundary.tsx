import React from 'react';
import { Button } from './Button';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] p-6">
          <div className="max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6 text-center shadow-sm">
            <h1 className="text-lg font-semibold text-[#0F172A]">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#64748B]">
              {this.state.message || 'An unexpected UI error occurred.'}
            </p>
            <div className="mt-5">
              <Button onClick={() => window.location.reload()}>Reload Application</Button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
