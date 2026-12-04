import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChatImageAttachment } from '../components/ChatImageAttachment';
import { Archive, Check, ClipboardCheck, Clock3, ImagePlus, MessageSquare, Search, Send, ShoppingBag, UserRound, X } from 'lucide-react';
import { apiRequest, formatDateTime, SERVICE_NAMES } from '../lib/api';
import { notifyAdminNotificationCountsChanged } from '../lib/adminNotificationEvents';
import { startVisiblePolling } from '../lib/visiblePolling';
import type { InquiryItem, InquiryStatus } from '../types';

type RequestFilter = 'All' | InquiryStatus;

const STATUS_STYLE: Record<InquiryStatus, string> = {
  Pending: 'border-[#F1D89E] bg-[#FCEBC5] text-[#896613]',
  Answered: 'border-[#BDD5E9] bg-[#DCEAF5] text-[#3D6788]',
  Completed: 'border-[#C8DDCB] bg-[#E6F0E5] text-[#356348]',
  Cancelled: 'border-[#F2C5B9] bg-[#FFF0EA] text-[#A63A27]',
};

function serviceLabel(request: InquiryItem): string {
  return request.orderItem || SERVICE_NAMES[request.serviceId] || request.serviceId;
}

function statusLabel(status: RequestFilter): string {
  if (status === 'Answered') return 'To Create';
  if (status === 'Cancelled') return 'Canceled';
  return status;
}

function getAttachmentName(dataUrl: string): string {
  const mimeType = dataUrl.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase();
  if (mimeType === 'application/pdf') return 'order-attachment.pdf';
  if (mimeType === 'application/msword') return 'order-attachment.doc';
  if (mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'order-attachment.docx';
  if (mimeType === 'text/plain') return 'order-attachment.txt';
  return 'order-attachment';
}

function isDownloadableAttachment(dataUrl: string): boolean {
  return dataUrl.startsWith('data:application/') || dataUrl.startsWith('data:text/');
}

function RequestFileAttachment({ src }: { src: string }) {
  const mimeType = src.match(/^data:([^;,]+)/i)?.[1]?.toLowerCase();
  const canPreviewInBrowser = mimeType === 'application/pdf' || mimeType === 'text/plain';
  return (
    <div className="flex flex-wrap items-center gap-2">
      {canPreviewInBrowser && (
        <a
          href={src}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center rounded-xl border border-[#DCE8ED] bg-white px-4 py-2 text-sm font-semibold text-[#087fa1] hover:bg-[#F0FAFC]"
        >
          View file
        </a>
      )}
      <a
        href={src}
        download={getAttachmentName(src)}
        className="inline-flex min-h-11 items-center rounded-xl border border-[#DCE8ED] bg-white px-4 py-2 text-sm font-semibold text-[#087fa1] hover:bg-[#F0FAFC]"
      >
        Save file
      </a>
      {!canPreviewInBrowser && <span className="text-xs text-[#667982]">Save the file to open it.</span>}
    </div>
  );
}

function isUnreadForAdmin(inquiry: InquiryItem): boolean {
  const lastAdminReply = [...inquiry.responses].reverse().find((response) => response.senderRole === 'admin');
  const lastCustomerMessage = [...inquiry.responses].reverse().find((response) => response.senderRole === 'customer');
  const latestCustomerAt = new Date(lastCustomerMessage?.respondedAt ?? inquiry.submittedAt).getTime();
  if (lastAdminReply && new Date(lastAdminReply.respondedAt).getTime() >= latestCustomerAt) return false;
  if (inquiry.adminSeenAt && new Date(inquiry.adminSeenAt).getTime() >= latestCustomerAt) return false;
  return true;
}

export function OrderRequestPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const detailId = searchParams.get('id') ?? '';
  const [requests, setRequests] = useState<InquiryItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RequestFilter>(() => {
    const initialStatus = searchParams.get('status');
    return ['Pending', 'Answered', 'Completed', 'Cancelled'].includes(initialStatus ?? '')
      ? initialStatus as InquiryStatus
      : 'All';
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<InquiryItem | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [replyImageDataUrl, setReplyImageDataUrl] = useState<string | undefined>();
  const [sendingReply, setSendingReply] = useState(false);
  const [statusDraft, setStatusDraft] = useState<InquiryStatus>('Pending');
  const [statusSaving, setStatusSaving] = useState(false);
  const [requestActionBusy, setRequestActionBusy] = useState(false);
  const [detailSuccess, setDetailSuccess] = useState<string | null>(null);
  const [pendingDecision, setPendingDecision] = useState<{ request: InquiryItem; action: 'approve' | 'decline' } | null>(null);
  const [decisionBusy, setDecisionBusy] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const prefetchedRequestRef = useRef<InquiryItem | null>(null);
  const replyInFlight = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const requestedStatus = searchParams.get('status');
    setFilter(['Pending', 'Answered', 'Completed', 'Cancelled'].includes(requestedStatus ?? '')
      ? requestedStatus as InquiryStatus
      : 'All');
  }, [searchParams]);

  const loadRequests = useCallback(async (silent = false) => {
    setError(null);
    try {
      const params = new URLSearchParams({ folder: 'order-requests', status: 'All' });
      const result = await apiRequest<{ inquiries: InquiryItem[] }>(`/api/admin/inquiries?${params.toString()}`);
      setRequests(result.inquiries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer requests.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadRequests();
    return startVisiblePolling(() => loadRequests(true), 5000);
  }, [loadRequests]);

  const loadRequestDetail = useCallback(async (id: string, silent = false) => {
    if (!id) {
      setSelectedRequest(null);
      setDetailError(null);
      return;
    }
    if (!silent) setDetailLoading(true);
    try {
      const data = await apiRequest<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(id)}`);
      if (data.inquiry.serviceId === 'General Inquiry') {
        setSelectedRequest(null);
        setDetailError('This is a customer message. Open it from the Messages page.');
        return;
      }
      let inquiry = data.inquiry;
      setSelectedRequest(inquiry);
      setDetailError(null);
      if (isUnreadForAdmin(inquiry)) {
        const seen = await apiRequest<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(id)}/seen`, { method: 'POST' });
        inquiry = seen.inquiry;
        setSelectedRequest(inquiry);
        notifyAdminNotificationCountsChanged();
      }
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load this request.');
    } finally {
      if (!silent) setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedRequest?.id === detailId) setStatusDraft(selectedRequest.status);
  }, [detailId, selectedRequest?.id, selectedRequest?.status]);

  useEffect(() => {
    const prefetchedRequest = prefetchedRequestRef.current?.id === detailId ? prefetchedRequestRef.current : null;
    prefetchedRequestRef.current = null;
    if (!prefetchedRequest) setSelectedRequest(null);
    setReplyText('');
    setReplyImageDataUrl(undefined);
    setDetailError(null);
    setDetailSuccess(null);
    if (!detailId) {
      setSelectedRequest(null);
      setDetailLoading(false);
      return;
    }
    void loadRequestDetail(detailId, Boolean(prefetchedRequest));
    return startVisiblePolling(() => loadRequestDetail(detailId, true), 5000);
  }, [detailId, loadRequestDetail]);

  useEffect(() => {
    if (!detailId) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSearchParams((previous) => {
          const next = new URLSearchParams(previous);
          next.delete('id');
          return next;
        });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [detailId, setSearchParams]);

  function closeRequestDetail() {
    const next = new URLSearchParams(searchParams);
    next.delete('id');
    setSearchParams(next);
  }

  function handleArtworkChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setDetailError('Choose a file smaller than 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setReplyImageDataUrl(reader.result);
        setDetailError(null);
      }
    };
    reader.onerror = () => setDetailError('Unable to read this file. Please choose it again.');
    reader.readAsDataURL(file);
  }

  async function handleRequestStatusSave() {
    if (!selectedRequest || statusSaving || statusDraft === selectedRequest.status) return;
    setStatusSaving(true);
    setDetailError(null);
    setDetailSuccess(null);
    try {
      const data = await apiRequest<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(selectedRequest.id)}/status`, {
        method: 'PATCH',
        body: { status: statusDraft },
      });
      setSelectedRequest(data.inquiry);
      await loadRequests(true);
      notifyAdminNotificationCountsChanged();
      setDetailSuccess('Request status saved.');
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to update this request status.');
    } finally {
      setStatusSaving(false);
    }
  }

  async function handleAcceptRequest() {
    if (!selectedRequest || requestActionBusy) return;
    setRequestActionBusy(true);
    setDetailError(null);
    setDetailSuccess(null);
    try {
      const data = await apiRequest<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(selectedRequest.id)}/accept`, { method: 'POST' });
      setSelectedRequest(data.inquiry);
      await loadRequests(true);
      notifyAdminNotificationCountsChanged();
      setDetailSuccess('Request accepted. Customer Records will include it after it is marked Completed.');
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to accept this request.');
    } finally {
      setRequestActionBusy(false);
    }
  }

  async function confirmListDecision() {
    if (!pendingDecision || decisionBusy) return;
    const { request, action } = pendingDecision;
    setDecisionBusy(true);
    setDecisionError(null);
    try {
      if (action === 'approve') {
        await apiRequest(`/api/admin/inquiries/${encodeURIComponent(request.id)}/accept`, { method: 'POST' });
        setDetailSuccess(`${request.referenceCode} approved and moved to To Create.`);
      } else {
        await apiRequest(`/api/admin/inquiries/${encodeURIComponent(request.id)}/status`, {
          method: 'PATCH',
          body: { status: 'Cancelled' },
        });
        setDetailSuccess(`${request.referenceCode} declined and marked Canceled.`);
      }
      setPendingDecision(null);
      await loadRequests(true);
      notifyAdminNotificationCountsChanged();
      if (selectedRequest?.id === request.id) await loadRequestDetail(request.id, true);
    } catch (err) {
      setDecisionError(err instanceof Error ? err.message : `Unable to ${action} this request.`);
    } finally {
      setDecisionBusy(false);
    }
  }

  async function handleArchiveRequest() {
    if (!selectedRequest || requestActionBusy) return;
    setRequestActionBusy(true);
    setDetailError(null);
    setDetailSuccess(null);
    try {
      const data = await apiRequest<{ inquiry: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(selectedRequest.id)}/decline`, { method: 'POST' });
      setSelectedRequest(data.inquiry);
      await loadRequests(true);
      notifyAdminNotificationCountsChanged();
      setDetailSuccess('Request moved to request history.');
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to archive this request.');
    } finally {
      setRequestActionBusy(false);
    }
  }

  async function handleSendReply(event: FormEvent) {
    event.preventDefault();
    if (!selectedRequest || replyInFlight.current || (!replyText.trim() && !replyImageDataUrl)) return;
    replyInFlight.current = true;
    setSendingReply(true);
    setDetailError(null);
    setDetailSuccess(null);
    try {
      const result = await apiRequest<{ inquiry?: InquiryItem }>(`/api/admin/inquiries/${encodeURIComponent(selectedRequest.id)}/responses`, {
        method: 'POST',
        body: {
          responseText: replyText.trim(),
          imageDataUrl: replyImageDataUrl,
          nextStatus: selectedRequest.status === 'Pending' ? 'Answered' : selectedRequest.status,
        },
      });
      setReplyText('');
      setReplyImageDataUrl(undefined);
      if (result.inquiry) setSelectedRequest(result.inquiry);
      else await loadRequestDetail(selectedRequest.id, true);
      await loadRequests(true);
      notifyAdminNotificationCountsChanged();
      setDetailSuccess('Your update was sent.');
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to send this update.');
    } finally {
      replyInFlight.current = false;
      setSendingReply(false);
    }
  }

  const counts = useMemo(() => ({
    All: requests.length,
    Pending: requests.filter((request) => request.status === 'Pending').length,
    Answered: requests.filter((request) => request.status === 'Answered').length,
    Completed: requests.filter((request) => request.status === 'Completed').length,
    Cancelled: requests.filter((request) => request.status === 'Cancelled').length,
  }), [requests]);

  const visibleRequests = useMemo(() => {
    const query = search.trim().toLowerCase();
    return requests.filter((request) => {
      if (filter !== 'All' && request.status !== filter) return false;
      if (!query) return true;
      const searchable = [
        request.referenceCode,
        request.customerNameSnapshot,
        request.customerContactSnapshot,
        request.serviceId,
        serviceLabel(request),
        request.message,
      ].join(' ').toLowerCase();
      return searchable.includes(query);
    });
  }, [filter, requests, search]);

  const submittedDetails = selectedRequest
    ? Object.entries(selectedRequest.orderFieldAnswers ?? {}).flatMap(([serviceId, answers]) =>
      answers.filter((answer) => answer.value !== '').map((answer) => ({ serviceId, answer })),
    )
    : [];

  const filters: RequestFilter[] = ['All', 'Pending', 'Answered', 'Completed', 'Cancelled'];
  const statusCards = [
    { status: 'Pending' as const, value: counts.Pending, icon: Clock3, color: 'text-[#A27A18]' },
    { status: 'Answered' as const, label: 'To Create', value: counts.Answered, icon: MessageSquare, color: 'text-[#477497]' },
    { status: 'Completed' as const, value: counts.Completed, icon: ClipboardCheck, color: 'text-[#467052]' },
    { status: 'Cancelled' as const, label: 'Canceled', value: counts.Cancelled, icon: Archive, color: 'text-[#A63A27]' },
  ];

  return (
    <div className="w-full space-y-6 pb-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#667982]">Customer orders</p>
          <h1 className="mt-1 text-[32px] font-bold tracking-tight text-[#151515]">Order Requests</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#667982]">Review order requests, update their status, and reply to customers here. Customer messages stay in Messages.</p>
        </div>
        <div className="rounded-2xl border border-[#DCE8ED] bg-[#FFFFFF]/85 px-4 py-3 text-sm text-[#667982]">
          <span className="font-semibold text-[#151515]">{requests.length}</span> total requests
        </div>
      </section>

      <section aria-label="Filter by order status" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statusCards.map((card) => {
          const Icon = card.icon;
          const active = filter === card.status;
          return (
            <button
              key={card.status}
              type="button"
              onClick={() => setFilter(card.status)}
              aria-pressed={active}
              className={`group rounded-[20px] border p-4 text-left shadow-[0_4px_14px_rgba(75,56,35,0.035)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#9BDCE9] hover:bg-[#F8FDFF] hover:shadow-[0_10px_24px_rgba(7,153,191,0.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf] active:translate-y-0 ${active ? 'border-[#0799bf] bg-[#E4F8FC]/70 ring-1 ring-[#0799bf]/20' : 'border-[#DCE8ED] bg-[#FFFFFF]/85'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#667982]">{'label' in card ? card.label : statusLabel(card.status)}</span>
                <Icon className={`h-4 w-4 ${card.color}`} aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-[#151515] tabular-nums">{card.value}</p>
            </button>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-[24px] border border-[#DCE8ED] bg-[#FFFFFF]/90 shadow-[0_4px_18px_rgba(75,56,35,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE8ED] px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-[#151515]">Customer requests</h2>
            <p className="mt-0.5 text-xs text-[#667982]">Showing {visibleRequests.length} of {requests.length} requests</p>
          </div>
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search customer, service, or request..."
              aria-label="Search customer requests"
              className="h-10 w-full rounded-full border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515] placeholder:text-[#858585] focus:border-[#0799bf]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-2 border-b border-[#DCE8ED] px-5 py-3 sm:px-6" role="group" aria-label="Filter requests by status">
          {filters.map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              aria-pressed={filter === status}
              className={`rounded-full border px-3.5 py-1.5 text-xs transition-colors ${filter === status ? 'border-[#292929] bg-[#292929] font-semibold text-white' : 'border-[#DCE8ED] bg-white text-[#667982] hover:bg-[#F5FAFC]'}`}
            >
              {statusLabel(status)}
              <span className="ml-1.5 opacity-75">{counts[status]}</span>
            </button>
          ))}
        </div>

        {error && requests.length === 0 ? (
          <div role="alert" className="m-5 rounded-2xl border border-[#F2C5B9] bg-[#FFF0EA] px-4 py-3 text-sm text-[#A63A27]">{error} Refreshing automatically…</div>
        ) : loading ? (
          <p className="px-5 py-12 text-center text-sm text-[#667982]">Loading customer requests...</p>
        ) : (
          <>
          {error && <div role="status" className="mx-5 mt-4 rounded-xl border border-[#F2D7B8] bg-[#FFF8ED] px-4 py-3 text-sm text-[#8A5B1D]">Refresh failed: {error}. Showing the last loaded requests and retrying automatically.</div>}
          {visibleRequests.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-5 py-14 text-center">
            <ShoppingBag className="h-7 w-7 text-[#A99C8D]" strokeWidth={1.5} aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-[#151515]">{requests.length ? 'No requests match these filters' : 'No customer requests yet'}</p>
            <p className="mt-1 text-xs text-[#667982]">New customer inquiries will appear here automatically.</p>
          </div>
          ) : (
          <div className="overflow-x-auto overscroll-x-contain" role="region" aria-label="Customer requests table; scroll horizontally on small screens" tabIndex={0}>
            <table className="w-full min-w-[1120px] text-left text-sm">
              <thead className="border-b border-[#DCE8ED] bg-[#F5FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#667982]">
                <tr>
                  <th className="px-5 py-3.5">Request</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Qty</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5 text-right">Request details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0E6DA]">
                {visibleRequests.map((request) => (
                  <tr key={request.id} className="transition-colors hover:bg-[#F5FAFC]">
                    <td className="max-w-[330px] px-5 py-4">
                      <p className="font-semibold text-[#151515]">{serviceLabel(request)}</p>
                      <p className="mt-0.5 truncate text-xs text-[#667982]">{request.message}</p>
                      <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-[#858585]">{request.referenceCode}{request.archivedToHistory && <><span aria-hidden="true">·</span><Archive className="h-3 w-3" aria-hidden="true" /> In history</>}</span>
                    </td>
                    <td className="px-4 py-4">
                      <p className="font-medium text-[#152127]">{request.customerNameSnapshot}</p>
                      <p className="mt-0.5 max-w-[180px] truncate text-xs text-[#667982]">{request.customerContactSnapshot}</p>
                    </td>
                    <td className="px-4 py-4 text-[#536F79] tabular-nums">{request.quantity ?? 1}</td>
                    <td className="px-4 py-4 font-medium text-[#152127] tabular-nums">{typeof request.totalPrice === 'number' ? `₱${request.totalPrice.toLocaleString()}` : '—'}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[request.status]}`}>{statusLabel(request.status)}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-[#667982]">{formatDateTime(request.submittedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center justify-end gap-2">
                        {request.status === 'Pending' && <>
                          <button type="button" onClick={() => { setDecisionError(null); setPendingDecision({ request, action: 'approve' }); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#BDDCC6] bg-[#F0F7EF] px-3 py-2 text-xs font-semibold text-[#356348] transition-colors hover:bg-[#E5F1E3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#356348]"><Check className="h-3.5 w-3.5" aria-hidden="true" />Approve</button>
                          <button type="button" onClick={() => { setDecisionError(null); setPendingDecision({ request, action: 'decline' }); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#F2C5B9] bg-[#FFF0EA] px-3 py-2 text-xs font-semibold text-[#A63A27] transition-colors hover:bg-[#FFE5DB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A63A27]"><X className="h-3.5 w-3.5" aria-hidden="true" />Decline</button>
                        </>}
                        <button type="button" onClick={() => {
                          prefetchedRequestRef.current = request;
                          setSelectedRequest(request);
                          setStatusDraft(request.status);
                          setDetailLoading(false);
                          setDetailError(null);
                          setSearchParams({ id: request.id });
                        }} className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-[#BFEAF4] bg-[#E4F8FC] px-3.5 py-2 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#D3F3F9] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]"><MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />View request</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
          </>
        )}
      </section>

      {detailId && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-[#152127]/45 p-3 backdrop-blur-sm sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget) closeRequestDetail(); }}>
          <section role="dialog" aria-modal="true" aria-labelledby="order-request-detail-title" className="flex max-h-[94dvh] w-full max-w-7xl flex-col overflow-hidden rounded-[24px] border border-[#DCE8ED] bg-white shadow-[0_24px_80px_rgba(21,33,39,0.22)]">
            <header className="flex items-start justify-between gap-4 border-b border-[#DCE8ED] bg-white px-5 py-4 sm:px-7">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#667982]">Order request</p>
                  {selectedRequest && <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[selectedRequest.status]}`}>{statusLabel(selectedRequest.status)}</span>}
                </div>
                <h2 id="order-request-detail-title" className="mt-1 truncate text-xl font-bold text-[#151515] sm:text-2xl">{selectedRequest ? serviceLabel(selectedRequest) : detailLoading ? 'Loading request…' : 'Request details'}</h2>
                {selectedRequest && <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#667982]"><span className="font-semibold text-[#087fa1]">{selectedRequest.referenceCode}</span><span className="inline-flex items-center gap-1"><UserRound className="h-3.5 w-3.5" aria-hidden="true" />{selectedRequest.customerNameSnapshot}</span></div>}
              </div>
              <button type="button" onClick={closeRequestDetail} aria-label="Close request details" className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#DCE8ED] text-[#536F79] transition-colors hover:bg-[#F5FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0799bf]"><X className="h-5 w-5" aria-hidden="true" /></button>
            </header>

            {detailError && <div role="alert" className="mx-5 mt-4 rounded-xl border border-[#F2C5B9] bg-[#FFF0EA] px-4 py-3 text-sm text-[#A63A27] sm:mx-7">{detailError}</div>}
            {detailSuccess && <div role="status" className="mx-5 mt-4 rounded-xl border border-[#C8DDCB] bg-[#F0F7EF] px-4 py-3 text-sm text-[#356348] sm:mx-7">{detailSuccess}</div>}
            {!selectedRequest && !detailError ? <p className="px-6 py-14 text-center text-sm text-[#667982]" role="status">Loading request details…</p> : selectedRequest ? (
              <div className="grid min-h-0 flex-1 overflow-y-auto bg-[#F8FBFC] lg:grid-cols-[minmax(0,1fr)_21rem]">
                <div className="min-w-0 space-y-4 p-4 sm:p-6">
                  <section className="rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                    <div className="mb-4"><h3 className="text-sm font-bold text-[#151515]">Order overview</h3><p className="mt-1 text-xs text-[#667982]">Customer and order summary</p></div>
                    <dl className="grid gap-3 sm:grid-cols-2">
                      <div className="min-w-0 rounded-xl bg-[#F5FAFC] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-[#667982]">Customer</dt><dd className="mt-1 break-words text-sm font-semibold text-[#151515]">{selectedRequest.customerNameSnapshot}</dd><dd className="mt-1 break-all text-xs text-[#667982]">{selectedRequest.customerEmail || selectedRequest.customerContactSnapshot}</dd></div>
                      <div className="min-w-0 rounded-xl bg-[#F5FAFC] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-[#667982]">Submitted</dt><dd className="mt-1 text-sm font-medium text-[#151515]">{formatDateTime(selectedRequest.submittedAt)}</dd></div>
                    </dl>
                    <dl className={`mt-3 grid grid-cols-2 gap-3 ${selectedRequest.completedAt ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                      <div className="rounded-xl bg-[#F5FAFC] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-[#667982]">Quantity</dt><dd className="mt-1 text-sm font-medium text-[#151515]">{selectedRequest.quantity ?? 1}</dd></div>
                      <div className="rounded-xl bg-[#E4F8FC] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-[#536F79]">Estimated total</dt><dd className="mt-1 text-sm font-bold text-[#087fa1]">{typeof selectedRequest.totalPrice === 'number' ? `₱${selectedRequest.totalPrice.toLocaleString()}` : 'Price to be confirmed'}</dd></div>
                      {selectedRequest.completedAt && <div className="rounded-xl bg-[#F0F7EF] p-3"><dt className="text-[11px] font-semibold uppercase tracking-wide text-[#536F79]">Completed</dt><dd className="mt-1 text-sm font-medium text-[#151515]">{formatDateTime(selectedRequest.completedAt)}</dd></div>}
                    </dl>
                  </section>

                  <section className="rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div><h3 className="text-sm font-bold text-[#151515]">Customer’s request</h3><p className="mt-1 text-xs text-[#667982]">Message submitted with this order</p></div>
                      {selectedRequest.status === 'Pending' && <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => { setDecisionError(null); setPendingDecision({ request: selectedRequest, action: 'approve' }); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#BDDCC6] bg-[#F0F7EF] px-3.5 py-2 text-xs font-semibold text-[#356348] transition-colors hover:bg-[#E5F1E3] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#356348]"><Check className="h-3.5 w-3.5" aria-hidden="true" />Approve</button>
                        <button type="button" onClick={() => { setDecisionError(null); setPendingDecision({ request: selectedRequest, action: 'decline' }); }} className="inline-flex min-h-10 items-center gap-1 rounded-full border border-[#F2C5B9] bg-[#FFF0EA] px-3.5 py-2 text-xs font-semibold text-[#A63A27] transition-colors hover:bg-[#FFE5DB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A63A27]"><X className="h-3.5 w-3.5" aria-hidden="true" />Decline</button>
                      </div>}
                    </div>
                    <p className="mt-4 whitespace-pre-wrap break-words rounded-xl bg-[#F5FAFC] p-4 text-sm leading-6 text-[#536F79]">{selectedRequest.message || 'No additional message provided.'}</p>
                    {submittedDetails.length > 0 && <div className="mt-5 border-t border-[#EDF4F6] pt-4">
                      <h4 className="text-sm font-bold text-[#151515]">Service details</h4><p className="mt-1 text-xs text-[#667982]">Answers from the customer’s service form</p>
                      <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                        {submittedDetails.map(({ serviceId, answer }) => <div key={`${serviceId}-${answer.key}`} className="min-w-0 rounded-xl border border-[#EDF4F6] bg-white p-3"><dt className="text-xs font-medium text-[#667982]">{answer.label}</dt><dd className="mt-1 break-words whitespace-pre-wrap text-sm text-[#151515]">{answer.value.startsWith('data:') ? <a href={answer.value} download={`${answer.label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-attachment`} className="font-semibold text-[#087fa1] underline">Download attachment</a> : answer.value === 'true' ? 'Yes' : answer.value === 'false' ? 'No' : answer.value}</dd></div>)}
                      </dl>
                    </div>}
                  </section>

                  <section aria-label="Request conversation" className="rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                    <div className="mb-4 flex items-start justify-between gap-3"><div><h3 className="text-sm font-bold text-[#151515]">Request updates</h3><p className="mt-1 text-xs text-[#667982]">Conversation about this order</p></div><MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" /></div>
                    {selectedRequest.responses.length === 0 ? <p className="rounded-xl bg-[#F5FAFC] px-4 py-5 text-center text-sm text-[#667982]">No updates yet. Replies will appear here.</p> : <div className="space-y-4">
                      {selectedRequest.responses.map((response) => {
                        const fromAdmin = response.senderRole === 'admin';
                        const isDownload = Boolean(response.imageDataUrl && (response.imageDataUrl.startsWith('data:application/') || response.imageDataUrl.startsWith('data:text/')));
                        return <div key={response.id} className={`flex flex-col gap-1 ${fromAdmin ? 'items-end' : 'items-start'}`}>
                          <span className="px-1 text-[11px] font-medium text-[#667982]">{formatDateTime(response.respondedAt)}</span>
                          {response.imageDataUrl && (isDownload ? <RequestFileAttachment src={response.imageDataUrl} /> : <ChatImageAttachment src={response.imageDataUrl} alt="Request attachment" />)}
                          {response.responseText && <div className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm ${fromAdmin ? 'rounded-tr-sm bg-[#E4F8FC] text-[#152127]' : 'rounded-tl-sm border border-[#DCE8ED] bg-white text-[#151515]'}`}><p className="whitespace-pre-wrap break-words">{response.responseText}</p></div>}
                        </div>;
                      })}
                    </div>}
                  </section>
                </div>

                <aside className="space-y-3 border-t border-[#DCE8ED] bg-[#F5FAFC] p-4 sm:p-6 lg:sticky lg:top-0 lg:self-start lg:border-l lg:border-t-0">
                  <section className="rounded-2xl border border-[#DCE8ED] bg-white p-4">
                    <div className="flex items-center justify-between gap-3"><div><h3 className="text-sm font-bold text-[#151515]">Manage order</h3><p className="mt-1 text-xs text-[#667982]">Update status and history.</p></div><span className={`inline-flex shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[selectedRequest.status]}`}>{statusLabel(selectedRequest.status)}</span></div>
                    <label className="mt-3 block text-xs font-semibold text-[#536F79]" htmlFor="order-request-status">Status</label>
                    <select id="order-request-status" value={statusDraft} onChange={(event) => { setStatusDraft(event.target.value as InquiryStatus); setDetailSuccess(null); }} className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] bg-white px-3 text-sm text-[#151515] focus:border-[#0799bf]">{(['Pending', 'Answered', 'Completed', 'Cancelled'] as InquiryStatus[]).map((status) => <option key={status} value={status}>{statusLabel(status)}</option>)}</select>
                    <button type="button" onClick={() => void handleRequestStatusSave()} disabled={statusSaving || statusDraft === selectedRequest.status} className="mt-2 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#151515] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#303030] disabled:cursor-not-allowed disabled:opacity-50"><Check className="h-4 w-4" aria-hidden="true" />{statusSaving ? 'Saving…' : 'Save status'}</button>
                    <div className="mt-4 border-t border-[#EDF4F6] pt-3">
                      <h4 className="text-xs font-bold uppercase tracking-wide text-[#536F79]">Customer history</h4>
                      <p className="mt-1 text-xs leading-5 text-[#667982]">{selectedRequest.status === 'Completed' ? 'This completed order is included in Customer Records.' : 'This order joins Customer Records when marked Completed.'}</p>
                      <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                        {!selectedRequest.acceptedAt && <button type="button" disabled={requestActionBusy} onClick={() => void handleAcceptRequest()} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#BDDCC6] bg-[#F0F7EF] px-3 py-2 text-sm font-semibold text-[#356348] hover:bg-[#E5F1E3] disabled:opacity-50"><Check className="h-4 w-4" aria-hidden="true" />{requestActionBusy ? 'Working…' : 'Accept request'}</button>}
                        {!selectedRequest.archivedToHistory && <button type="button" disabled={requestActionBusy} onClick={() => void handleArchiveRequest()} className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#DCE8ED] bg-white px-3 py-2 text-sm font-semibold text-[#536F79] hover:bg-[#F5FAFC] disabled:opacity-50"><Archive className="h-4 w-4" aria-hidden="true" />{requestActionBusy ? 'Working…' : 'Move to request history'}</button>}
                        {selectedRequest.archivedToHistory && <p className="rounded-xl bg-[#F5FAFC] px-3 py-2 text-xs text-[#667982] sm:col-span-2 lg:col-span-1">This request is in request history.</p>}
                      </div>
                    </div>
                  </section>

                  <form onSubmit={handleSendReply} className="space-y-2.5 rounded-2xl border border-[#DCE8ED] bg-white p-4">
                    <div><h3 className="text-sm font-bold text-[#151515]">Reply to customer</h3><p className="mt-1 text-xs leading-5 text-[#667982]">Your update will appear in this request’s conversation.</p></div>
                    {replyImageDataUrl && <div className="flex items-center gap-2 rounded-xl bg-[#F5FAFC] p-2">{isDownloadableAttachment(replyImageDataUrl) ? <a href={replyImageDataUrl} download={getAttachmentName(replyImageDataUrl)} className="inline-flex min-h-11 items-center rounded-lg border border-[#DCE8ED] bg-white px-3 text-xs font-semibold text-[#087fa1]">Attached document</a> : <img src={replyImageDataUrl} alt="Reply attachment preview" className="h-12 w-12 rounded-lg border border-[#DCE8ED] object-cover" />}<button type="button" onClick={() => setReplyImageDataUrl(undefined)} className="min-h-11 px-2 text-xs font-semibold text-[#A63A27]">Remove file</button></div>}
                    <label className="block text-xs font-semibold text-[#536F79]" htmlFor="order-request-reply">Message</label>
                    <textarea id="order-request-reply" value={replyText} onChange={(event) => setReplyText(event.target.value)} rows={3} maxLength={4000} placeholder="Write an update about this order…" aria-label="Reply to customer about this request" className="w-full resize-y rounded-xl border border-[#DCE8ED] bg-white p-3 text-sm text-[#151515] placeholder:text-[#858585] focus:border-[#0799bf]" />
                    <input ref={fileInputRef} type="file" accept="image/*,.pdf,.doc,.docx,.txt" onChange={handleArtworkChange} aria-label="Attach an image or document to your reply" className="sr-only" />
                    <div className="flex flex-wrap items-center justify-between gap-2"><button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE8ED] bg-white px-3 py-2 text-xs font-semibold text-[#536F79] hover:bg-[#F5FAFC]"><ImagePlus className="h-4 w-4" aria-hidden="true" />Attach file</button><button type="submit" disabled={sendingReply || (!replyText.trim() && !replyImageDataUrl)} className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0799bf] px-4 py-2 text-sm font-semibold text-white hover:bg-[#087fa1] disabled:cursor-not-allowed disabled:opacity-50"><Send className="h-4 w-4" aria-hidden="true" />{sendingReply ? 'Sending…' : 'Send update'}</button></div>
                    <p className="text-[11px] text-[#858585]">Images and documents up to 2 MB.</p>
                  </form>
                </aside>
              </div>
            ) : !detailLoading && !detailError ? <p className="px-6 py-14 text-center text-sm text-[#667982]">This request is unavailable.</p> : null}
          </section>
        </div>
      )}

      {pendingDecision && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#152127]/45 p-4 backdrop-blur-sm" onMouseDown={(event) => { if (event.target === event.currentTarget && !decisionBusy) setPendingDecision(null); }}>
          <section role="alertdialog" aria-modal="true" aria-labelledby="request-decision-title" aria-describedby="request-decision-description" className="w-full max-w-md rounded-2xl border border-[#DCE8ED] bg-white p-5 shadow-[0_24px_80px_rgba(21,33,39,0.22)] sm:p-6">
            <h2 id="request-decision-title" className="text-lg font-bold text-[#151515]">{pendingDecision.action === 'approve' ? 'Approve this request?' : 'Decline this request?'}</h2>
            <p id="request-decision-description" className="mt-2 text-sm leading-6 text-[#536F79]">
              {pendingDecision.action === 'approve'
                ? <>Approve <strong>{pendingDecision.request.referenceCode}</strong> for <strong>{serviceLabel(pendingDecision.request)}</strong>? It will move to <strong>To Create</strong>.</>
                : <>Decline <strong>{pendingDecision.request.referenceCode}</strong> for <strong>{serviceLabel(pendingDecision.request)}</strong>? It will remain in Order Requests with a <strong>Canceled</strong> status.</>}
            </p>
            {decisionError && <p role="alert" className="mt-4 rounded-xl border border-[#F2C5B9] bg-[#FFF0EA] px-3 py-2.5 text-sm text-[#A63A27]">{decisionError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={decisionBusy} onClick={() => setPendingDecision(null)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#DCE8ED] bg-white px-4 py-2 text-sm font-semibold text-[#536F79] transition-colors hover:bg-[#F5FAFC] disabled:cursor-not-allowed disabled:opacity-60">Cancel</button>
              <button type="button" disabled={decisionBusy} onClick={() => void confirmListDecision()} className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-wait disabled:opacity-60 ${pendingDecision.action === 'approve' ? 'bg-[#356348] hover:bg-[#294f39]' : 'bg-[#A63A27] hover:bg-[#8f3020]'}`}>
                {decisionBusy ? 'Saving…' : pendingDecision.action === 'approve' ? <><Check className="h-4 w-4" aria-hidden="true" />Approve request</> : <><X className="h-4 w-4" aria-hidden="true" />Decline request</>}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
