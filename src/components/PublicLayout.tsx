import { useEffect, useMemo, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Check, CheckCheck, ChevronDown, ClipboardList, Heart, KeyRound, Languages, Mail, MapPin, Menu, Minus, Phone, Plus, Settings, Trash2, User, X } from 'lucide-react';
import { DuotoneHeartIcon } from './DuotoneIcons';
import { useAppStore } from '../context/AppStoreContext';
import { useLanguage } from '../context/LanguageContext';
import { SHOP_EMAIL, SHOP_LOCATION, SHOP_PHONE } from '../data/services';
import { BrandLogo } from './BrandLogo';
import { InquiryChatWidget } from './InquiryChatWidget';
import { ProfileAvatar } from './ProfileAvatar';
import { SignInPromptCard } from './SignInPromptCard';
import { StudioModal } from './StudioModal';

const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/services', label: 'Services' },
  { to: '/blog', label: 'Blog' },
  { to: '/about', label: 'About' },
  { to: '/contact', label: 'Contact' },
] as const;

function notificationSeenKey(email: string) {
  return `rjhub_customer_notifications_seen_v1_${email.trim().toLowerCase()}`;
}

export function PublicLayout() {
  const { language, setLanguage, t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationsSeenAt, setNotificationsSeenAt] = useState(0);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const isProductRequestPage = location.pathname === '/request'
    || /^\/services\/[^/]+$/.test(location.pathname);
  const isProfileUtilityTab = location.pathname === '/settings'
    && ['addresses', 'password'].includes(new URLSearchParams(location.search).get('tab') ?? '');
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      typeof window.scrollTo === 'function' &&
      !navigator.userAgent?.includes('jsdom')
    ) {
      window.scrollTo(0, 0);
    }
  }, [location.pathname, location.key]);
  useEffect(() => {
    if (mobileOpen) {
      setHeaderHidden(false);
      return;
    }

    let previousScrollY = window.scrollY;
    let lastDirection = 0;
    let accumulatedScroll = 0;

    const handleScroll = () => {
      const currentScrollY = window.scrollY;
      const delta = currentScrollY - previousScrollY;
      previousScrollY = currentScrollY;

      if (currentScrollY <= 72) {
        accumulatedScroll = 0;
        setHeaderHidden(false);
        return;
      }

      const direction = Math.sign(delta);
      if (direction === 0) return;
      if (direction !== lastDirection) accumulatedScroll = 0;
      accumulatedScroll += delta;
      lastDirection = direction;

      if (accumulatedScroll >= 12) setHeaderHidden(true);
      if (accumulatedScroll <= -12) {
        setHeaderHidden(false);
        accumulatedScroll = 0;
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [mobileOpen]);
  useEffect(() => {
    if (!mobileOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileOpen]);
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname, location.key]);
  useEffect(() => {
    if (!notificationsOpen) return;

    let previousScrollY = window.scrollY;
    const closeOnScrollDown = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > previousScrollY) setNotificationsOpen(false);
      previousScrollY = currentScrollY;
    };

    window.addEventListener('scroll', closeOnScrollDown, { passive: true });
    return () => window.removeEventListener('scroll', closeOnScrollDown);
  }, [notificationsOpen]);
  const {
    services,
    inquiries,
    favoriteServiceIds,
    favoriteQuantities,
    toggleFavoriteService,
    setFavoriteQuantity,
    customerSession,
    session,
    signOutCustomer,
    signOut,
    openInquiryChat,
    isAuthenticated,
    openSignInPrompt,
  } = useAppStore();

  useEffect(() => {
    if (!customerSession?.email) {
      setNotificationsSeenAt(0);
      setNotificationsOpen(false);
      return;
    }
    try {
      const saved = Number(window.localStorage.getItem(notificationSeenKey(customerSession.email)) ?? 0);
      setNotificationsSeenAt(Number.isFinite(saved) ? saved : 0);
    } catch {
      setNotificationsSeenAt(0);
    }
  }, [customerSession?.email]);

  const favoriteServices = services.filter((service) => favoriteServiceIds.includes(service.id));
  const totalFavoriteQty = favoriteServices.reduce(
    (sum, item) => sum + (favoriteQuantities[item.id] ?? 1),
    0,
  );

  const notifications = useMemo(() => {
    if (!customerSession?.email) return [];
    const email = customerSession.email.trim().toLowerCase();
    return inquiries
      .filter((inquiry) => {
        if (inquiry.isSample || inquiry.isCustomerArchived) return false;
        return inquiry.customerContactSnapshot
          .split('·')
          .some((part) => part.trim().toLowerCase() === email);
      })
      .flatMap((inquiry) => {
        const latestShopReply = inquiry.responses
          .filter((response) => response.senderRole !== 'customer')
          .sort((first, second) => new Date(second.respondedAt).getTime() - new Date(first.respondedAt).getTime())[0];
        if (!latestShopReply && inquiry.status === 'Pending') return [];
        const activityAt = Math.max(
          latestShopReply ? new Date(latestShopReply.respondedAt).getTime() : 0,
          inquiry.status !== 'Pending' ? new Date(inquiry.updatedAt).getTime() : 0,
        );
        const serviceName = services.find((service) => service.id === inquiry.serviceId)?.serviceName ?? inquiry.serviceId;
        return [{
          id: inquiry.id,
          serviceName,
          referenceCode: inquiry.referenceCode,
          status: inquiry.status,
          message: latestShopReply?.responseText || `Your request is now ${inquiry.status.toLowerCase()}.`,
          timestamp: activityAt,
        }];
      })
      .sort((first, second) => second.timestamp - first.timestamp);
  }, [customerSession?.email, inquiries, services]);

  const unreadNotifications = notifications.filter((notification) => notification.timestamp > notificationsSeenAt).length;

  const openNotifications = () => {
    setFavoritesOpen(false);
    setProfileMenuOpen(false);
    if (!customerSession) {
      openSignInPrompt();
      return;
    }
    const next = !notificationsOpen;
    if (next) {
      const seenAt = Date.now();
      setNotificationsSeenAt(seenAt);
      try {
        window.localStorage.setItem(notificationSeenKey(customerSession.email), String(seenAt));
      } catch {
        // Notifications still work for this session when storage is unavailable.
      }
    }
    setNotificationsOpen(next);
  };

  const handleStartFavoritesChat = () => {
    const primary = favoriteServices.find((s) => Boolean(s.imageSrc)) ?? favoriteServices[0];
    if (!primary) return;

    const lines = favoriteServices.map((item) => `• ${item.serviceName} — ${item.pricePhp}`);
    const text = `I have questions about these favorite services:\n${lines.join('\n')}`;

    setFavoritesOpen(false);
    openInquiryChat(primary.id, { text });
  };
  const isSignedIn = Boolean(customerSession || session);
  const activeName = customerSession?.fullName ?? session?.admin.displayName;
  const activeEmail = customerSession?.email ?? session?.admin.email ?? '';
  const activeAvatar = customerSession?.avatarDataUrl ?? session?.admin.avatarDataUrl;

  const confirmSignOut = () => {
    signOutCustomer();
    signOut();
    setLogoutConfirmOpen(false);
    setProfileMenuOpen(false);
    navigate('/login', { replace: true });
  };

  return (
    <div className={`min-h-screen flex flex-col bg-[var(--paper)] text-[var(--ink)] ${location.pathname === '/' ? 'home-ambient-shell' : ''}`}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-black focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg">
        {t('Skip to content')}
      </a>
      <header className={`public-header-scroll printula-header-enter sticky top-0 z-40 border-b border-transparent bg-transparent${headerHidden ? ' is-hidden' : ''}`}>
        <div className="public-header-content relative mx-auto flex max-w-[102rem] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          {/* Left: Clean RJ Print HUB Logo Only */}
          <div className="flex items-center shrink-0">
            <Link to="/" className="flex items-center rounded-md" aria-label="RJ Print HUB Home">
              <BrandLogo size="lg" className="public-header-brand" />
            </Link>
          </div>

          {/* Center: Printula 5-link Nav with hover underline */}
          <nav aria-label="Primary navigation" className="primary-nav-glass hidden lg:flex items-center gap-9">
            {NAV_LINKS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `nav-link-printula text-base font-medium transition-colors ${isActive ? 'text-black font-semibold' : 'text-[#151515] hover:text-black'
                  }`
                }
              >
                {t(item.label)}
              </NavLink>
            ))}
          </nav>

          {/* Right: Customer notifications + profile menu */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="relative max-[360px]:hidden">
              <button
                type="button"
                onClick={openNotifications}
                aria-expanded={notificationsOpen}
                aria-label={unreadNotifications ? `${t('Notifications')}, ${unreadNotifications} ${t('unread')}` : t('Notifications')}
                title={t('Notifications')}
                className={`relative inline-flex h-11 w-11 items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${notificationsOpen
                  ? 'border-transparent bg-[#38BDF8] text-black'
                  : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-strong)] hover:border-transparent hover:bg-[#38BDF8]'
                  }`}
              >
                <Bell className="h-5 w-5" aria-hidden="true" />
                {unreadNotifications > 0 && customerSession && (
                  <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-white bg-[#ec4899] px-1 text-[11px] font-bold leading-none text-white tabular-nums">
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </span>
                )}
              </button>

              {notificationsOpen && customerSession && (
                <div className="absolute right-0 top-full z-50 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[var(--line)] bg-white shadow-[0_18px_48px_rgba(24,55,69,0.16)]">
                  <div className="flex items-center justify-between border-b border-[#edf1f3] px-4 py-3.5">
                    <div>
                      <h2 className="text-sm font-bold text-[#17242b]">{t('Notifications')}</h2>
                      <p className="mt-0.5 text-xs text-[#71838b]">{t('Updates on your service requests')}</p>
                    </div>
                    <CheckCheck size={18} className="text-[#1683a2]" aria-hidden="true" />
                  </div>
                  {notifications.length ? (
                    <ul className="max-h-80 divide-y divide-[#edf1f3] overflow-y-auto">
                      {notifications.slice(0, 8).map((notification) => (
                        <li key={notification.id}>
                          <Link
                            to="/requests"
                            onClick={() => setNotificationsOpen(false)}
                            className="block px-4 py-3.5 transition-colors hover:bg-[#f6fafb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#159ac0]"
                          >
                            <span className="flex items-start gap-3">
                              <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.timestamp > notificationsSeenAt ? 'bg-[#ec4899]' : 'bg-[#cbd5d9]'}`} />
                              <span className="min-w-0 flex-1">
                                <span className="block text-sm font-semibold text-[#263942]">{notification.serviceName}</span>
                                <span className="mt-0.5 block text-xs font-medium text-[#1683a2]">{t('Request')} {notification.referenceCode} · {t(notification.status)}</span>
                                <span className="mt-1 line-clamp-2 block text-xs leading-5 text-[#71838b]">{notification.message || t('The shop updated your request.')}</span>
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <Bell size={22} className="mx-auto text-[#9aabb2]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold text-[#344952]">{t('You’re all caught up')}</p>
                      <p className="mt-1 text-xs text-[#71838b]">{t('Shop updates on your requests will appear here.')}</p>
                    </div>
                  )}
                  <Link
                    to="/requests"
                    onClick={() => setNotificationsOpen(false)}
                    className="block border-t border-[#edf1f3] px-4 py-3 text-center text-sm font-semibold text-[#117d9b] transition-colors hover:bg-[#f6fafb]"
                  >
                    {t('View all requests')}
                  </Link>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (!isAuthenticated) {
                  setProfileMenuOpen(false);
                  openSignInPrompt();
                  return;
                }
                setFavoritesOpen((prev) => !prev);
                setProfileMenuOpen(false);
              }}
              aria-expanded={favoritesOpen}
              aria-label={`Favorite services (${favoriteServices.length})`}
              title="Favorite Services"
              className={`relative inline-flex h-11 w-11 items-center justify-center rounded-[10px] border transition-colors cursor-pointer ${favoritesOpen
                ? 'border-transparent bg-[#38BDF8] text-black'
                : 'border-[var(--line)] bg-[var(--surface-soft)] text-[var(--ink-strong)] hover:border-transparent hover:bg-[#38BDF8]'
                }`}
            >
              <DuotoneHeartIcon
                filled={favoriteServices.length > 0}
                className={`h-5 w-5 ${favoriteServices.length > 0 ? 'text-black' : ''}`}
                aria-hidden="true"
              />
              {favoriteServices.length > 0 && (
                <span className="absolute -right-1.5 -top-1.5 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full border border-white bg-[#38BDF8] px-1 text-[11px] font-bold leading-none text-black tabular-nums">
                  {favoriteServices.length}
                </span>
              )}
            </button>

            {/* Click Profile Avatar Trigger & Menu Card */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileMenuOpen((prev) => !prev);
                  setSettingsMenuOpen(false);
                  setLanguageMenuOpen(false);
                  setFavoritesOpen(false);
                }}
                aria-expanded={profileMenuOpen}
                aria-label={t('Open profile')}
                title={t('Open profile')}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full cursor-pointer"
              >
                <ProfileAvatar
                  name={isSignedIn ? activeName : undefined}
                  avatarUrl={activeAvatar}
                  size="sm"
                  showOnline={isSignedIn}
                />
              </button>

              {profileMenuOpen && (
                <div className="absolute right-0 top-full z-50 pt-2">
                  <div
                    role="menu"
                    aria-label={t('Profile menu')}
                    className="profile-menu-scroll dropdown-glide-enter max-h-[min(80dvh,42rem)] w-64 overflow-y-auto rounded-2xl border border-[var(--line)] bg-[#FEFEFE] p-5 press-shadow"
                  >
                    <div className="flex flex-col items-center text-center">
                      <ProfileAvatar
                        name={isSignedIn ? activeName : undefined}
                        avatarUrl={activeAvatar}
                        size="md"
                        showOnline={isSignedIn}
                      />
                      {isSignedIn && (
                        <>
                          <p className="mt-3 text-base font-semibold text-black">{activeName}</p>
                          <p className="mt-0.5 text-xs text-[var(--ink-muted)] truncate max-w-full">
                            {activeEmail}
                          </p>
                        </>
                      )}
                    </div>

                    {isSignedIn ? (
                    <div className="mt-5 space-y-1">
                      <Link
                        to="/settings"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black"
                      >
                        <User className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                        {t('My Account')}
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setProfileMenuOpen(false);
                          if (!isAuthenticated) {
                            openSignInPrompt();
                            return;
                          }
                          setFavoritesOpen(true);
                        }}
                        className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black cursor-pointer"
                      >
                        <span className="flex items-center gap-3">
                          <Heart className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                          <span>{t('Favorite Services')}</span>
                        </span>
                        <span className="font-mono-code text-xs text-[var(--ink-muted)]">
                          {favoriteServices.length}
                        </span>
                      </button>

                      <Link
                        to="/requests"
                        role="menuitem"
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black"
                      >
                        <ClipboardList className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                        {t('View Request')}
                      </Link>

                      <button
                        type="button"
                        role="menuitem"
                        aria-haspopup="menu"
                        aria-expanded={settingsMenuOpen}
                        onClick={() => {
                          setSettingsMenuOpen((open) => !open);
                          setLanguageMenuOpen(false);
                        }}
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black cursor-pointer"
                      >
                        <Settings className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                        <span className="flex-1">{t('Settings')}</span>
                        <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${settingsMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                      </button>
                      {settingsMenuOpen && (
                        <div role="group" aria-label={t('Settings')} className="ml-5 space-y-1 border-l border-[var(--line)] pl-3">
                          <Link
                            to="/settings?tab=addresses"
                            role="menuitem"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setSettingsMenuOpen(false);
                              setLanguageMenuOpen(false);
                            }}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black"
                          >
                            <MapPin className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                            {t('Addresses')}
                          </Link>
                          <Link
                            to="/settings?tab=password"
                            role="menuitem"
                            onClick={() => {
                              setProfileMenuOpen(false);
                              setSettingsMenuOpen(false);
                              setLanguageMenuOpen(false);
                            }}
                            className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black"
                          >
                            <KeyRound className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                            {t('Change Password')}
                          </Link>
                          <button
                            type="button"
                            role="menuitem"
                            aria-haspopup="menu"
                            aria-expanded={languageMenuOpen}
                            onClick={() => setLanguageMenuOpen((open) => !open)}
                            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black cursor-pointer"
                          >
                            <Languages className="h-4 w-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
                            <span className="flex-1">{t('Language')}</span>
                            <span className="text-xs text-[var(--ink-muted)]">{t(language === 'en' ? 'English' : 'Tagalog')}</span>
                            <ChevronDown className={`h-4 w-4 shrink-0 text-[var(--ink-muted)] transition-transform ${languageMenuOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
                          </button>
                          {languageMenuOpen && (
                            <div role="menu" aria-label={t('Choose language')} className="ml-5 border-l border-[var(--line)] pl-3">
                              {(['en', 'tl'] as const).map((option) => {
                                const selected = language === option;
                                const label = option === 'en' ? 'English' : 'Tagalog';
                                return (
                                  <button
                                    key={option}
                                    type="button"
                                    role="menuitemradio"
                                    aria-checked={selected}
                                    lang={option === 'tl' ? 'tl-PH' : 'en'}
                                    onClick={() => {
                                      setLanguage(option);
                                      setLanguageMenuOpen(false);
                                    }}
                                    className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-[var(--ink-strong)] hover:bg-[var(--surface-soft)] hover:text-black cursor-pointer"
                                  >
                                    {t(label)}
                                    {selected && <Check className="h-4 w-4 text-[#1683a2]" aria-hidden="true" />}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    ) : (
                      <div className="mt-5 grid grid-cols-2 gap-2">
                        <Link
                          to="/login"
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className="inline-flex items-center justify-center rounded-full bg-[#0D0C22] px-3 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1E1D33] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
                        >
                          {t('Log In')}
                        </Link>
                        <Link
                          to="/login?mode=signup"
                          role="menuitem"
                          onClick={() => setProfileMenuOpen(false)}
                          className="inline-flex items-center justify-center rounded-full border border-[var(--line)] bg-white px-3 py-2.5 text-sm font-semibold text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
                        >
                          {t('Sign Up')}
                        </Link>
                      </div>
                    )}

                    {isSignedIn && (
                      <div className="mt-3 border-t border-[var(--line)] pt-3 space-y-1">
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setProfileMenuOpen(false);
                            setLogoutConfirmOpen(true);
                          }}
                          className="block w-full rounded-lg px-3 py-2 text-left text-sm font-medium text-[#A3003D] hover:bg-[#FFF5F8] cursor-pointer"
                        >
                          {t('Sign Out')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>


            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-controls="public-mobile-navigation"
              aria-label={t(mobileOpen ? 'Close navigation menu' : 'Open navigation menu')}
              className="inline-flex h-11 w-11 items-center justify-center rounded-[10px] border border-[var(--line)] bg-[var(--surface-soft)] text-black lg:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          </div>

          {/* Webflow Half-Screen Right Favorites Drawer (Text & Quantity Focused) */}
          <StudioModal
            open={favoritesOpen}
            onClose={() => setFavoritesOpen(false)}
            title={`${t('Favorites')} (${favoriteServices.length})`}
            variant="drawer"
            widthClass="max-w-[34rem] sm:max-w-[38rem]"
            ariaLabel={t('Saved favorite services')}
            footer={
              favoriteServices.length > 0 ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-base">
                    <span className="font-medium text-[var(--ink-muted)]">{t('Total Quantity')}</span>
                    <span className="font-semibold text-black tabular-nums">
                      {totalFavoriteQty} {totalFavoriteQty === 1 ? 'pc' : 'pcs'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleStartFavoritesChat}
                    className="btn-lime-clean w-full font-semibold"
                  >
                  {t('Start Inquiry Chat')}
                  </button>
                </div>
              ) : (
                <Link
                  to="/services"
                  onClick={() => setFavoritesOpen(false)}
                  className="btn-lime-clean w-full font-semibold"
                >
                  {t('Browse Services')}
                </Link>
              )
            }
          >
            {favoriteServices.length === 0 ? (
              <div className="py-14 text-center">
                <p className="text-base text-[var(--ink-muted)]">
                  {t('No favorite services saved yet.')}
                </p>
              </div>
            ) : (
              <ul className="space-y-3.5">
                {favoriteServices.map((service) => {
                  const qty = favoriteQuantities[service.id] ?? 1;
                  return (
                    <li
                      key={service.id}
                      className="flex items-center justify-between gap-4 rounded-xl border border-[#EAEAEA] bg-[#FAFAFA] p-5"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-lg font-semibold leading-snug text-black">
                          {t(service.serviceName)}
                        </p>
                        <p className="mt-1 text-base font-semibold text-[#151515] tabular-nums">
                          {service.pricePhp}
                        </p>
                        <p className="mt-0.5 text-sm text-[var(--ink-muted)] tabular-nums">
                          {service.reservationFeePhp}
                          {service.sizeNote ? ` · ${service.sizeNote}` : ''}
                        </p>
                        <button
                          type="button"
                          onClick={() => toggleFavoriteService(service.id)}
                          aria-label={`${t('Remove')} ${t(service.serviceName)} ${t('from favorites')}`}
                          className="mt-2.5 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-2 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                          {t('Remove')}
                        </button>
                      </div>

                      <div className="flex shrink-0 items-center rounded-lg border border-[#EAEAEA] bg-white">
                        <button
                          type="button"
                          onClick={() => setFavoriteQuantity(service.id, qty - 1)}
                          aria-label={`${t('Decrease quantity for')} ${t(service.serviceName)}`}
                          className="flex h-11 w-11 items-center justify-center text-[#525252] hover:bg-[#FAFAFA] hover:text-black cursor-pointer"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <input
                          type="number"
                          min={1}
                          max={999}
                          value={qty}
                          onChange={(e) => setFavoriteQuantity(service.id, Number(e.target.value))}
                          aria-label={`${t('Quantity for')} ${t(service.serviceName)}`}
                          className="h-11 w-12 border-x border-[#EAEAEA] bg-white text-center text-base font-semibold text-black tabular-nums focus:border-[#3898EC]"
                        />
                        <button
                          type="button"
                          onClick={() => setFavoriteQuantity(service.id, qty + 1)}
                          aria-label={`${t('Increase quantity for')} ${t(service.serviceName)}`}
                          className="flex h-11 w-11 items-center justify-center text-[#525252] hover:bg-[#FAFAFA] hover:text-black cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </StudioModal>
        </div>

        <div id="public-mobile-navigation" className={`${mobileOpen ? 'block' : 'hidden'} max-h-[calc(100dvh-5rem)] overflow-y-auto border-t border-[var(--line)] bg-[var(--paper)] px-4 py-4 lg:hidden`}>
            <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
              {NAV_LINKS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  onClick={() => setMobileOpen(false)}
                  className={({ isActive }) =>
                    `min-h-11 rounded-lg px-3 py-3 text-base font-medium ${isActive ? 'bg-[var(--surface-soft)] text-black font-semibold' : 'text-[#151515]'
                    }`
                  }
                >
                    {t(item.label)}
                </NavLink>
              ))}
              {isSignedIn ? (
                <>
                  <Link
                    to="/settings"
                    onClick={() => setMobileOpen(false)}
                    className="min-h-11 rounded-lg px-3 py-3 text-base font-medium text-[#151515]"
                  >
                    {t('Settings')}
                  </Link>
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-printula mt-2 w-full"
                  >
                    {activeName ?? t('Account')}
                  </Link>
                </>
              ) : (
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link
                    to="/login"
                    onClick={() => setMobileOpen(false)}
                    className="btn-printula w-full"
                  >
                    {t('Log In')}
                  </Link>
                  <Link
                    to="/login?mode=signup"
                    onClick={() => setMobileOpen(false)}
                    className="inline-flex w-full items-center justify-center rounded-full border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-semibold text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)]"
                  >
                    {t('Sign Up')}
                  </Link>
                </div>
              )}
            </nav>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 scroll-mt-24">
        <div key={`${location.pathname}-${location.key}`} className="page-enter">
          <Outlet />
        </div>
      </main>

      <InquiryChatWidget />
      <SignInPromptCard />

      {location.pathname !== '/requests' && !isProductRequestPage && !isProfileUtilityTab && (
      <footer className="border-t border-[var(--line)] bg-[var(--paper)]">
        <div className="mx-auto max-w-[102rem] px-4 py-12 sm:px-6 space-y-10">
          {/* Printula-style 3 contact strip with lime square tiles */}
          <div className="grid gap-6 sm:grid-cols-3">
            <div className="printula-footer-item flex items-center gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#38BDF8] text-black">
                <Mail className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">{t('Email')}</p>
                <p className="text-sm font-semibold text-black">{SHOP_EMAIL}</p>
              </div>
            </div>

            <div className="printula-footer-item flex items-center gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#38BDF8] text-black">
                <Phone className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">{t('Phone')}</p>
                <p className="text-sm font-semibold text-black">{SHOP_PHONE}</p>
              </div>
            </div>

            <div className="printula-footer-item flex items-center gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] bg-[#38BDF8] text-black">
                <MapPin className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-xs font-medium text-[var(--ink-muted)]">{t('Location')}</p>
                <p className="text-sm font-semibold text-black">{SHOP_LOCATION}</p>
              </div>
            </div>
          </div>

          <div className="grid gap-8 border-t border-[var(--line)] pt-10 md:grid-cols-12">
            <div className="md:col-span-5">
              <BrandLogo size="md" />
              <p className="mt-3 max-w-xs text-sm leading-6 text-[var(--ink-muted)]">
                {t('Custom printing and personalization in ')}{SHOP_LOCATION}.
              </p>
            </div>

            <div className="md:col-span-2">
              <p className="text-sm font-semibold text-black">{t('Pages')}</p>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
                <li>
                  <Link to="/" className="hover:text-black">
                    {t('Home')}
                  </Link>
                </li>
                <li>
                  <Link to="/about" className="hover:text-black">
                    {t('About')}
                  </Link>
                </li>
                <li>
                  <Link to="/services" className="hover:text-black">
                    {t('Services')}
                  </Link>
                </li>
                <li>
                  <Link to="/blog" className="hover:text-black">
                    {t('Blog')}
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-black">
                    {t('Contact')}
                  </Link>
                </li>
              </ul>
            </div>

            <div className="md:col-span-3">
              <p className="text-sm font-semibold text-black">{t('Services')}</p>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
                <li>
                  <button
                    type="button"
                    onClick={() => openInquiryChat('lamination')}
                    className="hover:text-black cursor-pointer"
                  >
                    {t('Lamination')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openInquiryChat('souvenir-making')}
                    className="hover:text-black cursor-pointer"
                  >
                    {t('Souvenir Making')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openInquiryChat('document-printing')}
                    className="hover:text-black cursor-pointer"
                  >
                    {t('Document Printing')}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openInquiryChat('mug-customization')}
                    className="hover:text-black cursor-pointer"
                  >
                    {t('Quaff Mug - Customize')}
                  </button>
                </li>
              </ul>
            </div>

            <div className="md:col-span-2">
              <p className="text-sm font-semibold text-black">{t('Direct Access')}</p>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ink-muted)]">
                <li>
                  <button
                    type="button"
                    onClick={() => openInquiryChat()}
                    className="hover:text-black cursor-pointer"
                  >
                    {t('Inquiry Chat')}
                  </button>
                </li>
                <li>
                  <Link to="/settings" className="hover:text-black">
                    {t('Profile Settings')}
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-black">
                    {t('Account Sign In')}
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[var(--line)] pt-6 text-xs text-[var(--ink-subtle)]">
            <span>RJ Print HUB · Est. 2023</span>
            <span>{t('Customer Inquiry & Records System')}</span>
          </div>
        </div>
      </footer>
      )}

      <StudioModal
        open={logoutConfirmOpen}
        onClose={() => setLogoutConfirmOpen(false)}
        title={t('Confirm sign out')}
        variant="dialog"
        ariaLabel={t('Confirm sign out')}
        footer={
          <div className="flex justify-end gap-2.5">
            <button
              type="button"
              onClick={() => setLogoutConfirmOpen(false)}
              className="rounded-xl border border-[var(--line)] bg-white px-4 py-2.5 text-sm font-medium text-[var(--ink-strong)] transition-colors hover:bg-[var(--surface-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1683a2]"
            >
              {t('Cancel')}
            </button>
            <button
              type="button"
              onClick={confirmSignOut}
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
