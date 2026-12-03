import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ClipboardCheck, Clock3, MessageSquare, Search, ShoppingBag } from 'lucide-react';
import { apiRequest, formatDateTime, SERVICE_NAMES } from '../lib/api';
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

function conversationPath(request: InquiryItem): string {
  const hasHistory = Boolean(
    request.archivedToHistory ||
    request.acceptedAt ||
    request.responses.some((response) => response.senderRole === 'admin'),
  );
  const params = new URLSearchParams({ id: request.id });
  if (hasHistory) params.set('folder', 'history');
  return `/messages?${params.toString()}`;
}

export function OrderRequestPage() {
  const [requests, setRequests] = useState<InquiryItem[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<RequestFilter>('All');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async (silent = false) => {
    setError(null);
    try {
      const params = new URLSearchParams({ folder: 'all', status: 'All' });
      const result = await apiRequest<{ inquiries: InquiryItem[] }>(`/api/admin/inquiries?${params.toString()}`);
      setRequests(result.inquiries.filter((request) => request.serviceId !== 'General Inquiry'));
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

  const filters: RequestFilter[] = ['All', 'Pending', 'Answered', 'Completed', 'Cancelled'];

  return (
    <div className="w-full space-y-6 pb-4">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#667982]">Customer inquiries</p>
          <h1 className="mt-1 text-[32px] font-bold tracking-tight text-[#151515]">Order Request</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#667982]">All customer requests in one place, including requests moved to message history.</p>
        </div>
        <div className="rounded-2xl border border-[#DCE8ED] bg-[#FFFFFF]/85 px-4 py-3 text-sm text-[#667982]">
          <span className="font-semibold text-[#151515]">{requests.length}</span> total requests
        </div>
      </section>

      <section aria-label="Request status totals" className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {([
          { label: 'All Requests', value: counts.All, icon: ShoppingBag, color: 'text-[#6B5A48]' },
          { label: 'Pending', value: counts.Pending, icon: Clock3, color: 'text-[#A27A18]' },
          { label: 'Answered', value: counts.Answered, icon: MessageSquare, color: 'text-[#477497]' },
          { label: 'Completed', value: counts.Completed, icon: ClipboardCheck, color: 'text-[#467052]' },
          { label: 'Cancelled', value: counts.Cancelled, icon: Archive, color: 'text-[#A63A27]' },
        ]).map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.label} className="rounded-[20px] border border-[#DCE8ED] bg-[#FFFFFF]/85 p-4 shadow-[0_4px_14px_rgba(75,56,35,0.035)]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#667982]">{card.label}</span>
                <Icon className={`h-4 w-4 ${card.color}`} aria-hidden="true" />
              </div>
              <p className="mt-2 text-2xl font-bold tracking-tight text-[#151515] tabular-nums">{card.value}</p>
            </div>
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
              {status === 'All' ? 'All' : status}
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
            <table className="w-full min-w-[930px] text-left text-sm">
              <thead className="border-b border-[#DCE8ED] bg-[#F5FAFC] text-[11px] font-semibold uppercase tracking-wide text-[#667982]">
                <tr>
                  <th className="px-5 py-3.5">Request</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Qty</th>
                  <th className="px-4 py-3.5">Total</th>
                  <th className="px-4 py-3.5">Reservation</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Submitted</th>
                  <th className="px-5 py-3.5 text-right">Conversation</th>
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
                    <td className="px-4 py-4 text-[#536F79] tabular-nums">{typeof request.reservationFee === 'number' ? `₱${request.reservationFee.toLocaleString()}` : '—'}</td>
                    <td className="px-4 py-4">
                      <span className={`inline-flex rounded-full border px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[request.status]}`}>{request.status}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-4 text-xs text-[#667982]">{formatDateTime(request.submittedAt)}</td>
                    <td className="px-5 py-4 text-right">
                      <Link to={conversationPath(request)} className="inline-flex items-center gap-1.5 rounded-full border border-[#BFEAF4] bg-[#E4F8FC] px-3.5 py-2 text-xs font-semibold text-[#087fa1] transition-colors hover:bg-[#D3F3F9]">
                        <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" /> Open
                      </Link>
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
    </div>
  );
}
