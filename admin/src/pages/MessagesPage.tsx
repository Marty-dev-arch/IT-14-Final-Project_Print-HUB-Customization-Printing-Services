import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  FileText,
  ImagePlus,
  Inbox,
  Phone,
  Search,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { ApiError, apiRequest, formatDateTime, SERVICE_NAMES } from '../lib/api';
import { notifyAdminNotificationCountsChanged } from '../lib/adminNotificationEvents';
import { startVisiblePolling } from '../lib/visiblePolling';
import { createClientMessageId } from '../lib/clientMessageId';
import type { ClientItem, InquiryItem } from '../types';

type InboxTab = 'all' | 'history';

interface PendingAdminReply {
  inquiryId: string;
  response: InquiryItem['responses'][number];
  delivery: 'sending' | 'failed' | 'sent';
}

const CHAT_THEME = { bubbleBg: '#E0F2FE', bubbleText: '#0C4A6E', btnBg: '#0EA5E9' };

const ADMIN_EMOJIS = [0x1f44d, 0x1f60a, 0x1f64f, 0x2705, 0x1f4e6, 0x2728].map((cp) =>
  String.fromCodePoint(cp),
);

function getInquiryAttachmentName(dataUrl: string): string {
  const mimeType = dataUrl.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase();
  if (mimeType === 'application/pdf') return 'print-document.pdf';
  if (mimeType === 'application/msword') return 'print-document.doc';
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'print-document.docx';
  if (mimeType === 'text/plain') return 'print-document.txt';
  return 'print-attachment';
}

function isUnreadForAdmin(inq: InquiryItem): boolean {
  const lastAdminReply = [...inq.responses].reverse().find((r) => r.senderRole === 'admin');
  const lastCustMsg = [...inq.responses].reverse().find((r) => r.senderRole === 'customer');
  const latestCustMs = new Date(lastCustMsg ? lastCustMsg.respondedAt : inq.submittedAt).getTime();
  if (lastAdminReply && new Date(lastAdminReply.respondedAt).getTime() >= latestCustMs) return false;
  if (inq.adminSeenAt && new Date(inq.adminSeenAt).getTime() >= latestCustMs) return false;
  return true;
}

function splitContactParts(rawSnapshot: string, clientContact?: string): { email: string; phone: string } {
  const source = clientContact ? `${clientContact} · ${rawSnapshot}` : rawSnapshot;
  const normalized = source.replace(/google\.customer@gmail\.com/gi, 'googlecustomer@gmail.com');
  const emailMatch = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.exec(normalized);
  const phoneMatch = /0\d{9,10}/.exec(normalized);
  return {
    email: emailMatch?.[0]?.toLowerCase() ?? '',
    phone: phoneMatch?.[0] ?? '',
  };
}

function CustomerAvatar({ name, avatarUrl }: { name: string; avatarUrl?: string }) {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        className="h-9 w-9 shrink-0 rounded-full border border-[#DCE8ED] bg-white object-cover"
      />
    );
  }
  return (
    <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#151515] text-xs font-semibold text-white">
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

export function MessagesPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [tab, setTab] = useState<InboxTab>(() => searchParams.get('folder') === 'history' ? 'history' : 'all');
  const [search, setSearch] = useState('');
  const [inquiries, setInquiries] = useState<InquiryItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialId);
  const [mobileConversationOpen, setMobileConversationOpen] = useState(Boolean(initialId));
  const [detail, setDetail] = useState<{
    inquiry: InquiryItem;
    client: ClientItem | null;
  } | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyImageDataUrl, setReplyImageDataUrl] = useState<string | undefined>(undefined);
  const [emojiOpen, setEmojiOpen] = useState(false);
  const [pendingReplies, setPendingReplies] = useState<PendingAdminReply[]>([]);
  const activeSendIdsRef = useRef(new Set<string>());
  const [listLoading, setListLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [clearHistoryOpen, setClearHistoryOpen] = useState(false);
  const [needsPin, setNeedsPin] = useState(false);
  const [reauthPin, setReauthPin] = useState('');
  const [clearError, setClearError] = useState<string | null>(null);
  const [clearingHistory, setClearingHistory] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const requestedId = searchParams.get('id');
    if (requestedId) {
      setSelectedId(requestedId);
      setMobileConversationOpen(true);
    }
  }, [searchParams]);

  const loadList = useCallback(async (silent = false) => {
    if (!silent) setListLoading(true);
    try {
      const qs = new URLSearchParams();
      qs.set('folder', tab === 'history' ? 'history' : 'active');
      if (search.trim()) qs.set('search', search.trim());
      const data = await apiRequest<{ inquiries: InquiryItem[] }>(`/api/admin/inquiries?${qs.toString()}`);
      setInquiries(data.inquiries);
      setSelectedId((prev) => {
        if (prev && data.inquiries.some((i) => i.id === prev)) return prev;
        return data.inquiries[0]?.id ?? '';
      });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer messages.');
    } finally {
      if (!silent) setListLoading(false);
    }
  }, [tab, search]);

  const markSeen = useCallback(async (id: string) => {
    try {
      await apiRequest(`/api/admin/inquiries/${encodeURIComponent(id)}/seen`, {
        method: 'POST',
      });
      notifyAdminNotificationCountsChanged();
      setInquiries((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, adminSeenAt: new Date().toISOString() } : item,
        ),
      );
    } catch {
      // Non-blocking seen marker
    }
  }, []);

  const loadDetail = useCallback(
    async (id: string, silent = false) => {
      if (!id) {
        setDetail(null);
        return;
      }
      if (!silent) setDetailLoading(true);
      try {
        const data = await apiRequest<{
          inquiry: InquiryItem;
          client: ClientItem | null;
        }>(`/api/admin/inquiries/${encodeURIComponent(id)}`);
        if (data.inquiry.serviceId !== 'General Inquiry') {
          setDetail(null);
          setError(null);
          navigate(`/order-request?id=${encodeURIComponent(data.inquiry.id)}`, { replace: true });
          return;
        }
        setDetail(data);
        setError(null);
        if (isUnreadForAdmin(data.inquiry)) {
          void markSeen(data.inquiry.id);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load this conversation.');
      } finally {
        if (!silent) setDetailLoading(false);
      }
    },
    [markSeen, navigate],
  );

  useEffect(() => {
    void loadList();
    return startVisiblePolling(() => loadList(true), 2000);
  }, [loadList]);

  useEffect(() => {
    void loadDetail(selectedId);
    if (!selectedId) return;
    return startVisiblePolling(() => loadDetail(selectedId, true), 1500);
  }, [selectedId, loadDetail]);

  useEffect(() => {
    if (!detail) return;
    const savedIds = new Set(detail.inquiry.responses.map((response) => response.id));
    setPendingReplies((pending) => {
      const next = pending.filter((reply) =>
        reply.inquiryId !== detail.inquiry.id || !savedIds.has(reply.response.id),
      );
      return next.length === pending.length ? pending : next;
    });
  }, [detail?.inquiry.id, detail?.inquiry.responses]);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setError('Please choose a photo under 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReplyImageDataUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  }

  async function persistAdminReply(pending: PendingAdminReply) {
    if (activeSendIdsRef.current.has(pending.response.id)) return;
    activeSendIdsRef.current.add(pending.response.id);
    setPendingReplies((items) => items.map((item) =>
      item.response.id === pending.response.id ? { ...item, delivery: 'sending' } : item,
    ));
    setError(null);
    try {
      await apiRequest(`/api/admin/inquiries/${encodeURIComponent(pending.inquiryId)}/responses`, {
        method: 'POST',
        body: {
          responseText: pending.response.responseText,
          imageDataUrl: pending.response.imageDataUrl,
          nextStatus: 'Answered',
          clientMessageId: pending.response.id,
        },
      });
      notifyAdminNotificationCountsChanged();
      setPendingReplies((items) => items.map((item) =>
        item.response.id === pending.response.id ? { ...item, delivery: 'sent' } : item,
      ));
      if (selectedId === pending.inquiryId) void loadDetail(pending.inquiryId, true);
      void loadList(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send reply.');
      setPendingReplies((items) => items.map((item) =>
        item.response.id === pending.response.id ? { ...item, delivery: 'failed' } : item,
      ));
    } finally {
      activeSendIdsRef.current.delete(pending.response.id);
    }
  }

  function handleSendReply(e: FormEvent) {
    e.preventDefault();
    if (!detail || (!replyText.trim() && !replyImageDataUrl)) return;
    const response: InquiryItem['responses'][number] = {
      id: createClientMessageId(),
      inquiryId: detail.inquiry.id,
      adminId: null,
      adminDisplayName: 'You',
      senderRole: 'admin',
      responseText: replyText.trim(),
      imageDataUrl: replyImageDataUrl,
      respondedAt: new Date().toISOString(),
    };
    const pending: PendingAdminReply = {
      inquiryId: detail.inquiry.id,
      response,
      delivery: 'sending',
    };
    setPendingReplies((items) => [...items, pending]);
    setReplyText('');
    setReplyImageDataUrl(undefined);
    setEmojiOpen(false);
    setError(null);
    void persistAdminReply(pending);
  }

  const visibleResponses = useMemo(() => {
    if (!detail) return [];
    const byId = new Map(detail.inquiry.responses.map((response) => [response.id, response]));
    for (const pending of pendingReplies) {
      if (pending.inquiryId === detail.inquiry.id && !byId.has(pending.response.id)) {
        byId.set(pending.response.id, pending.response);
      }
    }
    return [...byId.values()].sort(
      (first, second) => new Date(first.respondedAt).getTime() - new Date(second.respondedAt).getTime(),
    );
  }, [detail, pendingReplies]);

  async function handleClearMessageHistory(e: FormEvent) {
    e.preventDefault();
    if (clearingHistory) return;
    setClearingHistory(true);
    setClearError(null);
    const endpoint = '/api/admin/inquiries/history/all';
    try {
      try {
        await apiRequest(endpoint, { method: 'DELETE' });
      } catch (err) {
        if (err instanceof ApiError && err.data.requireReauth) {
          if (reauthPin.length !== 6) {
            setNeedsPin(true);
            setClearError('Enter your 6-digit security PIN to confirm.');
            setClearingHistory(false);
            return;
          }
          await apiRequest('/api/admin/auth/reauth', {
            method: 'POST',
            body: { pin: reauthPin },
          });
          await apiRequest(endpoint, { method: 'DELETE' });
        } else {
          throw err;
        }
      }
      setClearHistoryOpen(false);
      setNeedsPin(false);
      setReauthPin('');
      setSelectedId('');
      setDetail(null);
      await loadList();
    } catch (err) {
      setClearError(err instanceof Error ? err.message : 'Unable to delete message history.');
    } finally {
      setClearingHistory(false);
    }
  }

  const headerContact = detail
    ? splitContactParts(detail.inquiry.customerContactSnapshot, detail.client?.contactInfo)
    : { email: '', phone: '' };

  return (
    <div className="flex min-h-0 flex-1 flex-col w-full space-y-4 overflow-hidden">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#151515]">Message</h1>
          <p className="mt-1 text-sm text-[#667982]">Here are your customer messages</p>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Message views">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'all'}
            onClick={() => {
              setTab('all');
              searchParams.delete('status');
              setSearchParams(searchParams, { replace: true });
            }}
            className={`rounded-xl border px-4 py-2 text-xs transition-colors cursor-pointer ${
              tab === 'all'
                ? 'border-[#0799bf] bg-[#0799bf] font-semibold text-white'
                : 'border-[#DCE8ED] bg-white font-medium text-[#536F79] hover:bg-[#F5FAFC] hover:text-[#151515] active:border-[#38BDF8] active:bg-[#E4F8FC] active:text-[#0799bf]'
            }`}
          >
            All Messages
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'history'}
            onClick={() => setTab('history')}
            className={`rounded-xl border px-4 py-2 text-xs transition-colors cursor-pointer ${
              tab === 'history'
                ? 'border-[#0799bf] bg-[#0799bf] font-semibold text-white'
                : 'border-[#DCE8ED] bg-white font-medium text-[#536F79] hover:bg-[#F5FAFC] hover:text-[#151515] active:border-[#38BDF8] active:bg-[#E4F8FC] active:text-[#0799bf]'
            }`}
          >
            Message History
          </button>
          {tab === 'history' && (
            <button
              type="button"
              disabled={inquiries.length === 0}
              onClick={() => {
                setClearHistoryOpen(true);
                setNeedsPin(false);
                setReauthPin('');
                setClearError(null);
              }}
              className={`btn-admin-danger py-2 px-3.5 text-xs ${clearHistoryOpen ? 'is-active' : ''}`}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete All
            </button>
          )}
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => { void loadList(); if (selectedId) void loadDetail(selectedId); }}
            className="min-h-11 rounded-lg border border-[#FCA5A5] bg-white px-3 font-semibold text-[#991B1B]"
          >
            Retry
          </button>
        </div>
      )}

      {/* Spanned Full-Viewport 2-Column Inbox */}
      <div className="grid min-h-0 w-full min-w-0 flex-1 overflow-hidden rounded-2xl border border-[#DCE8ED] bg-white lg:grid-cols-12">
        <div className={`${mobileConversationOpen ? 'hidden' : 'flex'} min-h-0 min-w-0 flex-col overflow-hidden border-b border-[#DCE8ED] lg:col-span-4 lg:flex lg:border-b-0 lg:border-r`}>
          <div className="border-b border-[#F5FAFC] p-3.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer or message..."
                aria-label="Search messages"
                className="h-10 w-full rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] pl-9 pr-3 text-sm text-[#151515]"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-[#F5FAFC] overflow-y-auto overscroll-contain">
            {listLoading && inquiries.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#667982]" role="status">Loading customer messages…</div>
            ) : error && inquiries.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#667982]">Messages could not be loaded.</div>
            ) : inquiries.length === 0 ? (
              <div className="flex flex-col items-center justify-center p-12 text-center">
                <Inbox className="h-6 w-6 text-[#858585]" strokeWidth={1.5} />
                <p className="mt-2 text-sm font-medium text-[#151515]">
                  {tab === 'history' ? 'No archived message history yet' : 'No active customer messages'}
                </p>
              </div>
            ) : (
              inquiries.map((inq) => {
                const active = inq.id === selectedId;
                const unread = isUnreadForAdmin(inq);
                const lastResp = inq.responses[inq.responses.length - 1];
                const rawPreview = lastResp
                  ? lastResp.responseText || 'Sent a photo'
                  : inq.message;
                const previewText =
                  lastResp?.senderRole === 'admin' ? `You: ${rawPreview}` : rawPreview;

                return (
                  <button
                    key={inq.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(inq.id);
                      setMobileConversationOpen(true);
                    }}
                    className={`flex min-h-[4.5rem] w-full items-start gap-3 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#E4F8FC]/65'
                        : 'hover:bg-[#F5FAFC] active:bg-[#E4F8FC]/65'
                    }`}
                  >
                    <CustomerAvatar
                      name={inq.customerNameSnapshot}
                      avatarUrl={inq.customerAvatarUrl}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`truncate text-sm ${
                            unread
                              ? 'font-bold text-[#0A0A0A]'
                              : 'font-medium text-[#152127]'
                          }`}
                        >
                          {inq.customerNameSnapshot}
                        </p>
                        <span className="shrink-0 text-[11px] text-[#858585] tabular-nums">
                          {formatDateTime(inq.updatedAt)}
                        </span>
                      </div>
                      <p
                        className={`mt-1 truncate text-xs ${
                          unread ? 'font-bold text-[#0A0A0A]' : 'font-normal text-[#667982]'
                        }`}
                      >
                        {previewText}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className={`${mobileConversationOpen ? 'flex' : 'hidden'} min-h-0 min-w-0 flex-col overflow-hidden lg:col-span-8 lg:flex`}>
          {!detail ? (
            <div className="flex flex-1 flex-col items-center justify-center p-10 text-center">
              <button type="button" onClick={() => setMobileConversationOpen(false)} className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE8ED] px-3 text-sm font-medium text-[#536F79] lg:hidden">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to messages
              </button>
              {detailLoading ? (
                <p className="text-base font-medium text-[#667982]" role="status">Loading conversation…</p>
              ) : error ? (
                <p className="text-base font-medium text-[#B91C1C]">Conversation could not be loaded.</p>
              ) : (
                <>
                  <p className="text-base font-medium text-[#151515]">Select a customer conversation</p>
                  <p className="mt-1 text-sm text-[#667982]">
                    Messages, photos, customer contact details, and reply controls appear here.
                  </p>
                </>
              )}
            </div>
          ) : (
            <>
              <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[#F5FAFC] px-4 py-4 sm:px-6">
                <div className="flex items-center gap-3 min-w-0">
                  <button type="button" onClick={() => setMobileConversationOpen(false)} aria-label="Back to messages" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#DCE8ED] text-[#536F79] lg:hidden">
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <CustomerAvatar
                    name={detail.inquiry.customerNameSnapshot}
                    avatarUrl={detail.inquiry.customerAvatarUrl}
                  />
                  <div className="min-w-0">
                    <h2 className="truncate text-base font-bold text-[#151515]">
                      {detail.inquiry.customerNameSnapshot}
                    </h2>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 truncate text-xs text-[#667982]">
                      <span>
                        {detail.inquiry.serviceId === 'General Inquiry'
                          ? 'Product & shop question'
                          : detail.inquiry.orderItem ||
                            SERVICE_NAMES[detail.inquiry.serviceId] ||
                            detail.inquiry.serviceId}
                      </span>
                      {headerContact.email && <span>{headerContact.email}</span>}
                    </p>
                    {headerContact.phone && (
                      <p className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#152127] tabular-nums">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-[#151515]" aria-hidden="true" />
                        <span>({headerContact.phone})</span>
                      </p>
                    )}
                  </div>
                </div>

              </div>

              <div role="log" aria-label="Conversation messages" aria-live="polite" className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#F5FAFC]/60 p-4 sm:p-6">
                <div className="flex flex-col items-start gap-1">
                  <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#DCE8ED] bg-white px-4 py-3 text-sm text-[#151515]">
                    <p className="whitespace-pre-wrap">{detail.inquiry.message}</p>
                  </div>
                  <span className="px-1 text-[11px] text-[#858585] tabular-nums">
                    {detail.inquiry.customerNameSnapshot} · {formatDateTime(detail.inquiry.submittedAt)}
                  </span>
                </div>

                {Object.entries(detail.inquiry.orderFieldAnswers ?? {}).map(([serviceId, answers]) => {
                  const visibleAnswers = answers.filter((answer) => answer.value !== '');
                  if (!visibleAnswers.length) return null;
                  return (
                    <section key={serviceId} aria-label={`${SERVICE_NAMES[serviceId] ?? serviceId} form answers`} className="w-full max-w-2xl rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                      <h3 className="text-sm font-semibold text-[#151515]">{SERVICE_NAMES[serviceId] ?? serviceId} order details</h3>
                      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                        {visibleAnswers.map((answer) => (
                          <div key={answer.key} className="min-w-0 rounded-xl bg-[#F5FAFC] p-3">
                            <dt className="text-xs font-medium text-[#667982]">{answer.label}</dt>
                            <dd className="mt-1 break-words whitespace-pre-wrap text-sm text-[#151515]">{answer.value === 'true' ? 'Yes' : answer.value === 'false' ? 'No' : answer.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </section>
                  );
                })}

                {visibleResponses.map((resp) => {
                  const isAdmin = resp.senderRole === 'admin';
                  const pending = pendingReplies.find((item) => item.response.id === resp.id);
                  return (
                    <div
                      key={resp.id}
                      className={`flex flex-col gap-1 ${isAdmin ? 'items-end' : 'items-start'}`}
                    >
                      {resp.imageDataUrl && (
                        resp.imageDataUrl.startsWith('data:application/') || resp.imageDataUrl.startsWith('data:text/plain;') ? (
                          <a
                            href={resp.imageDataUrl}
                            download={getInquiryAttachmentName(resp.imageDataUrl)}
                            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE8ED] bg-white px-4 py-2 text-sm font-semibold text-[#087fa1] hover:bg-[#F0FAFC]"
                          >
                            <FileText size={18} aria-hidden="true" />
                            Download attached file
                          </a>
                        ) : (
                          <img
                            src={resp.imageDataUrl}
                            alt="Message attachment"
                            className="max-h-56 rounded-xl border border-[#DCE8ED] bg-white object-contain"
                          />
                        )
                      )}
                      {resp.responseText && (
                        <div
                          style={
                            isAdmin
                              ? { backgroundColor: CHAT_THEME.bubbleBg, color: CHAT_THEME.bubbleText }
                              : undefined
                          }
                          className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                            isAdmin
                              ? 'rounded-tr-sm'
                              : 'rounded-tl-sm border border-[#DCE8ED] bg-white text-[#151515]'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{resp.responseText}</p>
                        </div>
                      )}
                      <span className="px-1 text-[11px] text-[#858585] tabular-nums">
                        {pending?.delivery === 'sending'
                          ? 'Sending…'
                          : `${isAdmin ? 'You' : resp.adminDisplayName} · ${formatDateTime(resp.respondedAt)}`}
                      </span>
                      {pending?.delivery === 'failed' && (
                        <button
                          type="button"
                          onClick={() => void persistAdminReply(pending)}
                          className="min-h-11 px-2 text-xs font-semibold text-red-600 underline underline-offset-2"
                        >
                          Message not sent · Retry
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>

              <form onSubmit={handleSendReply} className="shrink-0 space-y-2.5 border-t border-[#F5FAFC] bg-white p-4">
                {replyImageDataUrl && (
                  <div className="inline-flex items-center gap-2 rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] p-1.5">
                    <img
                      src={replyImageDataUrl}
                      alt="Pending attachment"
                      className="h-11 w-11 rounded-lg object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setReplyImageDataUrl(undefined)}
                      aria-label="Remove attachment"
                      className="flex h-6 w-6 items-center justify-center rounded-full text-[#667982] hover:bg-[#DCE8ED] cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {emojiOpen && (
                  <div className="flex max-w-full flex-wrap items-center gap-1 rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] px-2.5 py-1.5">
                    {ADMIN_EMOJIS.map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => setReplyText((prev) => `${prev}${em}`)}
                        className="flex h-11 w-11 items-center justify-center rounded-lg text-base hover:bg-white cursor-pointer"
                      >
                        {em}
                      </button>
                    ))}
                  </div>
                )}

                <textarea
                  rows={2}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write an administrator response..."
                  className="w-full rounded-xl border border-[#DCE8ED] bg-[#F5FAFC] px-4 py-2.5 text-sm text-[#151515]"
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                  tabIndex={-1}
                />

                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Upload photo"
                      title="Upload photo"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE8ED] bg-white text-[#536F79] hover:bg-[#F5FAFC] hover:text-[#151515] active:border-[#38BDF8] active:bg-[#E4F8FC] active:text-[#0799bf] cursor-pointer"
                    >
                      <ImagePlus className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEmojiOpen((prev) => !prev)}
                      aria-label="Add emoji"
                      aria-expanded={emojiOpen}
                      title="Add emoji"
                      className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#DCE8ED] bg-white text-[#536F79] hover:bg-[#F5FAFC] hover:text-[#151515] active:border-[#38BDF8] active:bg-[#E4F8FC] active:text-[#0799bf] cursor-pointer"
                    >
                      <Smile className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={!replyText.trim() && !replyImageDataUrl}
                    style={{ backgroundColor: CHAT_THEME.btnBg, borderColor: CHAT_THEME.btnBg }}
                    className="btn-admin-submit"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    {pendingReplies.some((item) => item.delivery === 'sending') ? 'Sending…' : 'Send Response'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      {clearHistoryOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setClearHistoryOpen(false)}
        >
          <form
            onSubmit={handleClearMessageHistory}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-4 space-y-4 shadow-xl sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#151515]">Delete All Message History?</h2>
            <p className="text-sm leading-relaxed text-[#667982]">
              This permanently clears all archived and replied inquiry conversations from Message
              History.
            </p>
            {clearError && <p className="text-xs font-medium text-[#DC2626]">{clearError}</p>}
            {needsPin && (
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                required
                value={reauthPin}
                onChange={(e) => setReauthPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit Security PIN"
                className="h-10 w-full rounded-xl border border-[#DCE8ED] px-3 text-sm tabular-nums"
              />
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setClearHistoryOpen(false)}
                className="rounded-xl border border-[#DCE8ED] px-4 py-2 text-sm text-[#667982] hover:bg-[#F5FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={clearingHistory}
                className="rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {clearingHistory ? 'Deleting...' : 'Delete All'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
