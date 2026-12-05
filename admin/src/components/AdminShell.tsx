import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { AdminModal } from './AdminModal';
import {
  Bell,
  CheckCheck,
  ClipboardCheck,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  HelpCircle,
  Images,
  LogOut,
  Settings,
  Menu,
  Printer,
  Search,
  UserRound,
  Wrench,
  X,
} from 'lucide-react';
import {
  DuotoneClientsIcon,
  DuotoneHomeIcon,
  DuotoneMessageIcon,
} from './DuotoneIcons';
import { useAdminAuth } from '../context/AdminAuthContext';
import { apiRequest, clearAdminApiCache, formatDateTime, prefetchAdminPageData, SERVICE_NAMES } from '../lib/api';
import { ADMIN_NOTIFICATION_COUNTS_CHANGED } from '../lib/adminNotificationEvents';
import { startVisiblePolling } from '../lib/visiblePolling';
import type { InquiryItem } from '../types';

const NAV_ITEMS = [
  { to: '/dashboard', label: 'Dashboard', icon: DuotoneHomeIcon },
  { to: '/order-request', label: 'Order Requests', icon: ClipboardCheck },
  { to: '/messages', label: 'Messages / Chat', icon: DuotoneMessageIcon },
  { to: '/clients', label: 'Customer Records', icon: DuotoneClientsIcon },
  { to: '/services-setup', label: 'Services Setup', icon: Wrench, ownerOnly: true },
  { to: '/blog-photos', label: 'Blog Photos', icon: Images },
  { to: '/users', label: 'User Management', icon: UserRound },
] as const;

function adminNavHref(path: string): string {
  return path === '/order-request' ? '/order-request?status=Pending' : path;
}

const GUIDE_SECTIONS = [
  {
    id: 'dashboard',
    title: 'Dashboard Overview',
    body: 'Track incoming inquiries, pending queue count, daily/weekly/monthly inquiry flow chart, and newly arrived unseen customer messages.',
  },
  {
    id: 'messages',
    title: 'Messages / Chat',
    body: 'View customer conversations, reply with text or emojis, and attach photos. Order requests are handled separately in Order Requests.',
  },
  {
    id: 'requests',
    title: 'Order Requests',
    body: 'Search and filter all customer requests, including archived requests, then open any request to review its conversation.',
  },
  {
    id: 'clients',
    title: 'Customer Records',
    body: 'Review customers with at least one completed order and open their completed-order history. New customers appear here after their first order is marked Completed.',
  },
  {
    id: 'users',
    title: 'User Management',
    body: 'See every customer account created on the website, including accounts that have not placed an order yet.',
  },
  {
    id: 'settings',
    title: 'Settings',
    body: 'Update your security PIN, manage multi-factor authentication, and review or revoke active administrator sessions.',
  },
  {
    id: 'services',
    title: 'Services Setup',
    body: 'Owners can change service names, descriptions, categories, prices, reservation fees, appearance, and customer visibility. Numeric base prices update automatic inquiry estimates.',
  },
  {
    id: 'blog-photos',
    title: 'Blog Photos',
    body: 'Owners can upload optimized studio or product photos, add captions and alt text, publish or hide photos, and remove them from the customer Blog page.',
  },
] as const;

function isUnreadForAdmin(inquiry: InquiryItem): boolean {
  const lastAdminReply = [...inquiry.responses].reverse().find((response) => response.senderRole === 'admin');
  const lastCustomerMessage = [...inquiry.responses].reverse().find((response) => response.senderRole === 'customer');
  const latestCustomerAt = new Date(lastCustomerMessage?.respondedAt ?? inquiry.submittedAt).getTime();

  if (lastAdminReply && new Date(lastAdminReply.respondedAt).getTime() >= latestCustomerAt) return false;
  if (inquiry.adminSeenAt && new Date(inquiry.adminSeenAt).getTime() >= latestCustomerAt) return false;
  return true;
}

function getLatestCustomerMessage(inquiry: InquiryItem): string {
  const latestCustomerMessage = [...inquiry.responses].reverse().find((response) => response.senderRole === 'customer');
  return latestCustomerMessage?.responseText || inquiry.message;
}

export function AdminShell() {
  const { admin, stage, loading, logout } = useAdminAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [openGuideId, setOpenGuideId] = useState<string>('dashboard');
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [profileDetailsOpen, setProfileDetailsOpen] = useState(false);
  const [profileCardPosition, setProfileCardPosition] = useState<{ left: number; top: number; width: number } | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notificationInquiries, setNotificationInquiries] = useState<InquiryItem[]>([]);
  const [orderRequestCount, setOrderRequestCount] = useState(0);
  const profileButtonRef = useRef<HTMLButtonElement>(null);
  const notificationPanelRef = useRef<HTMLDivElement>(null);

  const unreadNotifications = useMemo(
    () => notificationInquiries.filter(isUnreadForAdmin),
    [notificationInquiries],
  );
  const newRequestCount = useMemo(
    () => unreadNotifications.filter((inquiry) => inquiry.serviceId !== 'General Inquiry').length,
    [unreadNotifications],
  );
  const unreadMessageCount = useMemo(
    () => unreadNotifications.filter((inquiry) => inquiry.serviceId === 'General Inquiry').length,
    [unreadNotifications],
  );

  const notificationItems = useMemo(
    () => [...unreadNotifications]
      .sort((first, second) => new Date(second.updatedAt).getTime() - new Date(first.updatedAt).getTime())
      .slice(0, 8),
    [unreadNotifications],
  );

  useEffect(() => {
    if (stage !== 'authenticated' || !admin?.id) clearAdminApiCache();
  }, [stage, admin?.id]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setGuideOpen(false);
        setLogoutModalOpen(false);
        setProfileMenuOpen(false);
        setProfileDetailsOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (stage !== 'authenticated' || !admin?.id) return;

    let active = true;
    const loadNotifications = async () => {
      try {
        const [messages, requests] = await Promise.all([
          apiRequest<{ inquiries: InquiryItem[] }>('/api/admin/inquiries?folder=active'),
          apiRequest<{ inquiries: InquiryItem[] }>('/api/admin/inquiries?folder=order-requests&status=All'),
        ]);
        if (active) {
          setNotificationInquiries([...messages.inquiries, ...requests.inquiries]);
          setOrderRequestCount(requests.inquiries.length);
        }
      } catch {
        // Keep the last notification snapshot available while the API reconnects.
      }
    };
    window.addEventListener(ADMIN_NOTIFICATION_COUNTS_CHANGED, loadNotifications);

    void loadNotifications();
    const stopPolling = startVisiblePolling(loadNotifications, 5000);
    return () => {
      active = false;
      window.removeEventListener(ADMIN_NOTIFICATION_COUNTS_CHANGED, loadNotifications);
      stopPolling();
    };
  }, [stage, admin?.id]);

  useEffect(() => {
    if (!notificationsOpen) return;

    let previousScrollY = window.scrollY;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!notificationPanelRef.current?.contains(event.target as Node)) {
        setNotificationsOpen(false);
      }
    };
    const closeOnScrollDown = () => {
      const currentScrollY = window.scrollY;
      if (currentScrollY > previousScrollY) setNotificationsOpen(false);
      previousScrollY = currentScrollY;
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setNotificationsOpen(false);
    };

    document.addEventListener('pointerdown', closeOnOutsideClick);
    window.addEventListener('scroll', closeOnScrollDown, { passive: true });
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      window.removeEventListener('scroll', closeOnScrollDown);
      window.removeEventListener('keydown', closeOnEscape);
    };
  }, [notificationsOpen]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F5FAFC] text-sm font-medium text-[#667982]">
        Verifying administrator session...
      </div>
    );
  }

  if (stage !== 'authenticated' || !admin) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }

  if (location.pathname === '/services-setup' && admin.role !== 'owner') {
    return <Navigate to="/dashboard" replace />;
  }

  const navLinkClass = (isActive: boolean) =>
    `sidebar-nav-link group flex items-center gap-3 rounded-2xl px-3.5 py-3 text-[14px] tracking-tight whitespace-nowrap transition-colors ${
      isActive
        ? 'bg-[#E4F8FC] text-[#151515] font-semibold shadow-[0_4px_14px_rgba(7,153,191,0.12)]'
        : 'bg-transparent text-[#667982] font-normal hover:bg-[#F5FAFC] hover:text-[#151515] active:bg-[#E4F8FC]'
    }`;

  const visibleNavItems = NAV_ITEMS.filter((item) => !('ownerOnly' in item) || admin.role === 'owner');
  const currentPage = visibleNavItems.find((item) => item.to === location.pathname);
  const dashboardDateValue = new Date();
  const dashboardDate = dashboardDateValue.toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
  const dashboardDateTime = `${dashboardDateValue.getFullYear()}-${String(dashboardDateValue.getMonth() + 1).padStart(2, '0')}-${String(dashboardDateValue.getDate()).padStart(2, '0')}`;
  const filteredNavItems = visibleNavItems.filter((item) =>
    item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()),
  );

  async function confirmLogout() {
    setLogoutModalOpen(false);
    try {
      await logout();
    } finally {
      navigate('/login', { replace: true });
    }
  }

  function toggleProfileCard(button: HTMLButtonElement) {
    if (profileMenuOpen) {
      setProfileMenuOpen(false);
      return;
    }

    const rect = button.getBoundingClientRect();
    const width = Math.min(248, window.innerWidth - 24);
    const cardHeight = 240;
    const gutter = 12;
    const isRtl = window.getComputedStyle(document.documentElement).direction === 'rtl';
    const preferredLeft = isRtl ? rect.left - width - 6 : rect.right + 6;
    const alternateLeft = isRtl ? rect.right + 6 : rect.left - width - 6;
    const preferredFits = preferredLeft >= gutter && preferredLeft + width <= window.innerWidth - gutter;
    const left = preferredFits
      ? preferredLeft
      : Math.max(gutter, Math.min(alternateLeft, window.innerWidth - width - gutter));
    const alignedTop = rect.top + (rect.height - cardHeight) / 2;
    const top = Math.max(gutter, Math.min(alignedTop, window.innerHeight - cardHeight - gutter));

    setProfileCardPosition({ left, top, width });
    setProfileMenuOpen(true);
  }

  const renderSidebarInner = (iconOnly = collapsed) => (
    <>
      <div className={`flex gap-2 py-2 ${iconOnly ? 'flex-col items-center px-2' : 'items-center justify-between px-2'}`}>
        <Link to="/dashboard" title="Print HUB" aria-label="Print HUB dashboard" className={`flex min-w-0 ${iconOnly ? 'w-full justify-center' : 'items-center gap-2'}`}>
          <img
            src="/rj-print-hub-logo.png"
            alt="Print HUB"
            className={`shrink-0 object-contain ${iconOnly ? 'h-10 w-[54px]' : 'h-10 w-[68px]'}`}
          />
          {!iconOnly && <span className="whitespace-nowrap text-[18px] font-bold tracking-tight text-[#151515]">
            Print HUB
          </span>}
        </Link>
      </div>

      <nav aria-label="Administrator navigation" className={`mt-5 flex-1 space-y-1.5 overflow-x-hidden overflow-y-auto ${iconOnly ? 'px-1' : 'px-2'}`}>
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const badgeCount = item.to === '/order-request'
            ? orderRequestCount
            : item.to === '/messages'
              ? unreadMessageCount
              : 0;
          const badgeDescription = item.to === '/order-request' ? 'customer order requests' : 'unread messages';
          const accessibleLabel = badgeCount > 0 ? `${item.label}, ${badgeCount} ${badgeDescription}` : item.label;
          return (
            <NavLink
              key={item.to}
              to={adminNavHref(item.to)}
              title={iconOnly ? accessibleLabel : undefined}
              aria-label={accessibleLabel}
              onMouseEnter={() => prefetchAdminPageData(item.to, admin.role === 'owner')}
              onFocus={() => prefetchAdminPageData(item.to, admin.role === 'owner')}
              onClick={() => {
                setMobileOpen(false);
                setProfileMenuOpen(false);
              }}
              className={({ isActive }) => `${navLinkClass(isActive)} ${iconOnly ? 'relative mx-auto h-12 w-12 justify-center px-0 py-0' : 'relative'}`}
            >
              {({ isActive }) => (
                <>
                  {item.to === '/services-setup' ? (
                    <span
                      className={`relative inline-flex h-5 w-5 shrink-0 items-center justify-center ${isActive ? 'text-[#0799bf]' : 'text-[#858585] group-hover:text-[#0799bf]'}`}
                      aria-hidden="true"
                    >
                      <Printer className="relative z-0 h-5 w-5 stroke-[1.8]" />
                      <span className="absolute bottom-0 right-0 z-10 flex h-3 w-3 items-center justify-center">
                        <Wrench className="h-3 w-3 stroke-[2]" />
                      </span>
                    </span>
                  ) : (
                    <Icon
                      className={`h-5 w-5 shrink-0 stroke-[1.8] ${
                        isActive ? 'text-[#0799bf]' : 'text-[#858585] group-hover:text-[#0799bf]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  {!iconOnly && <span>{item.label}</span>}
                  {badgeCount > 0 && (
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-[#D95C48] px-1.5 text-[11px] font-bold leading-none text-white tabular-nums ring-2 ring-white ${iconOnly ? 'absolute right-0.5 top-0.5 h-[18px] min-w-[18px] px-1 text-[10px]' : 'ml-auto'}`}
                    >
                      {badgeCount > 99 ? '99+' : badgeCount}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="mx-1 mb-2 overflow-hidden rounded-[18px] border border-[#DCE8ED] bg-white shadow-[0_4px_14px_rgba(21,33,39,0.04)]">
        <button
          type="button"
          ref={profileButtonRef}
          onClick={(event) => toggleProfileCard(event.currentTarget)}
          title={iconOnly ? `${admin.displayName || 'Administrator'} profile` : undefined}
          aria-expanded={profileMenuOpen}
          aria-controls="admin-profile-actions"
          className={`flex w-full items-center gap-3 py-3 text-left transition-colors hover:bg-[#F5FAFC] ${iconOnly ? 'justify-center px-1' : 'px-3'}`}
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#171717]">
            {(admin.displayName || admin.email).charAt(0).toUpperCase()}
          </span>
          {!iconOnly && <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-[#151515]">{admin.displayName || 'Administrator'}</span>
            <span className="block truncate text-xs capitalize text-[#667982]">{admin.role}</span>
          </span>}
          {!iconOnly && <ChevronRight className={`h-4 w-4 shrink-0 text-[#858585] transition-transform ${profileMenuOpen ? 'rotate-90' : ''}`} aria-hidden="true" />}
        </button>
      </div>

      {/* Sidebar actions */}
      <div className={`mt-1 pt-1 space-y-1 ${iconOnly ? 'px-1' : 'px-2'}`}>
        <button
          type="button"
          title={iconOnly ? 'User guide' : undefined}
          aria-label={iconOnly ? 'User guide' : undefined}
          onClick={() => {
            setMobileOpen(false);
            setGuideOpen(true);
          }}
          className={`flex w-full items-center gap-3 rounded-2xl py-3 text-[14px] font-normal tracking-tight text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] transition-colors cursor-pointer ${iconOnly ? 'mx-auto h-12 w-12 justify-center px-0' : 'px-3.5'}`}
        >
          <HelpCircle className="h-5 w-5 shrink-0 stroke-[1.8]" aria-hidden="true" />
          {!iconOnly && <span>User guide</span>}
        </button>

      </div>
    </>
  );

  return (
    <div className={`${location.pathname === '/messages' ? 'h-dvh overflow-hidden' : 'min-h-screen'} bg-[#F5FAFC] flex flex-col lg:flex-row`}>
      <a href="#admin-main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-lg focus:bg-[#151515] focus:px-4 focus:py-3 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg">
        Skip to main content
      </a>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {newRequestCount > 0 ? `${newRequestCount} new or unreviewed customer request${newRequestCount === 1 ? '' : 's'}.` : 'No new or unreviewed customer requests.'}{' '}
        {unreadMessageCount > 0 ? `${unreadMessageCount} unread message conversation${unreadMessageCount === 1 ? '' : 's'}.` : 'No unread message conversations.'}
      </div>
      {/* Mobile Header */}
      <div className="flex items-center justify-between border-b border-[#DCE8ED] bg-white/95 px-4 py-3 backdrop-blur-xl lg:hidden">
        <div className="flex items-center gap-3">
          <img
            src="/rj-print-hub-logo.png"
            alt="Print HUB"
            className="h-10 w-auto object-contain mix-blend-multiply"
          />
          <span className="text-lg font-bold tracking-tight text-[#151515]">Print HUB</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle admin navigation"
          aria-expanded={mobileOpen}
          aria-controls="admin-mobile-navigation"
          className="flex h-11 w-11 items-center justify-center rounded-xl text-[#151515] hover:bg-[#F5FAFC] cursor-pointer"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Customer-style navigation rail */}
      <aside className={`relative hidden lg:flex lg:flex-col shrink-0 p-3 sticky top-0 h-screen transition-[width] duration-300 ${collapsed ? 'w-[112px]' : 'w-[260px]'}`}>
        <div className={`flex h-full flex-col overflow-x-hidden rounded-[28px] border border-[#DCE8ED] bg-white py-4 shadow-[0_12px_36px_rgba(21,33,39,0.07)] transition-[padding] duration-300 ${collapsed ? 'px-1.5' : 'px-3'}`}>
          {renderSidebarInner()}
        </div>
        <button
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? 'Expand navigation bar' : 'Collapse navigation bar'}
          title={collapsed ? 'Expand navigation' : 'Collapse navigation'}
          className="sidebar-toggle-button absolute z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE8ED] bg-white text-[#151515] shadow-[0_3px_12px_rgba(21,33,39,0.12)] transition-colors hover:bg-[#F5FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]"
        >
          <ChevronLeft className={`sidebar-toggle-chevron h-4 w-4 stroke-[2.5] ${collapsed ? 'is-collapsed' : ''}`} aria-hidden="true" />
        </button>
      </aside>

      {/* Mobile Drawer */}
      <aside
        id="admin-mobile-navigation"
        className={`${mobileOpen ? 'block' : 'hidden'} max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-[#DCE8ED] bg-white py-4 shadow-[0_12px_24px_rgba(21,33,39,0.08)] lg:hidden`}
      >
        {renderSidebarInner(false)}
      </aside>

      {/* Warm, open dashboard workspace */}
      <main id="admin-main-content" tabIndex={-1} className={`admin-main-canvas min-w-0 flex-1 flex flex-col px-5 pb-8 sm:px-8 lg:px-9 ${location.pathname === '/messages' ? 'min-h-0 overflow-hidden' : ''}`}>
        <header className="relative z-20 flex min-h-[78px] flex-wrap items-center justify-between gap-4 border-b border-[#DCE8ED] py-4">
          <div className="flex min-w-0 flex-col text-sm text-[#667982]">
            <span className="font-semibold text-[#151515]">{currentPage?.label ?? (location.pathname === '/settings' ? 'Settings' : 'Dashboard')}</span>
            {location.pathname === '/dashboard' && (
              <time
                dateTime={dashboardDateTime}
                className="mt-0.5 text-[34px] font-bold leading-tight tracking-[-0.035em] text-[#151515]"
              >
                {dashboardDate}
              </time>
            )}
          </div>
          <div className="flex items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={() => setMobileSearchOpen((open) => !open)}
              aria-label={mobileSearchOpen ? 'Close admin page search' : 'Search admin pages'}
              aria-expanded={mobileSearchOpen}
              aria-controls="admin-mobile-search"
              className="flex h-11 w-11 items-center justify-center rounded-full text-[#151515] transition-colors hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] sm:hidden"
            >
              {mobileSearchOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Search className="h-5 w-5" aria-hidden="true" />}
            </button>
            <div className="relative hidden sm:block">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#667982]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
                onChange={(event) => { setSearchQuery(event.target.value); setSearchOpen(true); }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && filteredNavItems[0]) {
                    navigate(filteredNavItems[0].to);
                    setSearchOpen(false);
                    setSearchQuery('');
                  }
                  if (event.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Search admin pages..."
                aria-label="Search admin pages"
                className="h-11 w-[min(34vw,310px)] rounded-full border border-[#DCE8ED] bg-white pl-11 pr-4 text-sm text-[#151515] shadow-[0_3px_10px_rgba(21,33,39,0.05)] placeholder:text-[#858585] focus:border-[#0799bf]"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute right-0 top-[calc(100%+8px)] z-30 w-full overflow-hidden rounded-2xl border border-[#DCE8ED] bg-white p-1.5 shadow-xl">
                  {filteredNavItems.length ? filteredNavItems.map((item) => (
                    <Link key={item.to} to={adminNavHref(item.to)} onMouseDown={() => { setSearchOpen(false); setSearchQuery(''); }} className="block rounded-xl px-3 py-2.5 text-sm text-[#151515] hover:bg-[#F5FAFC]">{item.label}</Link>
                  )) : <p className="px-3 py-2.5 text-sm text-[#667982]">No matching admin pages</p>}
                </div>
              )}
            </div>
            <div className="relative" ref={notificationPanelRef}>
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                aria-label={unreadNotifications.length ? `Notifications, ${unreadNotifications.length} unread` : 'Notifications'}
                aria-expanded={notificationsOpen}
                aria-haspopup="dialog"
                title="Notifications"
                className={`relative flex h-11 w-11 items-center justify-center rounded-full text-[#151515] transition-colors hover:bg-white ${notificationsOpen ? 'bg-white' : ''}`}
              >
                <Bell className="h-[21px] w-[21px] stroke-[1.7]" aria-hidden="true" />
                {unreadNotifications.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full border-2 border-[#F5FAFC] bg-[#D95C48] px-1 text-[10px] font-bold leading-none text-white tabular-nums">
                    {unreadNotifications.length > 9 ? '9+' : unreadNotifications.length}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  role="dialog"
                  aria-label="Notifications"
                  className="absolute right-0 top-[calc(100%+0.75rem)] z-50 flex max-h-[calc(100dvh-6rem)] w-[min(25rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-2xl border border-[#DCE8ED] bg-white shadow-[0_18px_48px_rgba(21,33,39,0.14)]"
                >
                  <div className="flex items-center justify-between gap-3 border-b border-[#DCE8ED] px-4 py-3.5">
                    <div>
                      <h2 className="text-sm font-bold text-[#151515]">Notifications</h2>
                      <p className="mt-0.5 text-xs text-[#667982]">New requests and customer messages</p>
                    </div>
                    <CheckCheck size={18} className="shrink-0 text-[#0799bf]" aria-hidden="true" />
                  </div>

                  {notificationItems.length > 0 ? (
                    <ul className="min-h-0 max-h-80 flex-1 divide-y divide-[#EDF4F6] overflow-y-auto">
                      {notificationItems.map((inquiry) => (
                        <li key={inquiry.id}>
                          <Link
                            to={inquiry.serviceId === 'General Inquiry'
                              ? `/messages?id=${encodeURIComponent(inquiry.id)}`
                              : `/order-request?id=${encodeURIComponent(inquiry.id)}`}
                            onClick={() => setNotificationsOpen(false)}
                            className="block px-4 py-3.5 transition-colors hover:bg-[#F5FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0799bf]"
                          >
                            <span className="flex items-start gap-3">
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#D95C48]" aria-hidden="true" />
                              <span className="min-w-0 flex-1">
                                <span className="flex items-center justify-between gap-3">
                                  <span className="truncate text-sm font-semibold text-[#151515]">{inquiry.customerNameSnapshot}</span>
                                  <time className="shrink-0 text-[11px] text-[#858585]">{formatDateTime(inquiry.updatedAt || inquiry.submittedAt)}</time>
                                </span>
                                <span className="mt-0.5 block truncate text-xs font-medium text-[#087fa1]">
                                  {SERVICE_NAMES[inquiry.serviceId] ?? inquiry.serviceId} · {inquiry.referenceCode}
                                </span>
                                <span className="mt-1 line-clamp-2 block text-xs leading-5 text-[#667982]">
                                  {getLatestCustomerMessage(inquiry)}
                                </span>
                              </span>
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="px-5 py-8 text-center">
                      <Bell size={22} className="mx-auto text-[#858585]" aria-hidden="true" />
                      <p className="mt-2 text-sm font-semibold text-[#151515]">You’re all caught up</p>
                      <p className="mt-1 text-xs text-[#667982]">New requests and messages will appear here.</p>
                    </div>
                  )}

                  <div className="grid grid-cols-2 border-t border-[#DCE8ED]">
                    <Link
                      to="/order-request?status=Pending"
                      onClick={() => setNotificationsOpen(false)}
                      className="px-3 py-3 text-center text-sm font-semibold text-[#087fa1] transition-colors hover:bg-[#F5FAFC]"
                    >
                      Order Requests
                    </Link>
                    <Link
                      to="/messages"
                      onClick={() => setNotificationsOpen(false)}
                      className="border-l border-[#DCE8ED] px-3 py-3 text-center text-sm font-semibold text-[#087fa1] transition-colors hover:bg-[#F5FAFC]"
                    >
                      Messages
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
          {mobileSearchOpen && (
            <div id="admin-mobile-search" className="relative order-last basis-full sm:hidden">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-[#667982]" aria-hidden="true" />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 120)}
                onChange={(event) => { setSearchQuery(event.target.value); setSearchOpen(true); }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && filteredNavItems[0]) {
                    navigate(filteredNavItems[0].to);
                    setSearchOpen(false);
                    setMobileSearchOpen(false);
                    setSearchQuery('');
                  }
                  if (event.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Search admin pages..."
                aria-label="Search admin pages"
                className="h-11 w-full rounded-full border border-[#DCE8ED] bg-white pl-11 pr-4 text-sm text-[#151515] shadow-[0_3px_10px_rgba(21,33,39,0.05)] placeholder:text-[#858585] focus:border-[#0799bf]"
              />
              {searchOpen && searchQuery.trim() && (
                <div className="absolute left-0 right-0 top-[calc(100%+8px)] z-30 max-h-64 overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-1.5 shadow-xl">
                  {filteredNavItems.length ? filteredNavItems.map((item) => (
                    <Link key={item.to} to={adminNavHref(item.to)} onMouseDown={() => { setSearchOpen(false); setMobileSearchOpen(false); setSearchQuery(''); }} onClick={() => { setSearchOpen(false); setMobileSearchOpen(false); }} className="block min-h-11 rounded-xl px-3 py-3 text-sm text-[#151515] hover:bg-[#F5FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0799bf]">{item.label}</Link>
                  )) : <p className="px-3 py-3 text-sm text-[#667982]">No matching admin pages</p>}
                </div>
              )}
            </div>
          )}
        </header>
        <div key={`${location.pathname}-${location.key}`} className={location.pathname === '/messages' ? 'admin-page-enter flex min-h-0 flex-1 flex-col overflow-hidden' : 'admin-page-enter'}>
          <Outlet />
        </div>
      </main>

      {profileMenuOpen && profileCardPosition && createPortal(
        <>
          <button
            type="button"
            aria-label="Close profile actions"
            className="fixed inset-0 z-[60] cursor-default bg-[#152127]/45 backdrop-blur-sm"
            onClick={() => setProfileMenuOpen(false)}
          />
          <div
            id="admin-profile-actions"
            role="menu"
            aria-label="Profile actions"
            className="fixed z-[61] rounded-[20px] border border-[#DCE8ED] bg-white p-3 text-[#151515] shadow-[0_16px_48px_rgba(21,33,39,0.16)]"
            style={{ left: profileCardPosition.left, top: profileCardPosition.top, width: profileCardPosition.width }}
          >
            <div className="flex items-center gap-3 px-2 py-2">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-sm font-bold text-[#171717]">
                {(admin.displayName || admin.email).charAt(0).toUpperCase()}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{admin.displayName || 'Administrator'}</span>
                <span className="block truncate text-xs capitalize text-[#667982]">{admin.role}</span>
              </span>
            </div>
            <div className="my-2 h-px bg-[#DCE8ED]" />
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                setMobileOpen(false);
                navigate('/settings');
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#536F79] transition-colors hover:bg-[#F5FAFC] hover:text-[#151515]"
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Settings</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                setProfileDetailsOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#536F79] transition-colors hover:bg-[#F5FAFC] hover:text-[#151515]"
            >
              <UserRound className="h-4 w-4" aria-hidden="true" />
              <span>Profile</span>
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setProfileMenuOpen(false);
                setMobileOpen(false);
                setLogoutModalOpen(true);
              }}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-[#536F79] transition-colors hover:bg-[#F5FAFC] hover:text-[#151515]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Log out</span>
            </button>
          </div>
        </>,
        document.body,
      )}

      {profileDetailsOpen && (
        <AdminModal ariaLabelledBy="admin-profile-title" onBackdropClick={() => setProfileDetailsOpen(false)}>
          <div
            className="max-h-[calc(100dvh-2rem)] w-full max-w-[380px] overflow-y-auto rounded-[24px] border border-[#DCE8ED] bg-white p-4 text-[#151515] shadow-[0_20px_60px_rgba(21,33,39,0.18)] sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#667982]">Account</p>
                <h2 id="admin-profile-title" className="mt-1 text-xl font-bold">Profile</h2>
              </div>
              <button
                type="button"
                onClick={() => setProfileDetailsOpen(false)}
                aria-label="Close profile"
                className="flex h-11 w-11 items-center justify-center rounded-xl text-[#667982] transition-colors hover:bg-[#F5FAFC] hover:text-[#151515]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-5 space-y-3 rounded-2xl border border-[#DCE8ED] bg-[#F5FAFC] p-4">
              <div>
                <p className="text-xs text-[#667982]">Name</p>
                <p className="mt-0.5 text-sm font-medium">{admin.displayName || 'Administrator'}</p>
              </div>
              <div>
                <p className="text-xs text-[#667982]">Email</p>
                <p className="mt-0.5 break-all text-sm font-medium">{admin.email}</p>
              </div>
              <div>
                <p className="text-xs text-[#667982]">Role</p>
                <p className="mt-0.5 text-sm font-medium capitalize">{admin.role}</p>
              </div>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Left Slide-Over User Guide Modal */}
      {guideOpen && (
        <AdminModal ariaLabelledBy="guide-modal-title" onBackdropClick={() => setGuideOpen(false)} className="items-stretch justify-start p-0">
          <div
            className="flex h-[100dvh] w-full max-w-xl flex-col bg-white border-r border-[#DCE8ED] shadow-2xl"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#DCE8ED] px-6 py-5">
              <div>
                <h2 id="guide-modal-title" className="text-2xl font-bold tracking-tight text-[#151515]">
                  User guide
                </h2>
                <p className="mt-1 text-sm text-[#667982]">
                  Step-by-step instructions for Print HUB inquiries and customer management.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setGuideOpen(false)}
                aria-label="Close user guide"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              <div className="divide-y divide-[#DCE8ED]">
                {GUIDE_SECTIONS.map((sec) => {
                  const isOpen = openGuideId === sec.id;
                  return (
                    <div key={sec.id} className="py-4">
                      <button
                        type="button"
                        onClick={() => setOpenGuideId(isOpen ? '' : sec.id)}
                        className="flex w-full items-center justify-between gap-3 text-left text-base font-semibold text-[#151515] cursor-pointer"
                      >
                        <span>{sec.title}</span>
                        <ChevronDown
                          className={`h-4 w-4 shrink-0 text-[#667982] transition-transform ${
                            isOpen ? 'rotate-180 text-[#0799bf]' : ''
                          }`}
                        />
                      </button>
                      {isOpen && (
                        <p className="mt-2.5 text-sm leading-relaxed text-[#667982]">{sec.body}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </AdminModal>
      )}

      {/* Logout Confirmation Modal */}
      {logoutModalOpen && (
        <AdminModal role="alertdialog" ariaLabelledBy="logout-modal-title" onBackdropClick={() => setLogoutModalOpen(false)}>
          <div
            className="max-h-[calc(100dvh-2rem)] w-full max-w-[420px] overflow-y-auto rounded-[24px] border border-[#DCE8ED] bg-white p-4 shadow-2xl sm:p-7"
          >
            <h2 id="logout-modal-title" className="text-xl font-bold tracking-tight text-[#151515]">
              Confirm log out
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#667982]">
              Are you sure you want to log out? You&apos;ll need to sign in again with your security PIN to return.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="rounded-xl border border-[#DCE8ED] bg-white px-4 py-2.5 text-sm font-medium text-[#151515] hover:bg-[#F5FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmLogout()}
                className="rounded-xl bg-[#DC2626] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91C1C] cursor-pointer"
              >
                Log out
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}
