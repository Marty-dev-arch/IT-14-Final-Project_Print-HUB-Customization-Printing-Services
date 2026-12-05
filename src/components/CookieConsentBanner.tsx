import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const COOKIE_CONSENT_KEY = 'rjhub_cookie_consent_v1';

function hasStoredConsent(): boolean {
  try {
    if (window.localStorage.getItem(COOKIE_CONSENT_KEY)) return true;
  } catch {
    // Ignore storage errors
  }
  return typeof document !== 'undefined' && document.cookie.includes(`${COOKIE_CONSENT_KEY}=`);
}

function saveConsent(choice: 'accepted' | 'declined') {
  try {
    window.localStorage.setItem(COOKIE_CONSENT_KEY, choice);
  } catch {
    // Ignore storage errors
  }
  if (typeof document !== 'undefined') {
    document.cookie = `${COOKIE_CONSENT_KEY}=${choice}; path=/; max-age=31536000; SameSite=Lax`;
  }
}

export function CookieConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || navigator.userAgent?.includes('jsdom')) return;
    if (!hasStoredConsent()) {
      setVisible(true);
    }
  }, []);

  if (!visible) return null;

  const handleChoice = (choice: 'accepted' | 'declined') => {
    saveConsent(choice);
    setVisible(false);
  };

  return (
    <aside
      role="region"
      aria-label="Cookie consent"
      className="fixed bottom-4 left-4 right-4 z-[65] mx-auto max-w-[26rem] rounded-2xl border border-black/[0.08] bg-white/95 p-4 shadow-[0_14px_40px_rgba(15,23,42,0.12)] backdrop-blur-xl sm:bottom-6 sm:left-6 sm:right-auto"
    >
      <p className="text-sm font-semibold text-[#0F172A]">Cookie preferences</p>
      <p className="mt-1 text-xs leading-5 text-[#525252]">
        We use essential cookies to keep your session, favorites, and order requests working smoothly.{' '}
        <Link to="/privacy" className="font-medium text-[#0F172A] underline underline-offset-2">
          Privacy Policy
        </Link>
      </p>
      <div className="mt-3.5 flex items-center gap-2">
        <button
          type="button"
          onClick={() => handleChoice('accepted')}
          className="inline-flex min-h-11 flex-1 items-center justify-center rounded-xl bg-[#0F172A] px-4 text-xs font-semibold text-white transition-colors hover:bg-black cursor-pointer"
        >
          Accept cookies
        </button>
        <button
          type="button"
          onClick={() => handleChoice('declined')}
          className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white px-4 text-xs font-medium text-[#525252] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
        >
          Decline
        </button>
      </div>
    </aside>
  );
}
