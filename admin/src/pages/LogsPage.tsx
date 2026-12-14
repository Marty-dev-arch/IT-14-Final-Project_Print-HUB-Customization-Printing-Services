import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import { AdminModal } from '../components/AdminModal';
import { apiRequest, getCachedApiResponse, SERVICE_NAMES } from '../lib/api';
import type { InquiryItem } from '../types';

type LogFilter = 'All' | 'Completed' | 'Cancelled';

interface LogRow {
  id: string;
  source: 'api' | 'seed';
  referenceCode: string;
  customerName: string;
  orderItem: string;
  quantity: number;
  totalPrice: number | null;
  orderDate: string;
  status: 'Completed' | 'Cancelled';
}

const SEED_ORDER_LOGS: Array<Omit<LogRow, 'id' | 'source' | 'referenceCode'>> = [
  { customerName: 'Lyn Gonzaga', orderItem: 'A4 Sintra Box', quantity: 2, totalPrice: 400, orderDate: '2026-09-20 00:00:00', status: 'Completed' },
  { customerName: 'Cherylen Yana', orderItem: 'KeyChain', quantity: 15, totalPrice: 640, orderDate: '2026-09-20 00:00:00', status: 'Completed' },
  { customerName: 'Analou Donaire', orderItem: 'A4 Sintra Box', quantity: 1, totalPrice: 200, orderDate: '2026-09-22 00:00:00', status: 'Completed' },
  { customerName: 'Melanie Albite', orderItem: 'A4 Sintra Box', quantity: 3, totalPrice: 600, orderDate: '2026-09-23 00:00:00', status: 'Completed' },
  { customerName: 'Leonora Abo-abo', orderItem: 'A4 Sintra Flat', quantity: 1, totalPrice: 100, orderDate: '2026-09-24 00:00:00', status: 'Completed' },
  { customerName: 'Lyn Gonzaga', orderItem: 'A3 Sintra Box', quantity: 1, totalPrice: 380, orderDate: '2026-09-24 00:00:00', status: 'Completed' },
  { customerName: 'Joy Arangues', orderItem: 'A4 Sintra Box', quantity: 1, totalPrice: 200, orderDate: '2026-09-26 00:00:00', status: 'Completed' },
  { customerName: 'Charlene Diapolet', orderItem: 'Ref magnet - Acrylic', quantity: 10, totalPrice: 540, orderDate: '2026-09-26 00:00:00', status: 'Completed' },
  { customerName: 'Jeralyn Amante', orderItem: 'A4 Sintra Box', quantity: 3, totalPrice: 600, orderDate: '2026-09-27 00:00:00', status: 'Completed' },
  { customerName: 'Gretchel Oliveros', orderItem: 'A4 Sintra Box', quantity: 3, totalPrice: 600, orderDate: '2026-09-29 00:00:00', status: 'Completed' },
  { customerName: 'Jeany Baring', orderItem: 'Sintra Trophy', quantity: 5, totalPrice: 1000, orderDate: '2026-09-30 00:00:00', status: 'Completed' },
  { customerName: 'Mae Quipao', orderItem: 'KeyChain', quantity: 10, totalPrice: 400, orderDate: '2026-10-01 00:00:00', status: 'Completed' },
  { customerName: 'Mailyn Manlangit', orderItem: 'A4 Sintra Box', quantity: 2, totalPrice: 400, orderDate: '2026-10-01 00:00:00', status: 'Completed' },
  { customerName: 'Ema Salelen', orderItem: 'A4 Sintra Box', quantity: 4, totalPrice: 800, orderDate: '2026-10-03 00:00:00', status: 'Completed' },
  { customerName: 'Renaliza Plazo', orderItem: 'A3', quantity: 2, totalPrice: 760, orderDate: '2026-10-03 00:00:00', status: 'Completed' },
  { customerName: 'Novelyn Albite', orderItem: 'Frosted Mug', quantity: 12, totalPrice: 1680, orderDate: '2026-10-05 00:00:00', status: 'Completed' },
  { customerName: 'Anna Punayan', orderItem: 'Mug with Box', quantity: 2, totalPrice: 300, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Joy Laconsay', orderItem: 'Mug with Box', quantity: 6, totalPrice: 900, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Teoby Maningo', orderItem: 'Ref magnet - Ordinary', quantity: 10, totalPrice: 350, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Felia Abo-abo', orderItem: 'Ref magnet - Ordinary', quantity: 10, totalPrice: 350, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Kristine Guerera', orderItem: 'Ref magnet - Acrylic', quantity: 5, totalPrice: 270, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Eleneth Alamada', orderItem: 'Ref magnet - Ordinary', quantity: 8, totalPrice: 280, orderDate: '2026-10-06 00:00:00', status: 'Completed' },
  { customerName: 'Mailyn Manlangit', orderItem: 'A3 Sintra Box', quantity: 1, totalPrice: 380, orderDate: '2026-10-08 00:00:00', status: 'Completed' },
  { customerName: 'Joan Ricarte', orderItem: 'A3 Sintra Box', quantity: 1, totalPrice: 380, orderDate: '2026-10-08 00:00:00', status: 'Completed' },
  { customerName: 'Jazyl Campila', orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-09 00:00:00', status: 'Completed' },
  { customerName: 'Mary Jean Binaoja', orderItem: 'A4 Sintra Box', quantity: 1, totalPrice: 200, orderDate: '2026-10-10 00:00:00', status: 'Completed' },
  { customerName: 'Ruderick Soriano', orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-12 00:00:00', status: 'Completed' },
  { customerName: 'Gretchel Oliveros', orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-12 00:00:00', status: 'Completed' },
  { customerName: 'Vannesa Orillano', orderItem: 'Calendar', quantity: 5, totalPrice: 600, orderDate: '2026-10-12 00:00:00', status: 'Completed' },
  { customerName: 'Geng Gonzaga', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-13 00:00:00', status: 'Completed' },
  { customerName: 'Vanessa Palomar', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-13 00:00:00', status: 'Completed' },
  { customerName: 'Daisy Duay', orderItem: 'Souvenir', quantity: 1, totalPrice: 120, orderDate: '2026-10-14 00:00:00', status: 'Completed' },
  { customerName: 'Gerilyn Ratonel', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-15 00:00:00', status: 'Completed' },
  { customerName: 'Vanessa Palomar', orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-16 00:00:00', status: 'Completed' },
  { customerName: 'Marly Lumacad', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-18 00:00:00', status: 'Completed' },
  { customerName: "Zyl Cat's", orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-21 00:00:00', status: 'Completed' },
  { customerName: 'Myra Dionela', orderItem: 'Calendar', quantity: 2, totalPrice: 240, orderDate: '2026-10-21 00:00:00', status: 'Completed' },
  { customerName: 'Amy Villarin', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-23 00:00:00', status: 'Completed' },
  { customerName: 'Emmy Burlat', orderItem: 'A3 Sintra', quantity: 1, totalPrice: 120, orderDate: '2026-10-23 00:00:00', status: 'Completed' },
  { customerName: 'Erica Onio', orderItem: 'A4 Sintra', quantity: 1, totalPrice: 120, orderDate: '2026-10-26 00:00:00', status: 'Completed' },
  { customerName: 'Grace Alcala Cabanilla', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-27 00:00:00', status: 'Completed' },
  { customerName: 'Cherylen Yana', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-10-27 00:00:00', status: 'Completed' },
  { customerName: 'Gillian Grace', orderItem: 'Ref magnet - Acrylic', quantity: 10, totalPrice: 540, orderDate: '2026-11-01 00:00:00', status: 'Completed' },
  { customerName: 'Novelyn Albite', orderItem: 'A4 Sintra Box', quantity: 1, totalPrice: 120, orderDate: '2026-11-01 00:00:00', status: 'Completed' },
  { customerName: 'Leonila Vitualla', orderItem: 'Calendar', quantity: 1, totalPrice: 120, orderDate: '2026-11-03 00:00:00', status: 'Completed' },
  { customerName: 'Charlene Diapolet', orderItem: 'Ref magnet - Acrylic', quantity: 10, totalPrice: 540, orderDate: '2026-11-04 00:00:00', status: 'Completed' },
  { customerName: 'Jay Irish Z. Ramiso-Baro', orderItem: 'Sintra Plaque', quantity: 5, totalPrice: 750, orderDate: '2026-11-05 00:00:00', status: 'Completed' },
  { customerName: 'Geraldine Soriano', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-11 00:00:00', status: 'Completed' },
  { customerName: 'Merry Caralde', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-11 00:00:00', status: 'Completed' },
  { customerName: 'Melanie Albite', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-12 00:00:00', status: 'Completed' },
  { customerName: 'Aisa Burlat', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-12 00:00:00', status: 'Completed' },
  { customerName: 'Mhevie Tadiamon', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-12 00:00:00', status: 'Completed' },
  { customerName: 'Janice Kent', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
  { customerName: 'Chenn Cubio', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
  { customerName: 'Cesyl Gonzaga', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
  { customerName: 'Jhing Jing', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
  { customerName: 'Jhoy Jumantoc', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
  { customerName: 'Jenepher Majadas', orderItem: 'Engraved Hair Brush', quantity: 1, totalPrice: 150, orderDate: '2026-11-13 00:00:00', status: 'Completed' },
];

const INITIAL_SEED_ROWS: LogRow[] = SEED_ORDER_LOGS.map((item, idx) => ({
  ...item,
  id: `seed-log-${idx + 1}`,
  source: 'seed',
  referenceCode: `LOG-${String(idx + 1).padStart(4, '0')}`,
}));

const HIDDEN_SEED_IDS_KEY = 'rjhub_admin_hidden_seed_logs_v1';

function readHiddenSeedIds(): Set<string> {
  try {
    const raw = window.localStorage.getItem(HIDDEN_SEED_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.filter((id) => typeof id === 'string')) : new Set();
  } catch {
    return new Set();
  }
}

function saveHiddenSeedIds(ids: Set<string>) {
  try {
    window.localStorage.setItem(HIDDEN_SEED_IDS_KEY, JSON.stringify([...ids]));
  } catch {
    // Ignore storage errors
  }
}

function formatLogDate(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return value.slice(0, 10);
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}-${String(parsed.getDate()).padStart(2, '0')}`;
}

export function LogsPage() {
  const requestListPath = '/api/admin/inquiries?folder=order-requests&status=All';
  const [inquiries, setInquiries] = useState<InquiryItem[]>(
    () => getCachedApiResponse<{ inquiries: InquiryItem[] }>(requestListPath)?.inquiries ?? [],
  );
  const [hiddenSeedIds, setHiddenSeedIds] = useState<Set<string>>(readHiddenSeedIds);
  const [filter, setFilter] = useState<LogFilter>('All');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(() => !getCachedApiResponse(requestListPath));
  const [error, setError] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LogRow | 'all' | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const result = await apiRequest<{ inquiries: InquiryItem[] }>(requestListPath);
      setInquiries(result.inquiries);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  const allLogs = useMemo<LogRow[]>(() => {
    const apiLogs: LogRow[] = inquiries
      .filter((item) => item.status === 'Completed' || item.status === 'Cancelled')
      .map((item) => ({
        id: item.id,
        source: 'api',
        referenceCode: item.referenceCode,
        customerName: item.customerNameSnapshot,
        orderItem: SERVICE_NAMES[item.serviceId] || item.serviceId,
        quantity: item.quantity ?? 1,
        totalPrice: typeof item.totalPrice === 'number' ? item.totalPrice : null,
        orderDate: formatLogDate(item.completedAt ?? item.updatedAt ?? item.submittedAt),
        status: item.status === 'Cancelled' ? 'Cancelled' : 'Completed',
      }));
    const visibleSeedLogs = INITIAL_SEED_ROWS.filter((row) => !hiddenSeedIds.has(row.id));
    return [...apiLogs, ...visibleSeedLogs];
  }, [inquiries, hiddenSeedIds]);

  const filteredLogs = useMemo(() => {
    const query = search.trim().toLowerCase();
    return allLogs.filter((row) => {
      if (filter !== 'All' && row.status !== filter) return false;
      if (!query) return true;
      return `${row.referenceCode} ${row.customerName} ${row.orderItem}`.toLowerCase().includes(query);
    });
  }, [allLogs, filter, search]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedLogs = useMemo(
    () => filteredLogs.slice((safePage - 1) * pageSize, safePage * pageSize),
    [filteredLogs, safePage],
  );

  const exportCsv = () => {
    const csvCell = (val: string | number) => `"${String(val ?? '').replace(/"/g, '""')}"`;
    const header = ['Name', 'Order Item', 'Quantity', 'Total Price', 'Order Date', 'Status'];
    const lines = [
      header.map(csvCell).join(','),
      ...filteredLogs.map((row) => [
        row.customerName,
        row.orderItem,
        row.quantity,
        row.totalPrice ?? '',
        row.orderDate,
        row.status === 'Completed' ? 'Done' : 'Canceled',
      ].map(csvCell).join(',')),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `order-logs_${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      if (deleteTarget === 'all') {
        const apiTargets = allLogs.filter((row) => row.source === 'api');
        if (apiTargets.length > 0) {
          await apiRequest<{ deletedCount: number }>('/api/admin/inquiries', { method: 'DELETE' });
          setInquiries([]);
        }
        const nextHidden = new Set(INITIAL_SEED_ROWS.map((row) => row.id));
        saveHiddenSeedIds(nextHidden);
        setHiddenSeedIds(nextHidden);
      } else if (deleteTarget.source === 'api') {
        await apiRequest<{ deleted: boolean }>(`/api/admin/inquiries/${deleteTarget.id}`, { method: 'DELETE' });
        setInquiries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      } else {
        const nextHidden = new Set(hiddenSeedIds);
        nextHidden.add(deleteTarget.id);
        saveHiddenSeedIds(nextHidden);
        setHiddenSeedIds(nextHidden);
      }
      setDeleteTarget(null);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Unable to delete log.');
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <button
            type="button"
            disabled={filteredLogs.length === 0}
            onClick={exportCsv}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE8ED] bg-white px-4 text-sm font-semibold text-[#536F79] hover:bg-[#F5FAFC] disabled:opacity-50"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            disabled={allLogs.length === 0}
            onClick={() => { setDeleteError(null); setDeleteTarget('all'); }}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 text-sm font-semibold text-[#DC2626] hover:bg-[#FEE2E2] disabled:opacity-50"
          >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete all
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filter logs">
          {([
            { id: 'All', label: 'All logs' },
            { id: 'Completed', label: 'Completed' },
            { id: 'Cancelled', label: 'Canceled' },
          ] as const).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => { setFilter(tab.id); setPage(1); }}
                className={`min-h-10 rounded-full border px-4 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-[#0799bf] bg-[#E4F8FC] text-[#087fa1]'
                    : 'border-[#DCE8ED] bg-white text-[#667982] hover:bg-[#F5FAFC]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" aria-hidden="true" />
          <input
            type="search"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(1); }}
            placeholder="Search name or order item..."
            aria-label="Search logs"
            className="h-10 w-full rounded-xl border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515]"
          />
        </div>
      </div>

      <div className="w-full overflow-x-auto rounded-2xl border border-[#DCE8ED] bg-white">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-[#DCE8ED] bg-[#F5FAFC] text-xs font-semibold text-[#667982]">
            <tr>
              <th className="px-4 py-3.5">Name</th>
              <th className="px-4 py-3.5">Order item</th>
              <th className="px-4 py-3.5">Quantity</th>
              <th className="px-4 py-3.5">Total price</th>
              <th className="px-4 py-3.5">Order date</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0F4F6]">
            {loading && allLogs.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-14 text-center text-sm text-[#667982]">Loading logs...</td></tr>
            ) : pagedLogs.length === 0 ? (
              <tr><td colSpan={7} className="px-5 py-14 text-center text-sm text-[#667982]">No logs found.</td></tr>
            ) : (
              pagedLogs.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8FBFC]">
                  <td className="px-4 py-3.5 font-semibold text-[#151515]">{row.customerName}</td>
                  <td className="px-4 py-3.5 text-[#536F79]">{row.orderItem}</td>
                  <td className="px-4 py-3.5 tabular-nums text-[#536F79]">{row.quantity}</td>
                  <td className="px-4 py-3.5 font-medium tabular-nums text-[#151515]">
                    {typeof row.totalPrice === 'number' ? `₱${row.totalPrice.toLocaleString()}` : '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-xs tabular-nums text-[#667982]">{formatLogDate(row.orderDate)}</td>
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                      row.status === 'Completed' ? 'bg-[#EAF5EC] text-[#356348]' : 'bg-[#FFF0EA] text-[#A63A27]'
                    }`}>
                      {row.status === 'Completed' ? 'Done' : 'Canceled'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => { setDeleteError(null); setDeleteTarget(row); }}
                      aria-label={`Delete log for ${row.customerName}`}
                      className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[#FECACA] bg-[#FEF2F2] px-3 text-xs font-semibold text-[#DC2626] hover:bg-[#FEE2E2]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {filteredLogs.length > pageSize && (
          <div className="flex items-center justify-between border-t border-[#DCE8ED] px-5 py-3 text-xs text-[#667982]">
            <span>Page {safePage} of {totalPages} ({filteredLogs.length} logs)</span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="min-h-9 rounded-lg border border-[#DCE8ED] bg-white px-3 font-semibold text-[#151515] hover:bg-[#F5FAFC] disabled:opacity-50"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="min-h-9 rounded-lg border border-[#DCE8ED] bg-white px-3 font-semibold text-[#151515] hover:bg-[#F5FAFC] disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {deleteTarget && (
        <AdminModal role="alertdialog" ariaLabelledBy="logs-delete-title" ariaDescribedBy="logs-delete-desc" onBackdropClick={() => { if (!deleteBusy) setDeleteTarget(null); }} zIndex={170}>
          <section className="w-full max-w-md rounded-2xl border border-[#DCE8ED] bg-white p-5 shadow-[0_24px_80px_rgba(21,33,39,0.22)] sm:p-6">
            <h2 id="logs-delete-title" className="text-lg font-bold text-[#151515]">
              {deleteTarget === 'all' ? 'Delete all logs?' : 'Delete this log?'}
            </h2>
            <p id="logs-delete-desc" className="mt-2 text-sm leading-6 text-[#536F79]">
              {deleteTarget === 'all'
                ? <>Permanently delete all <strong>{allLogs.length}</strong> logs? This action cannot be undone.</>
                : <>Permanently delete the log for <strong>{deleteTarget.customerName}</strong> ({deleteTarget.orderItem})? This action cannot be undone.</>}
            </p>
            {deleteError && <p role="alert" className="mt-4 rounded-xl border border-[#F2C5B9] bg-[#FFF0EA] px-3 py-2.5 text-sm text-[#A63A27]">{deleteError}</p>}
            <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button type="button" disabled={deleteBusy} onClick={() => setDeleteTarget(null)} className="inline-flex min-h-11 items-center justify-center rounded-xl border border-[#DCE8ED] bg-white px-4 py-2 text-sm font-semibold text-[#536F79] hover:bg-[#F5FAFC] disabled:opacity-60">Cancel</button>
              <button type="button" disabled={deleteBusy} onClick={() => void confirmDelete()} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[#DC2626] px-4 py-2 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-60">
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                {deleteBusy ? 'Deleting…' : deleteTarget === 'all' ? 'Delete all' : 'Delete'}
              </button>
            </div>
          </section>
        </AdminModal>
      )}
    </div>
  );
}
