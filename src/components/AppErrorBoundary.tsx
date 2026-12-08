import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
  fullScreen?: boolean;
}

interface AppErrorBoundaryState {
  hasError: boolean;
}

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): AppErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[Print HUB] Page rendering failed.', {
      errorName: error.name || 'UnknownError',
      componentStack: info.componentStack,
    });
  }

  private retryPage = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <section
        role="alert"
        aria-live="assertive"
        className={this.props.fullScreen
          ? 'flex min-h-screen items-center justify-center bg-[var(--canvas,#f5fafb)] px-4 py-12'
          : 'flex min-h-[22rem] items-center justify-center px-4 py-12'}
      >
        <div className="w-full max-w-lg rounded-3xl border border-[var(--line,#d7e5ea)] bg-white p-6 text-center shadow-[0_18px_48px_rgba(24,55,69,0.1)] sm:p-8">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#0787a8]">Print HUB</p>
          <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#17242b]">We couldn’t load this page</h1>
          <p className="mt-3 text-sm leading-6 text-[#71838b]">
            Something interrupted the page. Please try again, or return to the home page.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
            <button
              type="button"
              onClick={this.retryPage}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-[#0787a8] px-5 font-semibold text-white transition hover:bg-[#067795] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0787a8]"
            >
              Try this page again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--line,#d7e5ea)] px-5 font-semibold text-[#42616d] transition hover:bg-[#f5fafb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0787a8]"
            >
              Refresh website
            </button>
            <a
              href="/"
              className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[var(--line,#d7e5ea)] px-5 font-semibold text-[#42616d] transition hover:bg-[#f5fafb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0787a8]"
            >
              Go to home
            </a>
          </div>
        </div>
      </section>
    );
  }
}
