import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, ShieldOff } from 'lucide-react';
import { apiRequest, formatDateTime } from '../lib/api';
import type { ActiveSessionItem } from '../types';

export function SessionsPage({ embedded = false }: { embedded?: boolean }) {
  const [sessions, setSessions] = useState<ActiveSessionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | 'others' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ sessions: ActiveSessionItem[] }>('/api/admin/sessions');
      setSessions(res.sessions);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load active sessions.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function revokeOne(id: string) {
    if (busyId) return;
    setBusyId(id);
    setError(null);
    setNotice(null);
    try {
      await apiRequest(`/api/admin/sessions/${encodeURIComponent(id)}`, { method: 'DELETE' });
      setNotice('Session revoked.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke this session.');
    } finally {
      setBusyId(null);
    }
  }

  async function revokeOthers() {
    if (busyId) return;
    setBusyId('others');
    setError(null);
    setNotice(null);
    try {
      const result = await apiRequest<{ revokedCount: number }>('/api/admin/sessions/others', { method: 'DELETE' });
      setNotice(`${result.revokedCount} other ${result.revokedCount === 1 ? 'session was' : 'sessions were'} revoked.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to revoke other sessions.');
    } finally {
      setBusyId(null);
    }
  }

  const hasOtherSessions = sessions.some((session) => !session.isCurrent);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {embedded ? (
            <h2 className="text-xl font-semibold tracking-tight text-[#151515]">Active Sessions</h2>
          ) : (
            <h1 className="text-2xl font-semibold tracking-tight text-[#151515]">Active Sessions</h1>
          )}
          <p className="mt-1 text-sm text-[#667982]">Review signed-in administrator devices and end sessions you no longer use.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="btn-admin-green disabled:opacity-60">
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </button>
          <button type="button" onClick={() => void revokeOthers()} disabled={!hasOtherSessions || busyId !== null} className="btn-admin-green disabled:cursor-not-allowed disabled:opacity-50">
            <ShieldOff className="h-4 w-4" aria-hidden="true" />
            {busyId === 'others' ? 'Revoking…' : 'Revoke All Other Sessions'}
          </button>
        </div>
      </div>

      {error && <div role="alert" className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">{error}</div>}
      {notice && <div role="status" className="rounded-xl border border-[#BBF7D0] bg-[#F0FDF4] px-4 py-3 text-sm text-[#166534]">{notice}</div>}

      <div className="overflow-x-auto overscroll-x-contain rounded-2xl border border-[#DCE8ED] bg-white" role="region" aria-label="Active sessions table; scroll horizontally on small screens" tabIndex={0}>
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead className="border-b border-[#DCE8ED] bg-[#FAFAFA] font-semibold text-[#676767]">
            <tr>
              <th className="px-4 py-3">Session ID</th>
              <th className="px-4 py-3">IP Address</th>
              <th className="px-4 py-3">Last Active (15m Idle)</th>
              <th className="px-4 py-3">Expires (8h Max)</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DCE8ED]">
            {loading ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-[#667982]">Loading active sessions…</td></tr>
            ) : sessions.length === 0 ? (
              <tr><td colSpan={5} className="px-4 py-12 text-center text-sm text-[#667982]">No active sessions found.</td></tr>
            ) : sessions.map((session) => (
              <tr key={session.id}>
                <td className="px-4 py-3 font-mono-code text-[#151515]">
                  {session.id.slice(0, 8)}...
                  {session.isCurrent && <span className="ml-2 rounded-full border-2 border-[#8FE515] bg-[#F4FCE6] px-2 py-0.5 text-[10px] font-semibold">Current</span>}
                </td>
                <td className="px-4 py-3 font-mono-code text-[#676767]">{session.ipAddress}</td>
                <td className="px-4 py-3 tabular-nums">{formatDateTime(session.lastActiveAt)}</td>
                <td className="px-4 py-3 tabular-nums">{formatDateTime(session.expiresAt)}</td>
                <td className="px-4 py-3 text-right">
                  {!session.isCurrent && (
                    <button type="button" onClick={() => void revokeOne(session.id)} disabled={busyId !== null} className="rounded-lg border border-[#C8004B] px-2.5 py-1.5 text-xs font-semibold text-[#C8004B] hover:bg-[#FFF5F8] disabled:opacity-50">
                      {busyId === session.id ? 'Revoking…' : 'Revoke'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
