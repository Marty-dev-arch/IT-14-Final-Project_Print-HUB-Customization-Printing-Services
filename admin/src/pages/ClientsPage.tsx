import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Banknote, CalendarDays, Eye, LockKeyhole, Mail, MapPin, PackageCheck, Pencil, Phone, Search, ShoppingBag, X } from 'lucide-react';
import { AdminModal } from '../components/AdminModal';
import { apiRequest, getCachedApiResponse, SERVICE_NAMES } from '../lib/api';
import { startVisiblePolling } from '../lib/visiblePolling';
import type { ClientDetailProfile, ClientItem, InquiryItem } from '../types';

function formatRecordDate(value?: string | null): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

function formatRecordAmount(value?: number | null): string {
  return `₱${(value ?? 0).toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

function getInitials(fullName: string): string {
  return fullName.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'CU';
}

function CustomerRecordAvatar({ fullName, avatarUrl }: { fullName: string; avatarUrl?: string }) {
  const [imageFailed, setImageFailed] = useState(false);
  if (!avatarUrl || imageFailed) {
    return <div aria-hidden="true" className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#E4F8FC] text-lg font-bold text-[#087fa1]">{getInitials(fullName)}</div>;
  }
  return <img src={avatarUrl} alt="" onError={() => setImageFailed(true)} className="h-14 w-14 shrink-0 rounded-full border border-[#DCE8ED] object-cover" />;
}

type CustomerDetailTab = 'overview' | 'history';

export function ClientsPage() {
  const [clients, setClients] = useState<ClientItem[]>(() => getCachedApiResponse<{ clients: ClientItem[]; total: number }>('/api/admin/clients?scope=customer-records&search=&sort=newest&page=1&pageSize=15')?.clients ?? []);
  const [total, setTotal] = useState(() => getCachedApiResponse<{ clients: ClientItem[]; total: number }>('/api/admin/clients?scope=customer-records&search=&sort=newest&page=1&pageSize=15')?.total ?? 0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !getCachedApiResponse('/api/admin/clients?scope=customer-records&search=&sort=newest&page=1&pageSize=15'));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<{
    client: ClientItem;
    inquiries: InquiryItem[];
    profile?: ClientDetailProfile;
  } | null>(null);
  const [detailTab, setDetailTab] = useState<CustomerDetailTab>('overview');
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);


  const completedHistory = selectedDetail?.inquiries.filter((inquiry) =>
    (inquiry.status === 'Completed' || Boolean(inquiry.completedAt)) && inquiry.serviceId !== 'General Inquiry',
  ) ?? [];
  const hasLegacyCompletedOrder = completedHistory.length === 0 && selectedDetail?.client.orderStatus === 'Done';
  const historyCount = completedHistory.length || (hasLegacyCompletedOrder ? 1 : 0);
  const totalItemsOrdered = completedHistory.length
    ? completedHistory.reduce((sum, inquiry) => sum + (inquiry.quantity ?? 1), 0)
    : hasLegacyCompletedOrder ? selectedDetail?.client.quantity ?? 1 : 0;
  const totalSpent = completedHistory.length
    ? completedHistory.reduce((sum, inquiry) => sum + (inquiry.totalPrice ?? 0), 0)
    : hasLegacyCompletedOrder ? selectedDetail?.client.totalPrice ?? 0 : 0;
  const mostRecentOrder = completedHistory[0] ?? null;
  const detailProfile = selectedDetail?.profile;
  const detailStatus = detailLoading && !detailProfile
    ? 'Loading'
    : detailProfile?.accountStatus ?? (detailError ? 'Unavailable' : 'Guest');

  function renderCompletedOrder(inquiry: InquiryItem) {
    const serviceName = SERVICE_NAMES[inquiry.serviceId] || inquiry.serviceId;
    return (
      <li key={inquiry.id} className="rounded-xl border border-[#DCE8ED] bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#667982]">{inquiry.referenceCode}</p>
            <h4 className="mt-1 break-words font-semibold text-[#151515]">{inquiry.orderItem || serviceName}</h4>
            <p className="mt-1 text-sm text-[#667982]">{serviceName}</p>
          </div>
          <span className="inline-flex shrink-0 rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#15803D]">Completed</span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F0F5F7] pt-3 text-sm sm:grid-cols-4">
          <div><dt className="text-xs text-[#667982]">Order date</dt><dd className="mt-1 font-medium text-[#151515]">{formatRecordDate(inquiry.submittedAt)}</dd></div>
          <div><dt className="text-xs text-[#667982]">Service</dt><dd className="mt-1 font-medium text-[#151515]">{serviceName}</dd></div>
          <div><dt className="text-xs text-[#667982]">Quantity</dt><dd className="mt-1 font-medium text-[#151515]">{inquiry.quantity ?? 1}</dd></div>
          <div><dt className="text-xs text-[#667982]">Amount</dt><dd className="mt-1 font-semibold text-[#087fa1]">{formatRecordAmount(inquiry.totalPrice)}</dd></div>
        </dl>
      </li>
    );
  }

  const loadClients = useCallback(async (silent = false) => {
    const qs = new URLSearchParams({
      scope: 'customer-records',
      search: search.trim(),
      sort: 'newest',
      page: String(page),
      pageSize: '15',
    });
    const path = `/api/admin/clients?${qs.toString()}`;
    const cached = getCachedApiResponse<{ clients: ClientItem[]; total: number }>(path);
    if (!silent && cached) {
      setClients(cached.clients);
      setTotal(cached.total);
      setLoading(false);
    } else if (!silent) {
      setLoading(true);
    }
    try {
      const data = await apiRequest<{ clients: ClientItem[]; total: number }>(
        path,
      );
      setClients(data.clients);
      setTotal(data.total);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load completed customer records.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    void loadClients();
    return startVisiblePolling(() => loadClients(true), 15_000);
  }, [loadClients]);

  async function inspectClient(id: string) {
    setError(null);
    setDetailError(null);
    setDetailTab('overview');
    setDetailLoading(true);
    const rowClient = clients.find((client) => client.id === id);
    if (rowClient) setSelectedDetail({ client: rowClient, inquiries: [] });
    try {
      const data = await apiRequest<{ client: ClientItem; inquiries: InquiryItem[]; profile?: ClientDetailProfile }>(
        `/api/admin/clients/${encodeURIComponent(id)}`,
      );
      setSelectedDetail(data);
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load this customer’s details.');
    } finally {
      setDetailLoading(false);
    }
  }

  function openForm(client: ClientItem) {
    setEditing(client);
    setFullName(client.fullName);
    setContactInfo(client.contactInfo);
    setNotes(client.notes);
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSaveClient(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Enter a valid customer name.');
      return;
    }

    if (!editing) {
      setFormError('Customer profiles are created from completed orders.');
      return;
    }

    try {
      await apiRequest(`/api/admin/clients/${encodeURIComponent(editing.id)}`, {
        method: 'PATCH',
        body: {
        fullName: fullName.trim(),
          contactInfo: contactInfo.trim(),
          notes: notes.trim(),
        },
      });
      setFormOpen(false);
      setNotice('Customer profile updated. Completed orders remain in the history.');
      await loadClients();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to update this customer profile.');
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#151515]">Customer Records</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#667982]">This section contains customers with at least one completed order. Open a record to review its completed-order history.</p>
        </div>
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          <span>{error}</span>
          <button type="button" onClick={() => void loadClients()} className="min-h-11 rounded-lg border border-[#FCA5A5] bg-white px-3 font-semibold text-[#991B1B]">Retry</button>
        </div>
      )}
      {notice && <div role="status" className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]">{notice}</div>}

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" />
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="Search customer or order..."
          aria-label="Search customer records"
          className="h-10 w-full rounded-xl border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515]"
        />
      </div>

      {/* Completed customer history table */}
      <div className="w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-[#DCE8ED] bg-white" role="region" aria-label="Completed customer records table; scroll horizontally on small screens" tabIndex={0}>
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#F5FAFC] text-xs font-semibold text-[#667982]">
            <tr>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Contact</th>
              <th className="px-4 py-3.5">Completed orders</th>
              <th className="px-4 py-3.5">Latest completion</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5FAFC]">
            {loading ? (
              <tr><td colSpan={5} className="px-5 py-16 text-center text-base text-[#667982]">Loading completed customer records…</td></tr>
            ) : error && clients.length === 0 ? (
              <tr><td colSpan={5} className="px-5 py-16 text-center text-base text-[#667982]">Customer records could not be loaded.</td></tr>
            ) : clients.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-16 text-center text-base text-[#667982]">
                  No customers have completed an order yet.
                </td>
              </tr>
            ) : (
              clients.map((client) => {
                return (
                  <tr
                    key={client.id}
                    onClick={() => void inspectClient(client.id)}
                    onKeyDown={(event) => {
                      if (event.target !== event.currentTarget || (event.key !== 'Enter' && event.key !== ' ')) return;
                      event.preventDefault();
                      void inspectClient(client.id);
                    }}
                    tabIndex={0}
                    aria-label={`Open customer details for ${client.fullName}`}
                    className="cursor-pointer hover:bg-[#F5FAFC] focus-visible:outline focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#0799bf]"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#151515]">{client.fullName}</p>
                    </td>
                    <td className="px-4 py-3.5 text-sm text-[#536F79]">{client.contactInfo || '—'}</td>
                    <td className="px-4 py-3.5"><span className="inline-flex rounded-full bg-[#EAF5EC] px-2.5 py-1 text-xs font-semibold text-[#356348]">{client.completedOrderCount ?? 1} {(client.completedOrderCount ?? 1) === 1 ? 'order' : 'orders'}</span></td>
                    <td className="px-4 py-3.5 text-xs text-[#667982] tabular-nums">{client.latestCompletedAt ? formatRecordDate(client.latestCompletedAt) : client.statusUpdatedAt ? formatRecordDate(client.statusUpdatedAt) : 'Date unavailable'}</td>
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center justify-end gap-1">
                        <button type="button" onClick={() => void inspectClient(client.id)} aria-label={`View ${client.fullName} completed order history`} className="rounded-lg p-2 text-[#087fa1] hover:bg-[#E4F8FC] cursor-pointer"><Eye className="h-4 w-4" /></button>
                        <button
                          type="button"
                          onClick={() => openForm(client)}
                          aria-label={`Edit profile for ${client.fullName}`}
                          className="rounded-lg p-2 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] active:bg-[#E4F8FC] active:text-[#0799bf] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <span
                          title="Customer records with completed orders are retained so their history stays linked."
                          aria-label={`Completed order history retained for ${client.fullName}`}
                          className="inline-flex items-center gap-1 rounded-lg px-2 py-2 text-[11px] font-medium text-[#667982]"
                        >
                          <LockKeyhole className="h-4 w-4" aria-hidden="true" />
                          <span>History retained</span>
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {total > 15 && (
          <div className="flex items-center justify-between border-t border-[#F5FAFC] px-5 py-3 text-xs text-[#667982]">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="btn-admin-green py-1 px-2.5 text-xs"
              >
                Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="btn-admin-green py-1 px-2.5 text-xs"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Customer Record Detail Panel */}
      {selectedDetail && (
        <AdminModal ariaLabelledBy="client-history-title" onBackdropClick={() => setSelectedDetail(null)} className="p-2 sm:p-4">
          <div className="flex max-h-[calc(100dvh-1rem)] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#DCE8ED] bg-[#F5FAFC] shadow-xl sm:max-h-[calc(100dvh-2rem)]">
            <header className="flex items-center gap-3 border-b border-[#DCE8ED] bg-white px-4 py-4 sm:px-6">
              <CustomerRecordAvatar fullName={selectedDetail.client.fullName} avatarUrl={detailProfile?.avatarUrl} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 id="client-history-title" className="truncate text-lg font-bold text-[#151515] sm:text-xl">{selectedDetail.client.fullName}</h2>
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${detailStatus === 'Verified' ? 'bg-[#EAF5EC] text-[#356348]' : detailStatus === 'Unverified' ? 'bg-[#FFF7E8] text-[#9A6700]' : 'bg-[#EAF2F5] text-[#526B78]'}`}>{detailStatus}</span>
                </div>
                <p className="mt-0.5 text-xs text-[#667982] sm:text-sm">Customer since {formatRecordDate(detailProfile?.accountCreatedAt ?? selectedDetail.client.createdAt)}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close customer details"
                className="rounded-lg p-2 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0799bf]"
              >
                <X className="h-5 w-5" />
              </button>
            </header>

            <div role="tablist" aria-label="Customer details" className="grid grid-cols-2 gap-1 border-b border-[#DCE8ED] bg-white px-4 py-3 sm:px-6">
              <button
                type="button"
                role="tab"
                id="customer-overview-tab"
                aria-selected={detailTab === 'overview'}
                aria-controls="customer-overview-panel"
                onClick={() => setDetailTab('overview')}
                className={`min-h-10 rounded-xl px-3 text-sm font-semibold transition-colors ${detailTab === 'overview' ? 'bg-[#E4F8FC] text-[#087fa1]' : 'text-[#667982] hover:bg-[#F5FAFC]'}`}
              >Overview</button>
              <button
                type="button"
                role="tab"
                id="customer-history-tab"
                aria-selected={detailTab === 'history'}
                aria-controls="customer-history-panel"
                onClick={() => setDetailTab('history')}
                className={`min-h-10 rounded-xl px-3 text-sm font-semibold transition-colors ${detailTab === 'history' ? 'bg-[#E4F8FC] text-[#087fa1]' : 'text-[#667982] hover:bg-[#F5FAFC]'}`}
              >Order History ({historyCount})</button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
              {detailLoading ? (
                <p role="status" className="rounded-xl border border-[#DCE8ED] bg-white px-4 py-8 text-center text-sm text-[#667982]">Loading customer details…</p>
              ) : detailError ? (
                <div role="alert" className="rounded-xl border border-[#FECACA] bg-white p-4">
                  <p className="text-sm text-[#B91C1C]">{detailError}</p>
                  <button type="button" onClick={() => void inspectClient(selectedDetail.client.id)} className="mt-3 min-h-10 rounded-lg border border-[#DCE8ED] px-3 text-sm font-semibold text-[#087fa1] hover:bg-[#F5FAFC]">Retry</button>
                </div>
              ) : detailTab === 'overview' ? (
                <section id="customer-overview-panel" role="tabpanel" aria-labelledby="customer-overview-tab" className="space-y-4">
                  <section aria-labelledby="customer-contact-title" className="rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                    <h3 id="customer-contact-title" className="font-semibold text-[#151515]">Contact details</h3>
                    <dl className="mt-3 grid gap-x-5 gap-y-4 sm:grid-cols-2">
                      <div className="flex min-w-0 gap-2.5">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" />
                        <div className="min-w-0"><dt className="text-xs text-[#667982]">Email</dt><dd className="mt-0.5 break-all text-sm font-medium text-[#25353C]">{detailProfile?.email || 'Not provided'}</dd></div>
                      </div>
                      <div className="flex min-w-0 gap-2.5">
                        <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" />
                        <div className="min-w-0"><dt className="text-xs text-[#667982]">Phone</dt><dd className="mt-0.5 break-words text-sm font-medium text-[#25353C]">{detailProfile?.phoneNumber || 'Not provided'}</dd></div>
                      </div>
                      <div className="flex min-w-0 gap-2.5 sm:col-span-2">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" />
                        <div className="min-w-0"><dt className="text-xs text-[#667982]">Address</dt><dd className="mt-0.5 space-y-1 text-sm font-medium text-[#25353C]">{detailProfile?.addresses.length ? detailProfile.addresses.map((address, index) => <p key={`${address.label}-${index}`} className="break-words">{address.label ? <span className="mr-1 text-[#667982]">{address.label}:</span> : null}{address.address}</p>) : <span className="text-[#667982]">No saved address</span>}</dd></div>
                      </div>
                      <div className="flex min-w-0 gap-2.5">
                        <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-[#087fa1]" aria-hidden="true" />
                        <div><dt className="text-xs text-[#667982]">Date added</dt><dd className="mt-0.5 text-sm font-medium text-[#25353C]">{formatRecordDate(selectedDetail.client.createdAt)}</dd></div>
                      </div>
                    </dl>
                  </section>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-2xl border border-[#DCE8ED] bg-white p-4"><PackageCheck className="h-5 w-5 text-[#087fa1]" aria-hidden="true" /><p className="mt-3 text-xl font-bold text-[#151515]">{historyCount}</p><p className="text-xs text-[#667982]">Completed orders</p></div>
                    <div className="rounded-2xl border border-[#DCE8ED] bg-white p-4"><ShoppingBag className="h-5 w-5 text-[#087fa1]" aria-hidden="true" /><p className="mt-3 text-xl font-bold text-[#151515]">{totalItemsOrdered.toLocaleString('en-PH')}</p><p className="text-xs text-[#667982]">Total items ordered</p></div>
                    <div className="rounded-2xl border border-[#DCE8ED] bg-white p-4"><Banknote className="h-5 w-5 text-[#087fa1]" aria-hidden="true" /><p className="mt-3 text-xl font-bold text-[#151515]">{formatRecordAmount(totalSpent)}</p><p className="text-xs text-[#667982]">Total spent</p></div>
                  </div>

                  <section aria-labelledby="customer-latest-order-title" className="rounded-2xl border border-[#DCE8ED] bg-white p-4 sm:p-5">
                    <h3 id="customer-latest-order-title" className="font-semibold text-[#151515]">Most recent order</h3>
                    {mostRecentOrder ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F5FAFC] p-3">
                        <div className="min-w-0"><p className="break-words font-semibold text-[#151515]">{mostRecentOrder.orderItem || SERVICE_NAMES[mostRecentOrder.serviceId] || mostRecentOrder.serviceId}</p><p className="mt-1 text-sm text-[#667982]">{formatRecordDate(mostRecentOrder.submittedAt)} · Qty {mostRecentOrder.quantity ?? 1}</p></div>
                        <span className="font-bold text-[#087fa1]">{formatRecordAmount(mostRecentOrder.totalPrice)}</span>
                      </div>
                    ) : hasLegacyCompletedOrder ? (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F5FAFC] p-3">
                        <div className="min-w-0"><p className="break-words font-semibold text-[#151515]">{selectedDetail.client.orderItem || 'Completed order'}</p><p className="mt-1 text-sm text-[#667982]">{formatRecordDate(selectedDetail.client.orderDate ?? selectedDetail.client.statusUpdatedAt)} · Qty {selectedDetail.client.quantity ?? 1}</p></div>
                        <span className="font-bold text-[#087fa1]">{formatRecordAmount(selectedDetail.client.totalPrice)}</span>
                      </div>
                    ) : <p className="mt-3 rounded-xl border border-dashed border-[#DCE8ED] p-3 text-sm text-[#667982]">No completed orders yet.</p>}
                  </section>
                </section>
              ) : (
                <section id="customer-history-panel" role="tabpanel" aria-labelledby="customer-history-tab">
                  {historyCount === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#DCE8ED] bg-white p-5 text-center text-sm text-[#667982]">No completed orders yet.</p>
                  ) : (
                    <ul className="space-y-3">
                      {completedHistory.map(renderCompletedOrder)}
                      {hasLegacyCompletedOrder && (
                        <li className="rounded-xl border border-[#DCE8ED] bg-white p-4">
                          <div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-0"><p className="text-xs font-semibold uppercase tracking-wide text-[#667982]">{selectedDetail.client.referenceCode ?? `CL-${selectedDetail.client.id.slice(0, 6).toUpperCase()}`}</p><h4 className="mt-1 break-words font-semibold text-[#151515]">{selectedDetail.client.orderItem || 'Completed order'}</h4></div><span className="rounded-full border border-[#BBF7D0] bg-[#F0FDF4] px-2.5 py-1 text-xs font-semibold text-[#15803D]">Completed</span></div>
                          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[#F0F5F7] pt-3 text-sm sm:grid-cols-4"><div><dt className="text-xs text-[#667982]">Order date</dt><dd className="mt-1 font-medium text-[#151515]">{formatRecordDate(selectedDetail.client.orderDate ?? selectedDetail.client.statusUpdatedAt)}</dd></div><div><dt className="text-xs text-[#667982]">Service</dt><dd className="mt-1 font-medium text-[#151515]">{selectedDetail.client.orderItem || 'Completed order'}</dd></div><div><dt className="text-xs text-[#667982]">Quantity</dt><dd className="mt-1 font-medium text-[#151515]">{selectedDetail.client.quantity ?? 1}</dd></div><div><dt className="text-xs text-[#667982]">Amount</dt><dd className="mt-1 font-semibold text-[#087fa1]">{formatRecordAmount(selectedDetail.client.totalPrice)}</dd></div></dl>
                        </li>
                      )}
                    </ul>
                  )}
                </section>
              )}
            </div>
          </div>
        </AdminModal>
      )}

      {/* Right Slide-Over Add/Edit Customer Drawer */}
      {formOpen && (
        <AdminModal ariaLabelledBy="client-editor-title" onBackdropClick={() => setFormOpen(false)} className="items-stretch justify-end p-0">
          <form
            onSubmit={handleSaveClient}
            className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[#DCE8ED] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F5FAFC] px-6 py-5">
              <h2 id="client-editor-title" className="text-xl font-bold tracking-tight text-[#151515]">
                Edit customer profile
              </h2>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                aria-label="Close customer drawer"
                className="rounded-xl p-1.5 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {formError && (
                <div className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs font-medium text-[#DC2626]">
                  {formError}
                </div>
              )}

              <div>
                <label htmlFor="client-name" className="block text-xs font-semibold text-[#151515]">
                  Name
                </label>
                <input
                  id="client-name"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter customer full name"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm"
                />
              </div>

              <div>
                <label htmlFor="client-contact-info" className="block text-xs font-semibold text-[#151515]">Contact details</label>
                <input id="client-contact-info" value={contactInfo} onChange={(e) => setContactInfo(e.target.value)} placeholder="Email or phone number" className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm" />
              </div>
              <div>
                <label htmlFor="client-notes" className="block text-xs font-semibold text-[#151515]">Customer notes</label>
                <textarea id="client-notes" value={notes} onChange={(e) => setNotes(e.target.value)} rows={4} placeholder="Optional notes about this customer" className="mt-1.5 w-full rounded-xl border border-[#DCE8ED] px-3.5 py-3 text-sm" />
              </div>
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[#F5FAFC] px-6 py-4">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-[#DCE8ED] px-4 py-2 text-sm text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] cursor-pointer"
              >
                Cancel
              </button>
              <button type="submit" className="btn-admin-submit">
                Save profile
              </button>
            </div>
          </form>
        </AdminModal>
      )}

    </div>
  );
}
