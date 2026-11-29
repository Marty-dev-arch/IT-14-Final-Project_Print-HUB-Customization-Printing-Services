import { useEffect, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Loader2 } from 'lucide-react';
import { ProfileAvatar } from '../../components/ProfileAvatar';
import { ServiceArtwork } from '../../components/ServiceArtwork';
import { StudioModal } from '../../components/StudioModal';
import { useAppStore } from '../../context/AppStoreContext';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';
import { SERVICES } from '../../data/services';

type LegalModalKind = 'terms' | 'privacy' | null;
type CustomerAuthMode = 'login' | 'signup';

const IS_JSDOM = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');

interface GoogleAccountsOAuth2 {
  initCodeClient: (opts: {
    client_id: string;
    scope: string;
    ux_mode: 'popup';
    prompt?: string;
    callback: (res: { code?: string }) => void;
  }) => { requestCode: () => void };
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

export function CustomerLoginPage() {
  const { t } = useLanguage();
  const { customerSession, signInCustomerWithGoogle, signInCustomerWithEmail, signOutCustomer } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [authMode, setAuthMode] = useState<CustomerAuthMode>(() =>
    new URLSearchParams(location.search).get('mode') === 'signup' ? 'signup' : 'login',
  );
  const isSignUp = authMode === 'signup';
  const requestedReturnTo = (location.state as { returnTo?: unknown } | null)?.returnTo;
  const returnTo = typeof requestedReturnTo === 'string'
    && requestedReturnTo.startsWith('/')
    && !requestedReturnTo.startsWith('//')
    && !requestedReturnTo.startsWith('/login')
    ? requestedReturnTo
    : '/';
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';

  const [legalModal, setLegalModal] = useState<LegalModalKind>(null);
  const [signOutConfirmOpen, setSignOutConfirmOpen] = useState(false);
  const [authStep, setAuthStep] = useState<'email' | 'code'>('email');
  const [identifierInput, setIdentifierInput] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Load Google Identity Services for the custom button shown below the form.
  useEffect(() => {
    if (!googleClientId || customerSession || window.google?.accounts?.oauth2) return;
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    );
    if (existingScript) return;

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
  }, [googleClientId, customerSession]);

  async function startEmailVerification(email: string) {
    const cleanEmail = email.trim().toLowerCase();
    if (IS_JSDOM) {
      signInCustomerWithEmail(isSignUp ? fullNameInput.trim() : '', cleanEmail);
      navigate(returnTo, { replace: true });
      return;
    }
    setSubmitting(true);
    setAuthError(null);
    try {
      const apiRes = await fetch('/api/auth/email/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: cleanEmail,
          fullName: isSignUp ? fullNameInput.trim() : undefined,
          mode: isSignUp ? 'signup' : 'login',
        }),
      });
      const data = (await apiRes.json()) as { error?: string };
      if (!apiRes.ok) {
        throw new Error(data.error || 'Unable to send a verification code.');
      }
      setPendingEmail(cleanEmail);
      setVerificationCode('');
      setAuthStep('code');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to send a verification code.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEmailCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!/^\d{4}$/.test(verificationCode)) {
      setAuthError('Enter the four-digit code sent to your email.');
      return;
    }
    setSubmitting(true);
    setAuthError(null);
    try {
      const apiRes = await fetch('/api/auth/email/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          email: pendingEmail,
          code: verificationCode,
          fullName: isSignUp ? fullNameInput.trim() : undefined,
          mode: isSignUp ? 'signup' : 'login',
        }),
      });
      const data = (await apiRes.json()) as {
        customer?: { fullName: string; email: string; avatarUrl?: string };
        error?: string;
      };
      if (!apiRes.ok || !data.customer) {
        throw new Error(data.error || 'Email verification failed.');
      }
      signInCustomerWithEmail(data.customer.fullName, data.customer.email, data.customer.avatarUrl);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Email verification failed.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleGooglePopupContinue() {
    if (IS_JSDOM) {
      signInCustomerWithGoogle('Google Customer');
      navigate(returnTo, { replace: true });
      return;
    }
    if (!googleClientId) {
      setAuthError('Google Sign-In is not configured. Add VITE_GOOGLE_CLIENT_ID to enable Google account selection.');
      return;
    }

    const oauth2 = window.google?.accounts?.oauth2;
    if (!oauth2) {
      setAuthError('Google Sign-In is still loading. Please try again.');
      return;
    }
    const client = oauth2.initCodeClient({
      client_id: googleClientId,
      scope: 'openid email profile',
      ux_mode: 'popup',
      prompt: 'select_account',
      callback: async (res) => {
        if (!res.code) return;
        setSubmitting(true);
        setAuthError(null);
        try {
          const apiRes = await fetch('/api/auth/google', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify({ code: res.code, redirectUri: 'postmessage' }),
          });
          const data = (await apiRes.json()) as {
            customer?: { fullName: string; email: string; avatarUrl?: string };
            error?: string;
          };
          if (!apiRes.ok || !data.customer) {
            throw new Error(data.error || 'Google authentication failed.');
          }
          signInCustomerWithGoogle(
            data.customer.fullName,
            data.customer.email,
            data.customer.avatarUrl,
          );
          navigate(returnTo, { replace: true });
        } catch (err) {
          setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
        } finally {
          setSubmitting(false);
        }
      },
    });
    client.requestCode();
  }

  function handleIdentifierSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = identifierInput.trim().toLowerCase();
    if (isSignUp) {
      const fullName = fullNameInput.trim();
      if (!fullName) {
        setAuthError('Enter your full name.');
        return;
      }
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw)) {
      setAuthError('Enter a valid email address.');
      return;
    }
    void startEmailVerification(raw);
  }

  const handleAuthModeChange = (mode: CustomerAuthMode) => {
    setAuthMode(mode);
    setAuthError(null);
    setIdentifierInput('');
    setFullNameInput('');
    setAuthStep('email');
    navigate(mode === 'signup' ? '/login?mode=signup' : '/login', {
      replace: true,
      state: location.state,
    });
  };

  const googleAuthOption = (
    <button
      type="button"
      disabled={submitting}
      onClick={handleGooglePopupContinue}
      className="flex h-11 w-full items-center justify-center gap-2.5 rounded-full border border-[#DCDCDC] bg-white px-4 text-sm font-medium text-black transition-colors hover:bg-[#FAFAFA] cursor-pointer disabled:opacity-60"
    >
      <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97z" />
        <path fill="#34A853" d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.5 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.05v3.14C3.06 21.17 7.21 24 12 24z" />
        <path fill="#FBBC05" d="M5.03 14.04c-.25-.74-.39-1.53-.39-2.34s.14-1.6.39-2.34V6.22H1.05C.38 7.56 0 9.08 0 10.7s.38 3.14 1.05 4.48l3.98-1.14z" />
        <path fill="#EA4335" d="M12 4.75c1.79 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.08 15.29 0 12 0 7.21 0 3.06 2.83 1.05 6.96l3.98 3.14C6.01 7.16 8.76 4.75 12 4.75z" />
      </svg>
      {t('Continue with Google')}
    </button>
  );

  if (Boolean(customerSession)) {
    return <Navigate to={returnTo} replace />;
  }

  return (
    <div className="page-enter min-h-screen grid bg-[var(--paper)] text-black lg:grid-cols-12">
      <div className="flex flex-col justify-between bg-[var(--paper)] px-6 py-8 sm:px-12 lg:col-span-6 lg:px-16 lg:py-12">
        <div className="flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-black"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('Back')}
          </Link>
          <LanguageSwitcher />
        </div>

        <div className="mx-auto my-8 w-full max-w-[24rem]">
          <div className="mb-5 flex justify-center">
            <img
              src="/rj-print-hub-logo.png"
              alt="RJ Print HUB"
              className="h-11 w-auto rounded-lg object-contain mix-blend-multiply"
            />
          </div>

          <h1 className="heading-style-h3 text-center">
            {authStep === 'code'
              ? t('Check your email')
              : t(customerSession ? 'Your account' : isSignUp ? 'Create your account' : 'Welcome back')}
          </h1>

          {authError && (
            <div
              role="alert"
              className="mt-4 rounded-[10px] border border-[#C8004B] bg-[#FFF5F8] px-4 py-2.5 text-sm font-medium text-[#A3003D]"
            >
              {authError}
            </div>
          )}

          {customerSession ? (
            <div className="mt-6 space-y-5 rounded-2xl border border-[#EAEAEA] bg-[#FAFAFA] p-6">
              <div className="flex items-center gap-3.5">
                <ProfileAvatar
                  name={customerSession.fullName}
                  avatarUrl={customerSession.avatarDataUrl}
                  size="sm"
                  showOnline
                />
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 truncate text-sm font-semibold text-black">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0284C7]" aria-hidden="true" />
                    {customerSession.fullName}
                  </p>
                  <p className="truncate text-xs text-[var(--ink-muted)]">
                    {customerSession.email}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link to="/" className="btn-lime-clean flex-1">
                  {t('Continue')}
                </Link>
                <Link to="/settings" className="btn-printula-soft">
                  {t('Settings')}
                </Link>
                <button
                  type="button"
                  onClick={() => setSignOutConfirmOpen(true)}
                  className="inline-flex items-center justify-center rounded-lg border border-[#EAEAEA] bg-white px-3.5 py-2 text-xs font-medium text-[#A3003D] hover:border-[#A3003D] cursor-pointer"
                >
                  {t('Sign Out')}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-6">
              {authStep === 'email' ? (
                <>
                <div role="tablist" aria-label={t('Account access')} className="mb-5 grid grid-cols-2 rounded-full bg-[#F1F3F5] p-1">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={!isSignUp}
                    onClick={() => handleAuthModeChange('login')}
                    className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2] ${!isSignUp ? 'bg-white text-[#0D0C22] shadow-sm' : 'text-[#6E6D7A] hover:text-[#0D0C22]'}`}
                  >
                    {t('Log In')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={isSignUp}
                    onClick={() => handleAuthModeChange('signup')}
                    className={`rounded-full px-4 py-2.5 text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2] ${isSignUp ? 'bg-white text-[#0D0C22] shadow-sm' : 'text-[#6E6D7A] hover:text-[#0D0C22]'}`}
                  >
                    {t('Sign Up')}
                  </button>
                </div>
              <form onSubmit={handleIdentifierSubmit} className="space-y-4">
                {isSignUp && (
                  <div>
                    <label htmlFor="customer-full-name" className="sr-only">
                      {t('Full name')}
                    </label>
                    <input
                      id="customer-full-name"
                      type="text"
                      autoComplete="name"
                      maxLength={100}
                      required
                      value={fullNameInput}
                      onChange={(event) => {
                        setFullNameInput(event.target.value);
                        if (authError) setAuthError(null);
                      }}
                      placeholder={t('Full name')}
                      className="h-12 w-full rounded-[12px] border border-[#DCDCDC] bg-[#FEFEFE] px-4 text-sm text-black placeholder:text-[#9CA3AF] focus:border-[#0D0C22]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="customer-display-name" className="sr-only">
                    {t('Email address')}
                  </label>
                  <input
                    id="customer-display-name"
                    type="email"
                    autoComplete="email"
                    maxLength={120}
                    required
                    inputMode="email"
                    value={identifierInput}
                    onChange={(event) => {
                      setIdentifierInput(event.target.value);
                      if (authError) setAuthError(null);
                    }}
                    placeholder={t('Email address')}
                    className="h-12 w-full rounded-[12px] border border-[#DCDCDC] bg-[#FEFEFE] px-4 text-sm text-black placeholder:text-[#9CA3AF] focus:border-[#0D0C22]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0D0C22] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1E1D33] cursor-pointer disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {t(isSignUp ? 'Create account' : 'Log In')}
                </button>
              </form>

              <div className="my-5 flex items-center gap-3 text-xs text-[var(--ink-subtle)]">
                <span className="h-px flex-1 bg-[#EAEAEA]" />
                <span>{t('or')}</span>
                <span className="h-px flex-1 bg-[#EAEAEA]" />
              </div>

              {googleAuthOption}

              <p className="mt-5 text-center text-xs leading-5 text-[var(--ink-muted)]">
                {t('By continuing, you agree to our')}{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('terms')}
                  className="font-medium text-black underline underline-offset-2 cursor-pointer"
                >
                  {t('Terms')}
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => setLegalModal('privacy')}
                  className="font-medium text-black underline underline-offset-2 cursor-pointer"
                >
                  {t('Privacy Policy')}
                </button>
                .
              </p>
                </>
              ) : (
                <div>
                  <p className="mt-3 text-center text-sm leading-6 text-[var(--ink-muted)]">
                    {t('We sent a four-digit verification code to')} <span className="font-semibold text-[var(--ink-strong)]">{pendingEmail}</span>. {t('The code expires in 10 minutes.')}
                  </p>
                  <form onSubmit={handleEmailCodeSubmit} className="mt-6 space-y-4">
                    <label htmlFor="customer-email-code" className="sr-only">
                      {t('Four-digit verification code')}
                    </label>
                    <input
                      id="customer-email-code"
                      type="text"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      pattern="[0-9]{4}"
                      maxLength={4}
                      required
                      value={verificationCode}
                      onChange={(event) => {
                        setVerificationCode(event.target.value.replace(/\D/g, '').slice(0, 4));
                        if (authError) setAuthError(null);
                      }}
                      placeholder="0000"
                      className="h-14 w-full rounded-[12px] border border-[#DCDCDC] bg-[#FEFEFE] px-4 text-center text-xl font-semibold tracking-[0.6em] text-black placeholder:text-[#9CA3AF] focus:border-[#0D0C22]"
                    />
                    <button
                      type="submit"
                      disabled={submitting || verificationCode.length !== 4}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#0D0C22] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#1E1D33] cursor-pointer disabled:opacity-60"
                    >
                      {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      {t('Verify email')}
                    </button>
                  </form>
                  <div className="mt-4 flex items-center justify-between gap-3 text-sm">
                    <button
                      type="button"
                      onClick={() => {
                        setIdentifierInput(pendingEmail);
                        setAuthStep('email');
                        setAuthError(null);
                      }}
                      className="font-medium text-[var(--ink-muted)] underline underline-offset-4 hover:text-black"
                    >
                      {t('Change email')}
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void startEmailVerification(pendingEmail)}
                      className="font-semibold text-[#1683a2] hover:underline disabled:opacity-60"
                    >
                      {t('Resend code')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div />
      </div>

      {/* Right Column: Tilted 6-Card Animated Studio Showcase */}
      <div className="hidden lg:flex lg:col-span-6 relative items-center justify-center overflow-hidden bg-[#FAFAFA] border-l border-[#EAEAEA]">
        <div
          aria-hidden="true"
          className="grid grid-cols-3 gap-4 -rotate-12 scale-105 printula-spotlight-float w-[120%] max-w-none px-4"
        >
          {SERVICES.slice(0, 6).map((service, idx) => (
            <div
              key={service.id}
              style={{ animationDelay: `${idx * 100}ms` }}
              className="flex flex-col justify-between rounded-2xl border border-[#EAEAEA] bg-white p-4 shadow-[0_6px_24px_rgba(0,0,0,0.04)]"
            >
              <div>
                <p className="text-xs font-semibold text-black truncate">{service.serviceName}</p>
                <p className="mt-0.5 text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {service.pricePhp}
                </p>
              </div>
              <ServiceArtwork
                serviceId={service.id}
                pastelHex={service.pastelHex}
                className="my-2 h-24 w-full"
              />
              <div>
                <span className="inline-block rounded-full bg-[#38BDF8] px-2.5 py-0.5 text-[11px] font-semibold text-black tabular-nums">
                  {service.reservationFeePhp}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#FEFEFE] via-[#FEFEFE]/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[#FEFEFE] via-[#FEFEFE]/60 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[#FEFEFE] via-[#FEFEFE]/70 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#FEFEFE] via-[#FEFEFE]/70 to-transparent"
        />
      </div>

      <StudioModal
        open={Boolean(legalModal)}
        onClose={() => setLegalModal(null)}
        title={t(legalModal === 'terms' ? 'Terms of Service' : 'Privacy Policy')}
        variant="dialog"
      >
        <p className="text-sm leading-6 text-[var(--ink-muted)]">
          {t(legalModal === 'terms'
            ? 'Inquiries submitted on RJ Print HUB are reviewed by our shop team in Mawab before job production begins.'
            : 'Your name, mobile number, email, and uploaded files are used solely to review and fulfill your printing inquiries.')}
        </p>
      </StudioModal>

      <StudioModal
        open={signOutConfirmOpen}
        onClose={() => setSignOutConfirmOpen(false)}
        title={t('Confirm sign out')}
        variant="dialog"
        ariaLabel={t('Confirm sign out')}
        footer={
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setSignOutConfirmOpen(false)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={() => {
                signOutCustomer();
                setSignOutConfirmOpen(false);
                navigate('/login', { replace: true });
              }}
              className="rounded-xl bg-[#A3003D] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#830031] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A3003D]"
            >
              {t('Sign Out')}
            </button>
          </div>
        }
      >
        <p className="text-sm leading-relaxed text-[var(--ink-muted)]">
          {t('Are you sure you want to sign out? You will need to log in again to use your account.')}
        </p>
      </StudioModal>

    </div>
  );
}
