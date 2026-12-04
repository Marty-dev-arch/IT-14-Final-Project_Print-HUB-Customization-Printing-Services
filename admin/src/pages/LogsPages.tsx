import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Archive, Download, Search } from 'lucide-react';
import { ApiError, apiRequest, formatDateTime } from '../lib/api';
import type { ClientItem } from '../types';

type LogsSort = 'date_desc' | 'date_asc' | 'time_asc' | 'time_desc';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function LogsPage() {
  const [items, setItems] = useState<ClientItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [timeQuery, setTimeQuery] = useState('');
  const [sortBy, setSortBy] = useState<LogsSort>('date_desc');
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<ClientItem | 'all' | null>(null);
  const [needsPin, setNeedsPin] = useState(false);
  const [reauthPin, setReauthPin] = useState('');
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    const qs = new URLSearchParams({
      scope: 'logs',
      sort: sortBy,
      page: String(page),
      pageSize: '20',
      ...(timeQuery.trim() ? { timeQuery: timeQuery.trim() } : {}),
    });
    try {
      const data = await apiRequest<{ clients: ClientItem[]; total: number }>(
        `/api/admin/clients?${qs.toString()}`,
      );
      setItems(data.clients);
      setTotal(data.total);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load order logs.');
    } finally {
      setLoading(false);
    }
  }, [page, sortBy, timeQuery]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  async function handleDownloadCsv() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    setNotice(null);
    try {
      const query = new URLSearchParams({
        scope: 'logs',
        sort: sortBy,
        page: '1',
        pageSize: '100',
        ...(timeQuery.trim() ? { timeQuery: timeQuery.trim() } : {}),
      });
      const firstPage = await apiRequest<{ clients: ClientItem[]; total: number }>(
        `/api/admin/clients?${query.toString()}`,
      );
      const records = [...firstPage.clients];
      const pageCount = Math.ceil(firstPage.total / 100);
      for (let pageNumber = 2; pageNumber <= pageCount; pageNumber += 1) {
        query.set('page', String(pageNumber));
        const nextPage = await apiRequest<{ clients: ClientItem[]; total: number }>(
          `/api/admin/clients?${query.toString()}`,
        );
        records.push(...nextPage.clients);
      }

      const header = [
      'Name',
      'Contact',
      'Inquiry Item',
      'Quantity',
      'Total Price',
      'Reservation Fee',
      'Inquiry Date',
      'Logged Date & Time',
      'Status',
    ];
      const rows = records.map((c) => [
      c.fullName,
      c.contactInfo,
      c.orderItem || '',
      c.quantity ?? 1,
      c.totalPrice ?? 0,
      typeof c.reservationFee === 'number' && c.reservationFee > 0 ? c.reservationFee : 'No',
      c.orderDate ?? c.createdAt.slice(0, 10),
      formatDateTime(c.statusUpdatedAt ?? c.updatedAt),
      c.orderStatus ?? 'Done',
    ]);

      const csv = [header, ...rows]
        .map((line) => line.map(escapeCsvCell).join(','))
        .join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `rj-print-hub-logs-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      setNotice(`Exported ${records.length} order ${records.length === 1 ? 'log' : 'logs'}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export order logs.');
    } finally {
      setExporting(false);
    }
  }

  async function handleConfirmDelete(e: FormEvent) {
    e.preventDefault();
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    const endpoint =
      deleteTarget === 'all'
        ? '/api/admin/clients/logs/archive-all'
        : `/api/admin/clients/${encodeURIComponent(deleteTarget.id)}/log/archive`;
    try {
      try {
        await apiRequest(endpoint, { method: 'POST' });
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
          await apiRequest(endpoint, { method: 'POST' });
        } else {
          throw err;
        }
      }
      setDeleteTarget(null);
      setNeedsPin(false);
      setReauthPin('');
      setNotice(deleteTarget === 'all' ? 'All order logs were archived. Customer records and completed order history remain available.' : 'Order log archived. Customer record and completed order history remain available.');
      await loadLogs();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to archive order log.');
    } finally {
      setDeleting(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / 20));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#151515]">Logs</h1>
          <p className="mt-1 text-sm text-[#667982]">Here are your logs today</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={total === 0}
            onClick={() => {
              setDeleteTarget('all');
              setNeedsPin(false);
              setReauthPin('');
              setDeleteError(null);
            }}
            className={`btn-admin-danger ${deleteTarget === 'all' ? 'is-active' : ''}`}
          >
            <Archive className="h-4 w-4" aria-hidden="true" />
            Archive All
          </button>
          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleDownloadCsv()}
            className="btn-admin-green disabled:cursor-wait disabled:opacity-60"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            {exporting ? 'Preparing CSV…' : 'Download CSV'}
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]">{notice}</div>}

      {/* Borderless Search & Sort-by Bar (No Outer Card Background) */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" />
          <input
            type="search"
            value={timeQuery}
            onChange={(e) => {
              setTimeQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Search time and date..."
            aria-label="Search time and date"
            className="h-10 w-full rounded-xl border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515]"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="logs-sort-select" className="text-sm font-medium text-[#667982]">
            Sort by:
          </label>
          <select
            id="logs-sort-select"
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as LogsSort);
              setPage(1);
            }}
            className="h-10 rounded-full border border-[#DCE8ED] bg-white px-4 text-sm font-medium text-[#151515] cursor-pointer"
          >
            <option value="date_desc">Date &amp; Time (Newest)</option>
            <option value="date_asc">Date &amp; Time (Oldest)</option>
            <option value="time_asc">Time (Earliest – Latest)</option>
            <option value="time_desc">Time (Latest – Earliest)</option>
          </select>
        </div>
      </div>

      {/* Done & Cancelled Order Logs Table */}
      <div className="w-full overflow-x-auto overscroll-x-contain rounded-2xl border border-[#DCE8ED] bg-white" role="region" aria-label="Logs table; scroll horizontally on small screens" tabIndex={0}>
        <table className="w-full min-w-[1050px] text-left text-sm">
          <thead className="border-b border-[#F5FAFC] text-xs font-semibold text-[#667982]">
            <tr>
              <th className="px-4 py-3.5">Date &amp; Time</th>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Inquiry Item</th>
              <th className="px-4 py-3.5">Quantity</th>
              <th className="px-4 py-3.5">Total Price</th>
              <th className="px-4 py-3.5">Reservation Fee</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5FAFC]">
            {loading ? (
              <tr><td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">Loading order logs…</td></tr>
            ) : error && items.length === 0 ? (
              <tr><td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">Order logs could not be loaded.</td></tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-16 text-center text-base text-[#667982]">
                  No completed or cancelled customer logs yet.
                </td>
              </tr>
            ) : (
              items.map((client) => {
                const isDone = client.orderStatus === 'Done';
                return (
                  <tr key={client.id} className="hover:bg-[#F5FAFC]">
                    <td className="px-4 py-3.5 text-xs text-[#667982] tabular-nums">
                      {formatDateTime(client.statusUpdatedAt ?? client.updatedAt)}
                    </td>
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
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                          isDone
                            ? 'bg-[#F0FDF4] text-[#15803D]'
                            : 'bg-[#FEF2F2] text-[#DC2626]'
                        }`}
                      >
                        {client.orderStatus}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteTarget(client);
                          setNeedsPin(false);
                          setReauthPin('');
                          setDeleteError(null);
                        }}
                        aria-label={`Archive order log for ${client.fullName}`}
                        className="rounded-lg p-2 text-[#667982] hover:bg-[#F5FAFC] hover:text-[#DC2626] cursor-pointer"
                      >
                        <Archive className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {total > 20 && (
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

      {/* Archive Single Log / All Logs Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/35 p-4 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          onClick={() => setDeleteTarget(null)}
        >
          <form
            onSubmit={handleConfirmDelete}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#DCE8ED] bg-white p-4 space-y-4 shadow-xl sm:p-6"
          >
            <h2 className="text-lg font-bold text-[#151515]">
              {deleteTarget === 'all' ? 'Archive All Logs?' : 'Archive Order Log?'}
            </h2>
            <p className="text-sm leading-relaxed text-[#667982]">
              {deleteTarget === 'all'
                ? 'This hides all Done and Cancelled rows from Logs. Customer Records and completed order history stay linked and available.'
                : `This hides ${deleteTarget.fullName} from Logs while keeping the customer record and completed order history available.`}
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
                {deleting ? 'Archiving...' : deleteTarget === 'all' ? 'Archive All' : 'Archive Log'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
