import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  localAuthService,
  localCustomerPrefsService,
  localRepository,
} from '../services/localRepository';
import { SERVICE_BY_ID, syncServiceCatalog } from '../data/services';
import { startVisiblePolling } from '../lib/visiblePolling';
import { apiUrl } from '../lib/api';
import { isValidPhPhone, sanitizePhPhone } from '../lib/validation';
import type { InquiryStatusCounts, StoreSnapshot } from '../services/repository';
import type {
  AdminCreateDraft,
  AdminLoginDraft,
  AdminSession,
  ChatDraftPayload,
  CustomerAccountProfile,
  ClientDraft,
  Customer,
  CustomerAddress,
  CustomerSession,
  Inquiry,
  InquiryDraft,
  InquiryFilters,
  InquiryResponse,
  InquiryStatus,
  ProfileUpdateDraft,
  ServiceItem,
} from '../types/domain';

interface AppStoreContextValue {
  services: readonly ServiceItem[];
  customers: Customer[];
  inquiries: Inquiry[];
  customerRequestSyncStatus: 'loading' | 'connected' | 'offline';
  publicInquiryCount: number;
  completedRequestCount: number;
  statusCounts: InquiryStatusCounts;
  session: AdminSession | null;
  customerSession: CustomerSession | null;
  customerProfileStatus: 'loading' | 'loaded' | 'error';
  customerLoginVersion: number;
  isAuthenticated: boolean;
  signInPromptOpen: boolean;
  openSignInPrompt: () => void;
  closeSignInPrompt: () => void;
  favoriteServiceIds: string[];
  favoriteQuantities: Record<string, number>;
  toggleFavoriteService: (serviceId: string) => void;
  setFavoriteQuantity: (serviceId: string, quantity: number) => void;
  isChatOpen: boolean;
  chatServiceId: string;
  activeChatInquiryId: string | null;
  pendingChatDraft: ChatDraftPayload | null;
  setActiveChatInquiryId: (id: string | null) => void;
  openInquiryChat: (serviceId?: string, draft?: ChatDraftPayload) => void;
  clearPendingChatDraft: () => void;
  closeInquiryChat: () => void;
  listInquiries: (filters?: InquiryFilters) => Inquiry[];
  getInquiryById: (id: string) => Inquiry | undefined;
  createInquiry: (draft: InquiryDraft) => Promise<Inquiry>;
  updateInquiry: (id: string, draft: InquiryDraft) => Inquiry;
  updateInquiryStatus: (id: string, status: InquiryStatus) => Inquiry;
  addInquiryReply: (
    inquiryId: string,
    responseText: string,
    nextStatus?: InquiryStatus,
    imageDataUrl?: string,
  ) => { inquiry: Inquiry; response: InquiryResponse };
  addCustomerMessage: (
    inquiryId: string,
    messageText: string,
    senderName?: string,
    imageDataUrl?: string,
    responseId?: string,
    attachmentFileName?: string,
  ) => Promise<{ inquiry: Inquiry; response: InquiryResponse }>;
  syncActiveInquiryFromBackend: (referenceCode: string) => Promise<void>;
  listClients: (search?: string) => Customer[];
  getClientById: (id: string) => Customer | undefined;
  getClientInquiries: (clientId: string) => Inquiry[];
  createClient: (draft: ClientDraft) => Customer;
  updateClient: (id: string, draft: ClientDraft) => Customer;
  deleteClient: (id: string) => { deletedClientId: string; archivedInquiryCount: number };
  resetDemoData: () => void;
  signIn: (credentials: AdminLoginDraft) => AdminSession;
  registerAdmin: (draft: AdminCreateDraft) => AdminSession;
  signOut: () => void;
  signInCustomerWithGoogle: (fullName?: string, email?: string, avatarDataUrl?: string, profile?: CustomerAccountProfile) => CustomerSession;
  signInCustomerWithEmail: (fullName?: string, email?: string, avatarDataUrl?: string, profile?: CustomerAccountProfile) => CustomerSession;
  updateProfile: (patch: ProfileUpdateDraft) => void;
  saveCustomerOnboarding: (input: { preferredLanguage: 'en' | 'tl'; phoneNumber?: string }) => Promise<CustomerSession>;
  saveCustomerPhoneNumber: (phoneNumber: string) => Promise<CustomerSession>;
  saveCustomerAddress: (address: CustomerAddress) => Promise<CustomerAddress>;
  removeCustomerAddress: (addressId: string) => Promise<void>;
  signOutCustomer: () => void;
}

const ACTIVE_CHAT_INQUIRY_KEY = 'rjhub_active_chat_inquiry_v1';
const FAVORITE_QTY_KEY = 'rjhub_favorite_quantities_v1';
const PUBLIC_INQUIRY_COUNT_KEY = 'rjhub_public_inquiry_count_v1';
const IS_JSDOM_ENV = typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom');

const AppStoreContext = createContext<AppStoreContextValue | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<StoreSnapshot>(() => localRepository.getSnapshot());
  const [customerRequestSyncStatus, setCustomerRequestSyncStatus] = useState<'loading' | 'connected' | 'offline'>('loading');
  const [session, setSession] = useState<AdminSession | null>(() => localAuthService.getSession());
  const [customerSession, setCustomerSession] = useState<CustomerSession | null>(() =>
    localCustomerPrefsService.getCustomerSession(),
  );
  const [customerProfileStatus, setCustomerProfileStatus] = useState<'loading' | 'loaded' | 'error'>(() =>
    !IS_JSDOM_ENV && localCustomerPrefsService.getCustomerSession() ? 'loading' : 'loaded',
  );
  const [customerLoginVersion, setCustomerLoginVersion] = useState(0);
  const [favoriteServiceIds, setFavoriteServiceIds] = useState<string[]>(() =>
    localCustomerPrefsService.getFavorites(),
  );
  const [favoriteQuantities, setFavoriteQuantities] = useState<Record<string, number>>(() => {
    try {
      const raw = window.localStorage.getItem(FAVORITE_QTY_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 1) {
          clean[k] = Math.min(999, Math.round(v));
        }
      }
      return clean;
    } catch {
      return {};
    }
  });
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [signInPromptOpen, setSignInPromptOpen] = useState(false);
  const [chatServiceId, setChatServiceId] = useState(() => customerSession?.defaultServiceId ?? '');
  const [pendingChatDraft, setPendingChatDraft] = useState<ChatDraftPayload | null>(null);
  const [activeChatInquiryId, setActiveChatInquiryIdState] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(ACTIVE_CHAT_INQUIRY_KEY);
    } catch {
      return null;
    }
  });
  const [publicInquiryCount, setPublicInquiryCount] = useState<number>(() => {
    try {
      const saved = Number(window.localStorage.getItem(PUBLIC_INQUIRY_COUNT_KEY) ?? '0');
      if (Number.isFinite(saved) && saved > 0) return saved;
    } catch {
      // ignore
    }
    return snapshot.inquiries.reduce((sum, inquiry) => {
      // Old browser snapshots may predate response arrays. Keep those records
      // visible without letting one incomplete row crash the customer app.
      const responses = Array.isArray(inquiry?.responses) ? inquiry.responses : [];
      return sum + 1 + responses.filter((response) => response?.senderRole === 'customer').length;
    }, 0);
  });
  const [completedRequestCount, setCompletedRequestCount] = useState(0);

  const syncCustomerAddresses = useCallback(async (email: string) => {
    if (IS_JSDOM_ENV || typeof fetch !== 'function') return;
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return;
    const legacyAddresses = localCustomerPrefsService.getLegacyCustomerAddresses(cleanEmail);
    if (legacyAddresses.length > 0) {
      try {
        const migration = await fetch(apiUrl('/api/auth/customer/addresses/import'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ addresses: legacyAddresses }),
        });
        if (migration.ok) {
          const result = (await migration.json()) as { imported?: boolean };
          if (result.imported) localCustomerPrefsService.clearLegacyCustomerAddresses(cleanEmail);
        }
      } catch {
        // Keep the old browser copy until the server confirms a successful migration.
      }
    }
    try {
      const response = await fetch(apiUrl('/api/auth/customer/addresses'), { credentials: 'include' });
      if (!response.ok) return;
      const data = (await response.json()) as { addresses?: CustomerAddress[] };
      if (!Array.isArray(data.addresses)) return;
      setCustomerSession((current) => current?.email.trim().toLowerCase() === cleanEmail
        ? { ...current, addresses: data.addresses }
        : current);
    } catch {
      // Keep the current in-memory address list if the server is temporarily unavailable.
    }
  }, []);

  useEffect(() => {
    if (IS_JSDOM_ENV || typeof fetch !== 'function') return;
    let active = true;
    const refreshPublicCounts = async () => {
      const response = await fetch(apiUrl('/api/health'), {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!response.ok) return;
      const d = await response.json() as { totalInquiries?: number; completedRequestCount?: number };
      if (!active) return;
      if (typeof d.totalInquiries === 'number') {
        setPublicInquiryCount(d.totalInquiries);
        try {
          window.localStorage.setItem(PUBLIC_INQUIRY_COUNT_KEY, String(d.totalInquiries));
        } catch {
          // ignore
        }
      }
      if (typeof d.completedRequestCount === 'number' && Number.isFinite(d.completedRequestCount)) {
        setCompletedRequestCount(Math.max(0, Math.floor(d.completedRequestCount)));
      }
    };
    const refreshSafely = async () => {
      try {
        await refreshPublicCounts();
      } catch {
        // Keep the latest saved counts visible if the health endpoint is briefly unavailable.
      }
    };
    void refreshSafely();
    // Public totals are also adjusted immediately after a successful customer
    // request; slow the global database count refresh for updates from others.
    const stopPolling = startVisiblePolling(refreshSafely, 30_000);
    return () => {
      active = false;
      stopPolling();
    };
  }, []);

  useEffect(() => {
    if (IS_JSDOM_ENV || typeof fetch !== 'function') {
      setCustomerProfileStatus('loaded');
      return;
    }
    let active = true;
    void fetch(apiUrl('/api/auth/customer/me'), { credentials: 'include' })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          if (customerSession && (res.status === 401 || res.status === 403)) {
            localCustomerPrefsService.signOutCustomer();
            setCustomerSession(null);
            setActiveChatInquiryIdState(null);
            setCustomerProfileStatus('loaded');
          } else if (customerSession) {
            setCustomerProfileStatus('error');
          }
          return;
        }
        const data = (await res.json()) as { customer?: {
          fullName?: string;
          email?: string;
          avatarUrl?: string;
          emailVerified?: boolean;
          provider?: 'google' | 'email';
          phoneNumber?: string | null;
          preferredLanguage?: 'en' | 'tl' | null;
          onboardingCompletedAt?: string | null;
        } };
        if (!data.customer?.email) {
          if (customerSession) {
            localCustomerPrefsService.signOutCustomer();
            setCustomerSession(null);
            setActiveChatInquiryIdState(null);
          }
          setCustomerProfileStatus('loaded');
          return;
        }
        if (!data.customer.emailVerified) {
          if (customerSession) {
            localCustomerPrefsService.signOutCustomer();
            setCustomerSession(null);
            setActiveChatInquiryIdState(null);
          }
          setCustomerProfileStatus('loaded');
          return;
        }
        const serverEmail = data.customer.email.trim().toLowerCase();
        if (customerSession?.email.trim().toLowerCase() !== serverEmail) setActiveChatInquiryIdState(null);
        const hydrated = localCustomerPrefsService.signInWithEmail(
          data.customer.fullName,
          serverEmail,
          data.customer.avatarUrl,
          {
            provider: data.customer.provider,
            phoneNumber: data.customer.phoneNumber,
            preferredLanguage: data.customer.preferredLanguage,
            onboardingCompletedAt: data.customer.onboardingCompletedAt,
          },
        );
        setCustomerSession(hydrated);
        setCustomerProfileStatus('loaded');
        void syncCustomerAddresses(serverEmail);
      })
      .catch(() => {
        if (active && customerSession) setCustomerProfileStatus('error');
      });
    return () => { active = false; };
  }, [syncCustomerAddresses]);

  useEffect(() => {
    if (!customerSession || IS_JSDOM_ENV || typeof fetch !== 'function') return;
    let active = true;
    const syncRequests = async () => {
      try {
        const res = await fetch(apiUrl('/api/inquiries/mine'), { credentials: 'include' });
        if (!res.ok) throw new Error('Unable to refresh requests.');
        const data = (await res.json()) as { inquiries?: Parameters<typeof localRepository.upsertRemoteInquiry>[0][] };
        if (!active || !Array.isArray(data.inquiries)) return;
        const existingById = new Map<string, Inquiry>();
        for (const inquiry of localRepository.listInquiries()) {
          existingById.set(inquiry.id, inquiry);
          existingById.set(inquiry.referenceCode, inquiry);
        }
        let hasChanged = false;
        const synced = data.inquiries.map((inquiry) => {
          const current = existingById.get(inquiry.id) ?? existingById.get(inquiry.referenceCode);
          if (!current || current.updatedAt !== inquiry.updatedAt || current.status !== inquiry.status) hasChanged = true;
          return localRepository.upsertRemoteInquiry(inquiry);
        });
        if (hasChanged) setSnapshot(localRepository.getSnapshot());
        const chatThreads = synced.filter((inquiry) => inquiry.serviceId === 'General Inquiry');
        const selectedChatThread = chatThreads.find((inquiry) => inquiry.id === activeChatInquiryId);
        if (!selectedChatThread) {
          // Requests are synced in the same collection as chat threads. Never
          // use an order request as the active customer chat conversation.
          const nextChatThreadId = chatThreads[0]?.id ?? null;
          setActiveChatInquiryIdState(nextChatThreadId);
          try {
            if (nextChatThreadId) window.localStorage.setItem(ACTIVE_CHAT_INQUIRY_KEY, nextChatThreadId);
            else window.localStorage.removeItem(ACTIVE_CHAT_INQUIRY_KEY);
          } catch { /* ignore */ }
        }
        setCustomerRequestSyncStatus('connected');
      } catch {
        // Keep the last server-confirmed request list and retry while visible.
        if (active) setCustomerRequestSyncStatus('offline');
      }
    };
    void syncRequests();
    const stopPolling = startVisiblePolling(syncRequests, 15_000);
    return () => { active = false; stopPolling(); };
  }, [customerSession, activeChatInquiryId]);

  const setActiveChatInquiryId = useCallback((id: string | null) => {
    setActiveChatInquiryIdState(id);
    try {
      if (id) {
        window.localStorage.setItem(ACTIVE_CHAT_INQUIRY_KEY, id);
      } else {
        window.localStorage.removeItem(ACTIVE_CHAT_INQUIRY_KEY);
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, []);

  const isAuthenticated = Boolean(customerSession || session);

  const openSignInPrompt = useCallback(() => {
    setSignInPromptOpen(true);
  }, []);

  const closeSignInPrompt = useCallback(() => {
    setSignInPromptOpen(false);
  }, []);

  const openInquiryChat = useCallback(
    (serviceId = '', draft?: ChatDraftPayload) => {
      const target = serviceId || customerSession?.defaultServiceId || '';
      if (target) {
        setChatServiceId(target);
      }
      if (draft) {
        setPendingChatDraft(draft);
      }
      if (!customerSession && !session) {
        setSignInPromptOpen(true);
        return;
      }
      setIsChatOpen(true);
    },
    [customerSession, session],
  );

  useEffect(() => {
    if (!pendingChatDraft || !isAuthenticated || isChatOpen) return;
    setIsChatOpen(true);
  }, [pendingChatDraft, isAuthenticated, isChatOpen]);

  const clearPendingChatDraft = useCallback(() => {
    setPendingChatDraft(null);
  }, []);

  const closeInquiryChat = useCallback(() => {
    setIsChatOpen(false);
  }, []);

  const toggleFavoriteService = useCallback(
    (serviceId: string) => {
      if (!customerSession && !session) {
        setSignInPromptOpen(true);
        return;
      }
      const nextIds = localCustomerPrefsService.toggleFavorite(serviceId);
      setFavoriteServiceIds(nextIds);
      setFavoriteQuantities((prev) => {
        const next = { ...prev };
        if (nextIds.includes(serviceId)) {
          next[serviceId] = prev[serviceId] ?? 1;
        } else {
          delete next[serviceId];
        }
        try {
          window.localStorage.setItem(FAVORITE_QTY_KEY, JSON.stringify(next));
        } catch {
          // Ignore storage errors
        }
        return next;
      });
    },
    [customerSession, session],
  );

  const setFavoriteQuantity = useCallback((serviceId: string, quantity: number) => {
    const clamped = Math.min(999, Math.max(1, Math.round(Number(quantity) || 1)));
    setFavoriteQuantities((prev) => {
      const next = { ...prev, [serviceId]: clamped };
      try {
        window.localStorage.setItem(FAVORITE_QTY_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const refreshSnapshot = useCallback(() => {
    setSnapshot(localRepository.getSnapshot());
  }, []);

  const [services, setServices] = useState<readonly ServiceItem[]>(() => localRepository.getServices());

  useEffect(() => {
    if (IS_JSDOM_ENV || typeof fetch !== 'function') return;
    let active = true;
    let refreshInFlight = false;
    const refreshServices = async () => {
      if (!active || refreshInFlight) return;
      refreshInFlight = true;
      try {
        const response = await fetch(apiUrl('/api/services'), { credentials: 'include', cache: 'no-cache' });
        if (!response.ok) return;
        const payload = await response.json() as { services?: ServiceItem[] };
        if (active && Array.isArray(payload.services)) {
          // The API can return database rows without the presentation fields
          // (image, category, price, and form guidance) from the bundled catalog.
          // Merge by ID so a partial row never replaces a complete customer card.
          const mergedServices = payload.services.map((remoteService): ServiceItem => {
            const defaults = SERVICE_BY_ID[remoteService.id];
            return {
              ...defaults,
              ...remoteService,
              slug: remoteService.slug || defaults?.slug || remoteService.id,
              code: remoteService.code || defaults?.code || remoteService.id.toUpperCase(),
              category: remoteService.category || defaults?.category || 'print-paper',
              categoryLabel: remoteService.categoryLabel || defaults?.categoryLabel || 'Printing services',
              serviceName: remoteService.serviceName || defaults?.serviceName || 'Printing service',
              accent: remoteService.accent || defaults?.accent || 'cyan',
              pastelHex: remoteService.pastelHex || defaults?.pastelHex || '#8BF2FF',
              pricePhp: remoteService.pricePhp || defaults?.pricePhp || 'Price on request',
              reservationFeePhp: remoteService.reservationFeePhp || defaults?.reservationFeePhp || 'Price confirmed with the shop',
              imageSrc: remoteService.imageSrc || defaults?.imageSrc,
              sizeNote: remoteService.sizeNote || defaults?.sizeNote,
              description: remoteService.description || defaults?.description || 'Contact the shop for service details.',
              inquiryGuidance: remoteService.inquiryGuidance || defaults?.inquiryGuidance || 'Share the details of the print you need.',
            };
          });
          syncServiceCatalog(mergedServices, true);
          setServices((current) => JSON.stringify(current) === JSON.stringify(mergedServices) ? current : mergedServices);
        }
      } catch {
        // Keep the locally bundled catalog available if the service API is offline.
      } finally {
        refreshInFlight = false;
      }
    };
    void refreshServices();
    const stopPolling = startVisiblePolling(refreshServices, 15_000);
    return () => {
      active = false;
      stopPolling();
    };
  }, []);

  const statusCounts = useMemo<InquiryStatusCounts>(() => {
    let pending = 0;
    let answered = 0;
    let completed = 0;
    for (const inquiry of snapshot.inquiries) {
      if (inquiry.status === 'Pending') pending += 1;
      else if (inquiry.status === 'Answered') answered += 1;
      else if (inquiry.status === 'Completed') completed += 1;
    }
    return {
      total: snapshot.inquiries.length,
      pending,
      answered,
      completed,
    };
  }, [snapshot.inquiries]);

  const listInquiries = useCallback(
    (filters?: InquiryFilters) => localRepository.listInquiries(filters),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot],
  );

  const getInquiryById = useCallback(
    (id: string) => snapshot.inquiries.find((inquiry) => inquiry.id === id),
    [snapshot.inquiries],
  );

  const createInquiry = useCallback(
    async (draft: InquiryDraft) => {
      if (IS_JSDOM_ENV || typeof fetch !== 'function') {
        const local = localRepository.createInquiry(draft);
        refreshSnapshot();
        return local;
      }
      const res = await fetch(apiUrl('/api/inquiries'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          customerName: draft.customerName,
          contactInfo: draft.contactInfo,
          email: draft.email,
          serviceId: draft.serviceId,
          message: draft.message,
          submissionKey: draft.submissionKey,
          orderFieldAnswers: draft.orderFieldAnswers ?? [],
          quantity: draft.quantity ?? 1,
          wantsReservation: draft.wantsReservation ?? false,
          reservationFee: draft.reservationFee ?? null,
          imageDataUrl: draft.attachments?.[0]?.dataUrl ?? draft.imageDataUrl ?? undefined,
          attachmentFileName: draft.attachments?.[0]?.fileName ?? draft.attachmentFileName ?? undefined,
          avatarUrl: customerSession?.avatarDataUrl ?? undefined,
        }),
      });
      const data = await res.json().catch(() => ({})) as {
        error?: string;
        inquiry?: Parameters<typeof localRepository.upsertRemoteInquiry>[0];
      };
      if (res.status === 413) {
        throw new Error('The uploaded file is too large to send. Please choose a smaller file and try again.');
      }
      if (!res.ok || !data.inquiry) throw new Error(data.error || 'Unable to save your request. Please try again.');
      let synced = localRepository.upsertRemoteInquiry(data.inquiry);
      for (const attachment of draft.attachments?.slice(1) ?? []) {
        const attachmentRes = await fetch(apiUrl(`/api/inquiries/by-ref/${encodeURIComponent(synced.referenceCode)}/messages`), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            messageText: 'Sent attachment',
            senderName: draft.customerName,
            imageDataUrl: attachment.dataUrl,
            clientMessageId: attachment.id,
            attachmentFileName: attachment.fileName,
          }),
        });
        const attachmentData = await attachmentRes.json().catch(() => ({})) as {
          error?: string;
          inquiry?: Parameters<typeof localRepository.upsertRemoteInquiry>[0];
        };
        if (!attachmentRes.ok || !attachmentData.inquiry) {
          const suffix = attachmentRes.status === 413 ? ' The file is too large to send.' : '';
          throw new Error(`Your request was saved, but ${attachment.fileName} could not be uploaded.${suffix} Please retry your request to finish attaching the files.`);
        }
        synced = localRepository.upsertRemoteInquiry(attachmentData.inquiry);
      }
      refreshSnapshot();
      if (synced.serviceId === 'General Inquiry') {
        setActiveChatInquiryId(synced.id);
      }
      setPublicInquiryCount((prev) => {
        const next = prev + 1;
        try { window.localStorage.setItem(PUBLIC_INQUIRY_COUNT_KEY, String(next)); } catch { /* ignore */ }
        return next;
      });
      return synced;
    },
    [customerSession?.avatarDataUrl, refreshSnapshot, setActiveChatInquiryId],
  );

  const updateInquiry = useCallback(
    (id: string, draft: InquiryDraft) => {
      const updated = localRepository.updateInquiry(id, draft);
      refreshSnapshot();
      return updated;
    },
    [refreshSnapshot],
  );

  const updateInquiryStatus = useCallback(
    (id: string, status: InquiryStatus) => {
      const updated = localRepository.updateInquiryStatus(id, status);
      refreshSnapshot();
      return updated;
    },
    [refreshSnapshot],
  );

  const addInquiryReply = useCallback(
    (inquiryId: string, responseText: string, nextStatus?: InquiryStatus, imageDataUrl?: string) => {
      const result = localRepository.addInquiryReply(
        inquiryId,
        responseText,
        nextStatus,
        imageDataUrl,
      );
      refreshSnapshot();
      return result;
    },
    [refreshSnapshot],
  );

  const addCustomerMessage = useCallback(
    async (
      inquiryId: string,
      messageText: string,
      senderName?: string,
      imageDataUrl?: string,
      responseId?: string,
      attachmentFileName?: string,
    ) => {
      const local = localRepository.listInquiries().find((item) => item.id === inquiryId);
      if (!local) throw new Error('Request not found. Refresh your requests and try again.');
      if (IS_JSDOM_ENV || typeof fetch !== 'function') {
        const result = localRepository.addCustomerMessage(inquiryId, messageText, senderName, imageDataUrl, responseId, attachmentFileName);
        refreshSnapshot();
        return result;
      }
      const res = await fetch(apiUrl(`/api/inquiries/by-ref/${encodeURIComponent(local.referenceCode)}/messages`), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          messageText,
          senderName,
          imageDataUrl,
          clientMessageId: responseId,
          attachmentFileName,
        }),
      });
      const data = await res.json().catch(() => ({})) as {
        error?: string;
        inquiry?: Parameters<typeof localRepository.upsertRemoteInquiry>[0];
        response?: InquiryResponse;
      };
      if (!res.ok || !data.inquiry || !data.response) {
        throw new Error(data.error || 'Unable to send your message. Please try again.');
      }
      const synced = localRepository.upsertRemoteInquiry(data.inquiry);
      refreshSnapshot();
      setPublicInquiryCount((prev) => prev + 1);
      return {
        inquiry: synced,
        response: {
          ...data.response,
          adminId: data.response.adminId ?? 'customer',
        },
      };
    },
    [refreshSnapshot],
  );

  const syncActiveInquiryFromBackend = useCallback(
    async (referenceCode: string) => {
      if (
        !referenceCode ||
        typeof fetch !== 'function' ||
        (typeof navigator !== 'undefined' && navigator.userAgent?.includes('jsdom'))
      ) {
        return;
      }
      try {
        const res = await fetch(apiUrl(`/api/inquiries/by-ref/${encodeURIComponent(referenceCode)}`), {
          credentials: 'include',
        });
        if (res.status === 404) {
          const localInq = localRepository
            .listInquiries()
            .find((i) => i.referenceCode === referenceCode);
          const ageMs = localInq ? Date.now() - new Date(localInq.submittedAt).getTime() : Infinity;
          if (ageMs > 10_000 && localRepository.removeInquiryByRef(referenceCode)) {
            refreshSnapshot();
            setActiveChatInquiryId(null);
          }
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as {
          inquiry?: {
            status: InquiryStatus;
            orderItem?: string;
            adminSeenAt?: string | null;
            reservationFee?: number | null;
            updatedAt: string;
            responses: Array<{
              id: string;
              adminId: string | null;
              adminDisplayName: string;
              senderRole: 'admin' | 'customer';
              responseText: string;
              imageDataUrl?: string;
              attachmentFileName?: string;
              respondedAt: string;
            }>;
          };
        };
        if (data.inquiry && localRepository.syncInquiryFromBackend(referenceCode, data.inquiry)) {
          refreshSnapshot();
        }
      } catch {
        // Ignore transient network errors during background poll
      }
    },
    [refreshSnapshot, setActiveChatInquiryId],
  );

  const listClients = useCallback(
    (search = '') => localRepository.listClients(search),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [snapshot],
  );

  const getClientById = useCallback(
    (id: string) => snapshot.customers.find((customer) => customer.id === id),
    [snapshot.customers],
  );

  const getClientInquiries = useCallback(
    (clientId: string) =>
      snapshot.inquiries
        .filter((inquiry) => inquiry.customerId === clientId)
        .sort((a, b) => new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime()),
    [snapshot.inquiries],
  );

  const createClient = useCallback(
    (draft: ClientDraft) => {
      const created = localRepository.createClient(draft);
      refreshSnapshot();
      return created;
    },
    [refreshSnapshot],
  );

  const updateClient = useCallback(
    (id: string, draft: ClientDraft) => {
      const updated = localRepository.updateClient(id, draft);
      refreshSnapshot();
      return updated;
    },
    [refreshSnapshot],
  );

  const deleteClient = useCallback(
    (id: string) => {
      const result = localRepository.deleteClient(id);
      refreshSnapshot();
      return result;
    },
    [refreshSnapshot],
  );

  const resetDemoData = useCallback(() => {
    setSnapshot(localRepository.resetDemoData());
    setActiveChatInquiryId(null);
  }, [setActiveChatInquiryId]);

  const signIn = useCallback((credentials: AdminLoginDraft) => {
    const nextSession = localAuthService.signIn(credentials);
    setSession(nextSession);
    setSignInPromptOpen(false);
    return nextSession;
  }, []);

  const registerAdmin = useCallback((draft: AdminCreateDraft) => {
    const nextSession = localAuthService.registerAdmin(draft);
    setSession(nextSession);
    setSignInPromptOpen(false);
    return nextSession;
  }, []);

  const signOut = useCallback(() => {
    localAuthService.signOut();
    setSession(null);
    if (!customerSession) {
      setActiveChatInquiryId(null);
      setIsChatOpen(false);
      setPendingChatDraft(null);
    }
  }, [customerSession, setActiveChatInquiryId]);

  const signInCustomerWithGoogle = useCallback(
    (fullName?: string, email?: string, avatarDataUrl?: string, profile?: CustomerAccountProfile) => {
      const nextSession = localCustomerPrefsService.signInWithGoogle(fullName, email, avatarDataUrl, profile);
      if (customerSession && customerSession.email.toLowerCase() !== nextSession.email.toLowerCase()) {
        setActiveChatInquiryId(null);
      }
      setCustomerSession({ ...nextSession, addresses: [] });
      setCustomerProfileStatus('loaded');
      setCustomerLoginVersion((version) => version + 1);
      void syncCustomerAddresses(nextSession.email);
      setSignInPromptOpen(false);
      return nextSession;
    },
    [customerSession, setActiveChatInquiryId, syncCustomerAddresses],
  );

  const signInCustomerWithEmail = useCallback(
    (fullName?: string, email?: string, avatarDataUrl?: string, profile?: CustomerAccountProfile) => {
      const nextSession = localCustomerPrefsService.signInWithEmail(fullName, email, avatarDataUrl, profile);
      if (customerSession && customerSession.email.toLowerCase() !== nextSession.email.toLowerCase()) {
        setActiveChatInquiryId(null);
      }
      setCustomerSession({ ...nextSession, addresses: [] });
      setCustomerProfileStatus('loaded');
      setCustomerLoginVersion((version) => version + 1);
      void syncCustomerAddresses(nextSession.email);
      setSignInPromptOpen(false);
      return nextSession;
    },
    [customerSession, setActiveChatInquiryId, syncCustomerAddresses],
  );

  const updateProfile = useCallback(
    (patch: ProfileUpdateDraft) => {
      if (session && !customerSession) {
        const nextAdmin = localAuthService.updateAdminProfile(patch);
        if (nextAdmin) setSession(nextAdmin);
        return;
      }
      const nextCustomer = localCustomerPrefsService.updateCustomerProfile(patch);
      setCustomerSession(nextCustomer);
      if (
        nextCustomer &&
        typeof fetch === 'function' &&
        (typeof navigator === 'undefined' || !navigator.userAgent?.includes('jsdom'))
      ) {
        void fetch(apiUrl('/api/auth/profile'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({
            email: nextCustomer.email,
            fullName: nextCustomer.fullName,
            avatarUrl: nextCustomer.avatarDataUrl ?? null,
          }),
        }).catch(() => undefined);
      }
      if (session) {
        const nextAdmin = localAuthService.updateAdminProfile(patch);
        if (nextAdmin) setSession(nextAdmin);
      }
    },
    [customerSession, session],
  );

  const saveCustomerOnboarding = useCallback(async (input: {
    preferredLanguage: 'en' | 'tl';
    phoneNumber?: string;
  }): Promise<CustomerSession> => {
    if (!customerSession) throw new Error('Sign in to finish setting up your account.');

    let profile: CustomerAccountProfile = {
      phoneNumber: input.phoneNumber ?? customerSession.phoneNumber ?? null,
      preferredLanguage: input.preferredLanguage,
      onboardingCompletedAt: input.phoneNumber || customerSession.phoneNumber || customerSession.provider === 'email'
        ? new Date().toISOString()
        : null,
    };

    if (!IS_JSDOM_ENV && typeof fetch === 'function') {
      const response = await fetch(apiUrl('/api/auth/onboarding'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          preferredLanguage: input.preferredLanguage,
          ...(input.phoneNumber ? { phoneNumber: input.phoneNumber } : {}),
        }),
      });
      const data = await response.json().catch(() => ({})) as {
        customer?: CustomerAccountProfile;
        error?: string;
      };
      if (!response.ok || !data.customer) {
        throw new Error(data.error || 'Unable to save your onboarding details. Please try again.');
      }
      if (input.phoneNumber) {
        const confirmedPhoneNumber = sanitizePhPhone(data.customer.phoneNumber ?? '');
        if (!isValidPhPhone(confirmedPhoneNumber) || confirmedPhoneNumber !== sanitizePhPhone(input.phoneNumber)) {
          throw new Error('Unable to confirm the saved phone number. Please try again.');
        }
      }
      profile = data.customer;
    }

    const nextCustomer = localCustomerPrefsService.updateCustomerProfile({
      phoneNumber: profile.phoneNumber ?? '',
      preferredLanguage: profile.preferredLanguage ?? input.preferredLanguage,
      onboardingCompletedAt: profile.onboardingCompletedAt ?? null,
    });
    setCustomerSession(nextCustomer);
    setCustomerProfileStatus('loaded');
    return nextCustomer;
  }, [customerSession]);

  const saveCustomerPhoneNumber = useCallback(async (value: string): Promise<CustomerSession> => {
    if (!customerSession) throw new Error('Sign in to save your phone number.');
    const phoneNumber = sanitizePhPhone(value);
    if (!isValidPhPhone(phoneNumber)) {
      throw new Error('Enter an 11-digit Philippine mobile number starting with 09.');
    }

    let savedPhoneNumber = phoneNumber;
    if (!IS_JSDOM_ENV && typeof fetch === 'function') {
      const response = await fetch(apiUrl('/api/auth/profile'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ phoneNumber }),
      });
      const data = await response.json().catch(() => ({})) as {
        customer?: { phoneNumber?: string | null };
        error?: string;
      };
      if (!response.ok || !data.customer) {
        throw new Error(data.error || 'Unable to save your phone number. Please try again.');
      }
      savedPhoneNumber = sanitizePhPhone(data.customer.phoneNumber ?? '');
      if (!isValidPhPhone(savedPhoneNumber) || savedPhoneNumber !== phoneNumber) {
        throw new Error('Unable to confirm the saved phone number. Please try again.');
      }
    }

    const nextCustomer = localCustomerPrefsService.updateCustomerProfile({ phoneNumber: savedPhoneNumber });
    setCustomerSession(nextCustomer);
    setCustomerProfileStatus('loaded');
    return nextCustomer;
  }, [customerSession]);

  const signOutCustomer = useCallback(() => {
    if (!IS_JSDOM_ENV && typeof fetch === 'function') {
      void fetch(apiUrl('/api/auth/customer/logout'), { method: 'POST', credentials: 'include' }).catch(() => undefined);
    }
    localCustomerPrefsService.signOutCustomer();
    setCustomerSession(null);
    setCustomerProfileStatus('loaded');
    if (!session) {
      setActiveChatInquiryId(null);
      setIsChatOpen(false);
      setPendingChatDraft(null);
    }
  }, [session, setActiveChatInquiryId]);

  const saveCustomerAddress = useCallback(async (address: CustomerAddress): Promise<CustomerAddress> => {
    if (!customerSession) throw new Error('Sign in to save an address.');
    if (IS_JSDOM_ENV || typeof fetch !== 'function') throw new Error('Address saving is unavailable right now.');
    const response = await fetch(apiUrl('/api/auth/customer/addresses'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({
        label: address.label,
        address: address.address,
        latitude: address.latitude,
        longitude: address.longitude,
        phoneNumber: address.phoneNumber,
      }),
    });
    const data = await response.json() as { address?: CustomerAddress; error?: string };
    if (!response.ok || !data.address) throw new Error(data.error || 'Unable to save this address.');
    const savedAddress = data.address;
    setCustomerSession((current) => current?.email.trim().toLowerCase() === customerSession.email.trim().toLowerCase()
      ? { ...current, addresses: [...(current.addresses ?? []), savedAddress] }
      : current);
    return savedAddress;
  }, [customerSession]);

  const removeCustomerAddress = useCallback(async (addressId: string): Promise<void> => {
    if (!customerSession) throw new Error('Sign in to manage saved addresses.');
    if (IS_JSDOM_ENV || typeof fetch !== 'function') throw new Error('Address management is unavailable right now.');
    const response = await fetch(apiUrl(`/api/auth/customer/addresses/${encodeURIComponent(addressId)}`), {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await response.json() as { error?: string };
    if (!response.ok) throw new Error(data.error || 'Unable to remove this address.');
    setCustomerSession((current) => current?.email.trim().toLowerCase() === customerSession.email.trim().toLowerCase()
      ? { ...current, addresses: (current.addresses ?? []).filter((address) => typeof address !== 'string' && address.id !== addressId) }
      : current);
  }, [customerSession]);

  const value = useMemo<AppStoreContextValue>(
    () => ({
      services,
      customers: snapshot.customers,
      inquiries: snapshot.inquiries,
      customerRequestSyncStatus,
      publicInquiryCount,
      completedRequestCount,
      statusCounts,
      session,
      customerSession,
      customerProfileStatus,
      customerLoginVersion,
      isAuthenticated,
      signInPromptOpen,
      openSignInPrompt,
      closeSignInPrompt,
      favoriteServiceIds,
      favoriteQuantities,
      toggleFavoriteService,
      setFavoriteQuantity,
      isChatOpen,
      chatServiceId,
      activeChatInquiryId,
      pendingChatDraft,
      setActiveChatInquiryId,
      openInquiryChat,
      clearPendingChatDraft,
      closeInquiryChat,
      listInquiries,
      getInquiryById,
      createInquiry,
      updateInquiry,
      updateInquiryStatus,
      addInquiryReply,
      addCustomerMessage,
      syncActiveInquiryFromBackend,
      listClients,
      getClientById,
      getClientInquiries,
      createClient,
      updateClient,
      deleteClient,
      resetDemoData,
      signIn,
      registerAdmin,
      signOut,
      signInCustomerWithGoogle,
      signInCustomerWithEmail,
      updateProfile,
      saveCustomerOnboarding,
      saveCustomerPhoneNumber,
      saveCustomerAddress,
      removeCustomerAddress,
      signOutCustomer,
    }),
    [
      services,
      snapshot.customers,
      snapshot.inquiries,
      customerRequestSyncStatus,
      publicInquiryCount,
      completedRequestCount,
      statusCounts,
      session,
      customerSession,
      customerProfileStatus,
      customerLoginVersion,
      isAuthenticated,
      signInPromptOpen,
      openSignInPrompt,
      closeSignInPrompt,
      favoriteServiceIds,
      favoriteQuantities,
      toggleFavoriteService,
      setFavoriteQuantity,
      isChatOpen,
      chatServiceId,
      activeChatInquiryId,
      pendingChatDraft,
      setActiveChatInquiryId,
      openInquiryChat,
      clearPendingChatDraft,
      closeInquiryChat,
      listInquiries,
      getInquiryById,
      createInquiry,
      updateInquiry,
      updateInquiryStatus,
      addInquiryReply,
      addCustomerMessage,
      syncActiveInquiryFromBackend,
      listClients,
      getClientById,
      getClientInquiries,
      createClient,
      updateClient,
      deleteClient,
      resetDemoData,
      signIn,
      registerAdmin,
      signOut,
      signInCustomerWithGoogle,
      signInCustomerWithEmail,
      updateProfile,
      saveCustomerOnboarding,
      saveCustomerPhoneNumber,
      saveCustomerAddress,
      removeCustomerAddress,
      signOutCustomer,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreContextValue {
  const ctx = useContext(AppStoreContext);
  if (!ctx) {
    throw new Error('useAppStore must be used inside AppStoreProvider');
  }
  return ctx;
}
