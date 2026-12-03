import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { ApiError, apiRequest, SERVICE_NAMES } from '../lib/api';
import type { ClientItem, ClientOrderStatus, InquiryItem } from '../types';

const ORDER_STATUS_STYLE: Record<ClientOrderStatus, string> = {
  Pending: 'bg-[#FFF7ED] text-[#C2410C] border-transparent focus:border-[#FDBA74]',
  Done: 'bg-[#F0FDF4] text-[#15803D] border-transparent focus:border-[#86EFAC]',
  Cancelled: 'bg-[#FEF2F2] text-[#DC2626] border-transparent focus:border-[#FCA5A5]',
};

function formatRecordDate(value?: string | null): string {
  if (!value) return 'Date unavailable';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' });
}

export function ClientsPage() {
  const [clients, setClients] = useState<ClientItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null);

  const [selectedDetail, setSelectedDetail] = useState<{
    client: ClientItem;
    inquiries: InquiryItem[];
  } | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ClientItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [orderItem, setOrderItem] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [totalPrice, setTotalPrice] = useState('0');
  const [hasReservation, setHasReservation] = useState(false);
  const [reservationFee, setReservationFee] = useState('100');
  const [orderDate, setOrderDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [orderStatus, setOrderStatus] = useState<ClientOrderStatus>('Pending');
  const [formError, setFormError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ClientItem | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [reauthPin, setReauthPin] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const completedHistory = selectedDetail?.inquiries.filter((inquiry) => inquiry.status === 'Completed') ?? [];
  const otherRequests = selectedDetail?.inquiries.filter((inquiry) => inquiry.status !== 'Completed') ?? [];

  function renderInquiryCard(inq: InquiryItem, completed: boolean) {
    const serviceName = SERVICE_NAMES[inq.serviceId] || inq.serviceId;
    const answers = Object.values(inq.orderFieldAnswers ?? {}).flat().filter((answer) => answer.value?.trim());
    const attachments = inq.responses.filter((response) => response.imageDataUrl);
    const notes = inq.responses.filter((response) => response.responseText.trim());

    return (
      <li key={inq.id} className="rounded-xl border border-[#DCE8ED] bg-white p-3 text-sm">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#667982]">
              {inq.referenceCode} · {serviceName}
            </p>
            {inq.orderItem && <p className="mt-1 font-semibold text-[#151515]">{inq.orderItem}</p>}
          </div>
          <span className={`rounded-full border px-2 py-1 text-xs font-semibold ${completed ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]' : 'border-[#DCE8ED] bg-[#F5FAFC] text-[#526B78]'}`}>
            {completed ? 'Completed' : inq.status}
          </span>
        </div>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
          <div>
            <dt className="text-[#667982]">Submitted</dt>
            <dd className="mt-0.5 font-medium text-[#151515]">{formatRecordDate(inq.submittedAt)}</dd>
          </div>
          {completed && (
            <div>
              <dt className="text-[#667982]">Completed</dt>
              <dd className="mt-0.5 font-medium text-[#151515]">{formatRecordDate(inq.completedAt ?? inq.updatedAt)}</dd>
            </div>
          )}
          {typeof inq.quantity === 'number' && (
            <div>
              <dt className="text-[#667982]">Quantity</dt>
              <dd className="mt-0.5 font-medium text-[#151515]">{inq.quantity}</dd>
            </div>
          )}
          {typeof inq.totalPrice === 'number' && (
            <div>
              <dt className="text-[#667982]">Final price</dt>
              <dd className="mt-0.5 font-semibold text-[#087fa1]">₱{inq.totalPrice.toLocaleString('en-PH', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}</dd>
            </div>
          )}
        </dl>

        {answers.length > 0 && (
          <dl className="mt-3 grid gap-2 border-t border-[#F0F5F7] pt-3 sm:grid-cols-2">
            {answers.map((answer, index) => (
              <div key={`${answer.key}-${index}`} className="min-w-0">
                <dt className="text-xs text-[#667982]">{answer.label}</dt>
                <dd className="mt-0.5 break-words text-xs font-medium text-[#151515]">{answer.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {(inq.message.trim() || notes.length > 0) && (
          <div className="mt-3 space-y-2 border-t border-[#F0F5F7] pt-3">
            {inq.message.trim() && (
              <p className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#33434B]">{inq.message}</p>
            )}
            {notes.map((note) => (
              <p key={note.id} className="whitespace-pre-wrap break-words text-xs leading-relaxed text-[#667982]">
                <span className="font-semibold text-[#526B78]">{note.senderRole === 'admin' ? 'Shop update' : 'Customer update'}:</span> {note.responseText}
              </p>
            ))}
          </div>
        )}

        {attachments.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F0F5F7] pt-3">
            {attachments.map((attachment, index) => (
              <a
                key={attachment.id}
                href={attachment.imageDataUrl}
                download={`${inq.referenceCode}-attachment-${index + 1}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-9 items-center rounded-lg border border-[#DCE8ED] px-3 text-xs font-semibold text-[#087fa1] hover:bg-[#F5FAFC]"
              >
                View attachment {index + 1}
              </a>
            ))}
          </div>
        )}
      </li>
    );
  }

  const loadClients = useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({
      scope: 'pending',
      search: search.trim(),
      sort: 'newest',
      page: String(page),
      pageSize: '15',
    });
    try {
      const data = await apiRequest<{ clients: ClientItem[]; total: number }>(
        `/api/admin/clients?${qs.toString()}`,
      );
      setClients(data.clients);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load customer records.');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  async function inspectClient(id: string) {
    setError(null);
    try {
      const data = await apiRequest<{ client: ClientItem; inquiries: InquiryItem[] }>(
        `/api/admin/clients/${encodeURIComponent(id)}`,
      );
      setSelectedDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load this customer’s history.');
    }
  }

  function openForm(client?: ClientItem) {
    setEditing(client ?? null);
    setFullName(client?.fullName ?? '');
    setOrderItem(client?.orderItem ?? '');
    setQuantity(String(client?.quantity ?? 1));
    setTotalPrice(String(client?.totalPrice ?? 0));
    const existingRes = typeof client?.reservationFee === 'number' && client.reservationFee > 0;
    setHasReservation(existingRes);
    setReservationFee(String(existingRes ? client!.reservationFee : 100));
    setOrderDate(
      client?.orderDate ?? (client?.createdAt.slice(0, 10) || new Date().toISOString().slice(0, 10)),
    );
    setOrderStatus(client?.orderStatus ?? 'Pending');
    setFormError(null);
    setFormOpen(true);
  }

  async function handleQuickStatusChange(client: ClientItem, nextStatus: ClientOrderStatus) {
    if (updatingStatusId) return;
    setUpdatingStatusId(client.id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/clients/${encodeURIComponent(client.id)}`, {
        method: 'PATCH',
        body: {
          fullName: client.fullName,
          orderStatus: nextStatus,
        },
      });
      await loadClients();
      setNotice(`${client.fullName}’s order is now ${nextStatus === 'Done' ? 'complete' : nextStatus.toLowerCase()}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update the order status.');
    } finally {
      setUpdatingStatusId(null);
    }
  }

  async function handleSaveClient(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (fullName.trim().length < 2) {
      setFormError('Enter a valid customer name.');
      return;
    }

    const qtyNum = Math.max(1, Math.round(Number(quantity) || 1));
    const priceNum = Math.max(0, Number(totalPrice) || 0);
    const resFeeVal = hasReservation ? Math.max(0, Number(reservationFee) || 0) : null;

    try {
      const payload = {
        fullName: fullName.trim(),
        contactInfo: editing?.contactInfo ?? '',
        notes: editing?.notes ?? '',
        orderItem: orderItem.trim(),
        quantity: qtyNum,
        totalPrice: priceNum,
        reservationFee: resFeeVal,
        orderDate,
        orderStatus,
      };
      if (editing) {
        await apiRequest(`/api/admin/clients/${encodeURIComponent(editing.id)}`, {
          method: 'PATCH',
          body: payload,
        });
      } else {
        await apiRequest('/api/admin/clients', {
          method: 'POST',
          body: payload,
        });
      }
      setFormOpen(false);
      setNotice(editing ? 'Customer record updated.' : 'Customer record added.');
      await loadClients();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save customer record.');
    }
  }

  async function handleConfirmDeleteClient(e: FormEvent) {
    e.preventDefault();
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const endpoint = `/api/admin/clients/${encodeURIComponent(deleteTarget.id)}`;
    try {
      try {
        await apiRequest(endpoint, { method: 'DELETE' });
      } catch (err) {
        if (err instanceof ApiError && err.data.requireReauth) {
          if (reauthPin.length !== 6) {
            setNeedsPin(true);
            setDeleteError('Enter your 6-digit security PIN to confirm.');
            setDeleting(false);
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
      setDeleteTarget(null);
      setNeedsPin(false);
      setReauthPin('');
      setNotice('Customer record deleted. Its message history was preserved.');
      await loadClients();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete customer record.');
    } finally {
      setDeleting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 15));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#151515]">Customer Records</h1>
          <p className="mt-1 text-sm text-[#667982]">Here are your customer records</p>
        </div>
        <button type="button" onClick={() => openForm()} className="btn-admin-green">
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Customer
        </button>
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
          placeholder="Search customer or inquiry item..."
          aria-label="Search customer records"
          className="h-10 w-full rounded-xl border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515]"
        />
      </div>

      {/* Spanned Pending Customer Records Table */}
      <div className="w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-[#DCE8ED] bg-white" role="region" aria-label="Customer records table; scroll horizontally on small screens" tabIndex={0}>
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-[#F5FAFC] text-xs font-semibold text-[#667982]">
            <tr>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Inquiry Item</th>
              <th className="px-4 py-3.5">Quantity</th>
              <th className="px-4 py-3.5">Total Price</th>
              <th className="px-4 py-3.5">Reservation Fee</th>
              <th className="px-4 py-3.5">Inquiry Date</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5FAFC]">
            {loading ? (
              <tr><td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">Loading customer records…</td></tr>
            ) : error && clients.length === 0 ? (
              <tr><td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">Customer records could not be loaded.</td></tr>
            ) : clients.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">
                  No pending customer records right now.
                </td>
              </tr>
            ) : (
              clients.map((client) => {
                const st: ClientOrderStatus = client.orderStatus ?? 'Pending';
                return (
                  <tr
                    key={client.id}
                    onClick={() => void inspectClient(client.id)}
                    className="hover:bg-[#F5FAFC] cursor-pointer"
                  >
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#151515]">{client.fullName}</p>
                      {client.contactInfo && (
                        <p className="text-xs text-[#667982] tabular-nums">
                          {client.contactInfo.replace(/\s*·\s*/g, '  ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-[#151515]">
                      {client.orderItem || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-[#151515] tabular-nums">
                      {client.quantity ?? 1}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[#151515] tabular-nums">
                      {typeof client.totalPrice === 'number' && client.totalPrice > 0
                        ? `₱${client.totalPrice.toLocaleString()}`
                        : '—'}
                    </td>
                    <td className="px-4 py-3.5 text-sm text-[#151515] tabular-nums">
                      {typeof client.reservationFee === 'number' && client.reservationFee > 0
                        ? `₱${client.reservationFee.toLocaleString()}`
                        : 'No'}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#667982] tabular-nums">
                      {client.orderDate ?? client.createdAt.slice(0, 10)}
                    </td>
                    <td className="px-4 py-3.5" onClick={(e) => e.stopPropagation()}>
                      <select
                        aria-label={`Status for ${client.fullName}`}
                        value={st}
                        disabled={updatingStatusId === client.id}
                        onChange={(e) =>
                          void handleQuickStatusChange(client, e.target.value as ClientOrderStatus)
                        }
                        className={`rounded-full border px-3 py-1 text-xs font-semibold cursor-pointer disabled:cursor-wait disabled:opacity-60 ${ORDER_STATUS_STYLE[st]}`}
                      >
                        <option value="Pending">Pending</option>
                        <option value="Done">Done</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openForm(client)}
                          aria-label={`Edit ${client.fullName}`}
                          className="rounded-lg p-2 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] active:bg-[#E4F8FC] active:text-[#0799bf] cursor-pointer"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setDeleteTarget(client);
                            setNeedsPin(false);
                            setReauthPin('');
                            setDeleteError(null);
                          }}
                          aria-label={`Delete ${client.fullName}`}
                          className="rounded-lg p-2 text-[#667982] hover:bg-[#FEF2F2] hover:text-[#DC2626] cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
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

      {/* Customer History Detail Modal */}
      {selectedDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]"
          onClick={() => setSelectedDetail(null)}
        >
          <div
            className="max-h-[calc(100dvh-2rem)] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-4 space-y-4 shadow-xl sm:p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-2 border-b border-[#F5FAFC] pb-3">
              <div>
                <h2 className="text-lg font-bold text-[#151515]">{selectedDetail.client.fullName}</h2>
                <p className="text-sm text-[#667982]">{selectedDetail.client.contactInfo}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Close customer history"
                className="rounded-lg p-1.5 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#151515] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <section aria-labelledby="client-order-history-heading">
              <h3 id="client-order-history-heading" className="text-xs font-semibold uppercase tracking-wide text-[#858585]">
                Order History ({completedHistory.length})
              </h3>
              {completedHistory.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[#DCE8ED] p-3 text-sm text-[#667982]">No completed orders yet.</p>
              ) : (
                <ul className="mt-2 max-h-72 space-y-2 overflow-y-auto">
                  {completedHistory.map((inq) => renderInquiryCard(inq, true))}
                </ul>
              )}
            </section>

            <section aria-labelledby="client-requests-heading">
              <h3 id="client-requests-heading" className="text-xs font-semibold uppercase tracking-wide text-[#858585]">
                Other Requests ({otherRequests.length})
              </h3>
              {otherRequests.length === 0 ? (
                <p className="mt-2 rounded-xl border border-dashed border-[#DCE8ED] p-3 text-sm text-[#667982]">No other requests.</p>
              ) : (
                <ul className="mt-2 max-h-60 space-y-2 overflow-y-auto">
                  {otherRequests.map((inq) => renderInquiryCard(inq, false))}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {/* Right Slide-Over Add/Edit Customer Drawer */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end overflow-y-auto bg-black/30 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setFormOpen(false)}
        >
          <form
            onSubmit={handleSaveClient}
            onClick={(e) => e.stopPropagation()}
            className="flex h-[100dvh] w-full max-w-md flex-col border-l border-[#DCE8ED] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#F5FAFC] px-6 py-5">
              <h2 className="text-xl font-bold tracking-tight text-[#151515]">
                {editing ? 'Update Customer' : 'Add Customer'}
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
                <label htmlFor="client-order-item" className="block text-xs font-semibold text-[#151515]">
                  Inquiry Item
                </label>
                <input
                  id="client-order-item"
                  value={orderItem}
                  onChange={(e) => setOrderItem(e.target.value)}
                  placeholder="e.g., A4 Sintra Box, KeyChain"
                  className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="client-qty" className="block text-xs font-semibold text-[#151515]">
                    Quantity
                  </label>
                  <input
                    id="client-qty"
                    type="number"
                    min={1}
                    max={9999}
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ''))}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="client-price" className="block text-xs font-semibold text-[#151515]">
                    Total Price (₱)
                  </label>
                  <input
                    id="client-price"
                    type="number"
                    min={0}
                    step="0.01"
                    value={totalPrice}
                    onChange={(e) => setTotalPrice(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#151515]">Reservation Fee</span>
                  <div className="inline-flex rounded-lg border border-[#DCE8ED] p-0.5">
                    <button
                      type="button"
                      onClick={() => setHasReservation(false)}
                      className={`min-h-11 rounded-md px-3 py-2 text-xs font-medium cursor-pointer ${
                        !hasReservation ? 'bg-[#38BDF8] text-[#151515]' : 'text-[#667982] hover:bg-[#F5FAFC]'
                      }`}
                    >
                      No
                    </button>
                    <button
                      type="button"
                      onClick={() => setHasReservation(true)}
                      className={`min-h-11 rounded-md px-3 py-2 text-xs font-medium cursor-pointer ${
                        hasReservation ? 'bg-[#38BDF8] text-[#151515]' : 'text-[#667982] hover:bg-[#F5FAFC]'
                      }`}
                    >
                      Yes
                    </button>
                  </div>
                </div>
                {hasReservation && (
                  <input
                    type="number"
                    min={0}
                    step="1"
                    aria-label="Reservation fee amount (₱)"
                    value={reservationFee}
                    onChange={(e) => setReservationFee(e.target.value)}
                    placeholder="Reservation amount (₱)"
                    className="mt-2 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm tabular-nums"
                  />
                )}
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="client-order-date" className="block text-xs font-semibold text-[#151515]">
                    Inquiry Date
                  </label>
                  <input
                    id="client-order-date"
                    type="date"
                    value={orderDate}
                    onChange={(e) => setOrderDate(e.target.value)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] px-3.5 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="client-order-status" className="block text-xs font-semibold text-[#151515]">
                    Status
                  </label>
                  <select
                    id="client-order-status"
                    value={orderStatus}
                    onChange={(e) => setOrderStatus(e.target.value as ClientOrderStatus)}
                    className="mt-1.5 h-11 w-full rounded-xl border border-[#DCE8ED] bg-white px-3 text-sm"
                  >
                    <option value="Pending">Pending</option>
                    <option value="Done">Done</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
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
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <form
            onSubmit={handleConfirmDeleteClient}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-4 space-y-4 shadow-xl sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#151515]">Delete Customer Record?</h2>
            <p className="text-sm leading-relaxed text-[#667982]">
              This permanently removes {deleteTarget.fullName} from Customer Records while preserving
              message threads on the Message page.
            </p>
            {deleteError && <p className="text-xs font-medium text-[#DC2626]">{deleteError}</p>}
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
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-[#DCE8ED] px-4 py-2 text-sm text-[#667982] hover:bg-[#F5FAFC] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting}
                className="rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
