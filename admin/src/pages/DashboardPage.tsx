import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Clock3, Layers, MessageSquare } from 'lucide-react';
import { apiRequest, SERVICE_NAMES } from '../lib/api';
import { startVisiblePolling } from '../lib/visiblePolling';
import type { DashboardPayload } from '../types';

type ChartPeriod = 'daily' | 'weekly' | 'monthly';

const STATUS_COLORS = {
  Completed: '#80B99A',
  Answered: '#F0A078',
  Pending: '#EBC65F',
  Cancelled: '#D88A8A',
} as const;

export function DashboardPage() {
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [period, setPeriod] = useState<ChartPeriod>('daily');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const payload = await apiRequest<DashboardPayload>('/api/admin/dashboard');
      setData(payload);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
    return startVisiblePolling(() => loadDashboard(true), 5000);
  }, [loadDashboard]);

  if (loading && !data) {
    return <p className="py-16 text-center text-base text-[#756B60]">Loading live dashboard...</p>;
  }

  if (error && !data) {
    return (
      <div className="rounded-2xl border border-[#F2C5B9] bg-[#FFF0EA] p-5 text-sm text-[#B42318]">
        {error}
      </div>
    );
  }

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
  const counts = data?.counts ?? { total: 0, pending: 0, answered: 0, completed: 0, cancelled: 0, clients: 0 };
  const fallbackDaily = (data?.dailyVolume ?? []).map((d) => ({ label: d.label, incoming: d.count, resolved: 0 }));
  const activeSeries = data?.chartSeries?.[period] ?? fallbackDaily;
  const totalForPeriod = activeSeries.reduce((sum, pt) => sum + pt.incoming, 0);
  const maxBar = Math.max(1, ...activeSeries.map((pt) => pt.incoming));

  const chartW = 700;
  const chartH = 286;
  const padX = 42;
  const padTop = 22;
  const padBottom = 36;
  const plotW = chartW - padX * 2;
  const plotH = chartH - padTop - padBottom;
  const chartPoints = activeSeries.map((pt, idx) => ({
    label: pt.label,
    value: pt.incoming,
    x: activeSeries.length === 1 ? padX + plotW / 2 : padX + (idx / Math.max(1, activeSeries.length - 1)) * plotW,
    y: padTop + plotH * (1 - pt.incoming / maxBar),
  }));
  const linePath = chartPoints.map((point, idx) => `${idx === 0 ? 'M' : 'L'} ${point.x} ${point.y}`).join(' ');
  const baseline = chartH - padBottom;
  const areaPath = chartPoints.length
    ? `${linePath} L ${chartPoints[chartPoints.length - 1]!.x} ${baseline} L ${chartPoints[0]!.x} ${baseline} Z`
    : '';

  const statusRows = [
    { label: 'Completed', count: counts.completed, color: STATUS_COLORS.Completed },
    { label: 'Cancelled', count: counts.cancelled, color: STATUS_COLORS.Cancelled },
    { label: 'Answered', count: counts.answered, color: STATUS_COLORS.Answered },
    { label: 'Pending', count: counts.pending, color: STATUS_COLORS.Pending },
  ];
  const statusTotal = Math.max(1, statusRows.reduce((sum, row) => sum + row.count, 0));
  const ringRadius = 46;
  const ringLength = 2 * Math.PI * ringRadius;
  let ringOffset = 0;
  const ringSegments = statusRows.map((row) => {
    const length = (row.count / statusTotal) * ringLength;
    const segment = { ...row, length, offset: ringOffset };
    ringOffset += length;
    return segment;
  });

  const kpiItems = [
    { label: 'Total Inquiries', value: counts.total, note: 'All customer requests', icon: Layers, to: '/messages', card: 'border-[#D9DFC2] bg-[#EBEDD9]', iconColor: 'text-[#506B49]' },
    { label: 'Pending', value: counts.pending, note: 'Awaiting a reply', icon: Clock3, to: '/messages?status=Pending', card: 'border-[#F4C8B9] bg-[#FBE0D6]', iconColor: 'text-[#B9593D]' },
    { label: 'Answered', value: counts.answered, note: 'Replied to customers', icon: MessageSquare, to: '/messages?status=Answered', card: 'border-[#F1D89E] bg-[#FCEBC5]', iconColor: 'text-[#A27A18]' },
    { label: 'Completed', value: counts.completed, note: 'Finished inquiries', icon: CheckCircle2, to: '/logs', card: 'border-[#BDD5E9] bg-[#DCEAF5]', iconColor: 'text-[#477497]' },
  ] as const;

  return (
    <div className="w-full space-y-6 pb-2">
      <section>
        <h1 className="text-[34px] font-bold leading-tight tracking-[-0.035em] text-[#171512]">Stats</h1>
        <p className="mt-1 text-xs text-[#958A7E]">{todayFormatted}</p>
      </section>

      {error && data && (
        <div role="status" className="rounded-xl border border-[#F2D7B8] bg-[#FFF8ED] px-4 py-3 text-sm text-[#8A5B1D]">
          Dashboard refresh failed: {error}. Showing the last successfully loaded data.
        </div>
      )}

      <section aria-label="Inquiry summary" className="grid grid-cols-2 gap-3.5 xl:grid-cols-4">
        {kpiItems.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className={`group min-h-[126px] rounded-[23px] border p-4 shadow-[0_4px_14px_rgba(75,56,35,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_8px_18px_rgba(75,56,35,0.08)] sm:p-5 ${card.card}`}
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`h-[19px] w-[19px] stroke-[1.8] ${card.iconColor}`} aria-hidden="true" />
                <p className="text-[13px] font-medium text-[#403A33]">{card.label}</p>
              </div>
              <div className="mt-2 flex items-end justify-between gap-2">
                <p className="text-[34px] font-bold leading-none tracking-tight text-[#171512] tabular-nums">{card.value}</p>
                <span className="mb-0.5 text-[11px] font-medium text-[#70685F]">View details <span aria-hidden="true">↗</span></span>
              </div>
              <p className="mt-2.5 text-xs text-[#70685F]">{card.note}</p>
            </Link>
          );
        })}
      </section>

      <section className="grid gap-4 xl:grid-cols-12">
        <div className="rounded-[24px] border border-[#EEDFCF] bg-[#FFFCF8]/85 p-5 shadow-[0_4px_18px_rgba(75,56,35,0.04)] sm:p-6 xl:col-span-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-[20px] font-bold tracking-tight text-[#211D18]">Inquiry Activity</h2>
                <span className="rounded-full bg-[#F8E9D7] px-3 py-1 text-xs font-semibold text-[#8C542A] tabular-nums">{totalForPeriod} inquiries</span>
              </div>
              <p className="mt-1 text-sm text-[#70685F]">Customer inquiries over time</p>
            </div>
            <div className="flex items-center gap-1 rounded-full border border-[#EAD8C4] bg-[#FFF9F2] p-1" role="group" aria-label="Chart period">
              {(['daily', 'weekly', 'monthly'] as const).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  aria-pressed={period === key}
                  className={`min-h-11 min-w-11 rounded-full px-3 py-1.5 text-xs capitalize transition-colors ${period === key ? 'bg-[#E9822B] font-semibold text-white shadow-sm' : 'text-[#756B60] hover:bg-white'}`}
                >
                  {key}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-5 overflow-x-auto overscroll-x-contain" role="region" aria-label="Inquiry activity chart; scroll horizontally on small screens">
            <svg viewBox={`0 0 ${chartW} ${chartH}`} className="h-auto min-w-[520px] w-full overflow-visible sm:min-w-0" role="img" aria-label={`${period} inquiry activity line chart`}>
              <defs>
                <linearGradient id="inquiry-area-fill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#F49A58" stopOpacity="0.28" />
                  <stop offset="100%" stopColor="#F49A58" stopOpacity="0.035" />
                </linearGradient>
              </defs>
              {[0, 0.5, 1].map((fraction) => {
                const y = padTop + plotH * fraction;
                return <line key={fraction} x1={padX} y1={y} x2={chartW - padX} y2={y} stroke="#EFE3D5" strokeWidth="1" />;
              })}
              {areaPath && <path d={areaPath} fill="url(#inquiry-area-fill)" />}
              {linePath && <path d={linePath} fill="none" stroke="#E9822B" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />}
              {chartPoints.map((point) => (
                <g key={point.label}>
                  <circle cx={point.x} cy={point.y} r="5" fill="#FFFCF8" stroke="#E9822B" strokeWidth="3" />
                  <text x={point.x} y={chartH - 9} textAnchor="middle" fontSize="12" fontWeight="500" fill="#756B60">{point.label}</text>
                  <title>{`${point.label}: ${point.value} inquiries`}</title>
                </g>
              ))}
              {chartPoints.length === 0 && <text x={chartW / 2} y={chartH / 2} textAnchor="middle" fontSize="14" fill="#8A8074">No inquiry activity for this period</text>}
            </svg>
          </div>
        </div>

        <div className="rounded-[24px] border border-[#EEDFCF] bg-[#FFFCF8]/85 p-5 shadow-[0_4px_18px_rgba(75,56,35,0.04)] sm:p-6 xl:col-span-4">
          <div>
            <h2 className="text-[20px] font-bold tracking-tight text-[#211D18]">Inquiry Status</h2>
            <p className="mt-1 text-sm text-[#70685F]">Current request breakdown</p>
          </div>
          <div className="mt-4 flex items-center justify-center">
            <div className="relative h-[154px] w-[154px]">
              <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" role="img" aria-label="Inquiry status distribution">
                <circle cx="60" cy="60" r={ringRadius} fill="none" stroke="#F1E9DF" strokeWidth="13" />
                {ringSegments.filter((segment) => segment.count > 0).map((segment) => (
                  <circle
                    key={segment.label}
                    cx="60" cy="60" r={ringRadius} fill="none" stroke={segment.color} strokeWidth="13"
                    strokeDasharray={`${segment.length} ${ringLength - segment.length}`}
                    strokeDashoffset={-segment.offset}
                    strokeLinecap="butt"
                  />
                ))}
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-[25px] font-bold leading-none tracking-tight text-[#211D18] tabular-nums">{counts.total}</span>
                <span className="mt-1 text-[11px] text-[#70685F]">Total Inquiries</span>
              </div>
            </div>
          </div>
          <div className="mt-3 space-y-3">
            {statusRows.map((row) => {
              const pct = Math.round((row.count / statusTotal) * 100);
              return (
                <div key={row.label} className="flex items-center justify-between gap-3 text-sm">
                  <span className="flex items-center gap-2.5 text-[#454039]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: row.color }} />{row.label}
                  </span>
                  <span className="font-semibold text-[#514A42] tabular-nums">{row.count} <span className="font-normal text-[#8B8176]">({pct}%)</span></span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="rounded-[24px] border border-[#EEDFCF] bg-[#FFFCF8]/85 p-5 shadow-[0_4px_18px_rgba(75,56,35,0.04)] sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-[19px] font-bold tracking-tight text-[#211D18]">Recent Customer Messages</h2>
            <p className="mt-1 text-sm text-[#70685F]">Latest inquiries that may need your attention</p>
          </div>
          <Link to="/messages" className="shrink-0 text-sm font-semibold text-[#28785D] hover:underline">Open inbox <span aria-hidden="true">↗</span></Link>
        </div>

        {(data?.recentInquiries.length ?? 0) === 0 ? (
          <p className="py-8 text-sm text-[#756B60]">All customer messages have been seen or replied to.</p>
        ) : (
          <ul className="mt-3 divide-y divide-[#EEE2D5]">
            {data!.recentInquiries.map((inq) => (
              <li key={inq.id} className="flex items-center justify-between gap-4 py-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#26221D]">{inq.customerNameSnapshot}</p>
                  <p className="mt-1 truncate text-sm text-[#70685F]">{inq.orderItem || SERVICE_NAMES[inq.serviceId] || inq.serviceId} · {inq.message}</p>
                </div>
                <Link to={`/messages?id=${inq.id}`} className="shrink-0 rounded-full border border-[#D8E4D9] bg-[#E8F0E5] px-4 py-2 text-xs font-semibold text-[#286047] transition-colors hover:bg-[#D8E9D7]">
                  Open message
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
