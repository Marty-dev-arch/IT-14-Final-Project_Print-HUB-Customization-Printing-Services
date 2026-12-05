import { useCallback, useEffect, useState } from 'react';
import { Search, UsersRound } from 'lucide-react';
import { apiRequest, getCachedApiResponse } from '../lib/api';
import { startVisiblePolling } from '../lib/visiblePolling';
import type { RegisteredUserItem } from '../types';

function formatUserDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? 'Date unavailable'
    : date.toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' });
}

export function UserManagementPage() {
  const [users, setUsers] = useState<RegisteredUserItem[]>(() => getCachedApiResponse<{ users: RegisteredUserItem[]; total: number }>('/api/admin/users?search=&page=1&pageSize=25')?.users ?? []);
  const [total, setTotal] = useState(() => getCachedApiResponse<{ users: RegisteredUserItem[]; total: number }>('/api/admin/users?search=&page=1&pageSize=25')?.total ?? 0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(() => !getCachedApiResponse('/api/admin/users?search=&page=1&pageSize=25'));
  const [error, setError] = useState<string | null>(null);

  const loadUsers = useCallback(async (silent = false) => {
    const query = new URLSearchParams({ search: search.trim(), page: String(page), pageSize: '25' });
    const path = `/api/admin/users?${query}`;
    const cached = getCachedApiResponse<{ users: RegisteredUserItem[]; total: number }>(path);
    if (!silent && cached) {
      setUsers(cached.users);
      setTotal(cached.total);
      setLoading(false);
    } else if (!silent) {
      setLoading(true);
    }
    try {
      const result = await apiRequest<{ users: RegisteredUserItem[]; total: number }>(path);
      setUsers(result.users);
      setTotal(result.total);
      setError(null);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load registered users.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void loadUsers();
    return startVisiblePolling(() => loadUsers(true), 15_000);
  }, [loadUsers]);

  const totalPages = Math.max(1, Math.ceil(total / 25));

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-[#151515]">User Management</h1>
          <p className="mt-1 max-w-2xl text-sm text-[#667982]">Every customer account registered on the website appears here, including users who have not placed an order.</p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#DCE8ED] bg-white px-3.5 py-2 text-sm font-semibold text-[#536F79]">
          <UsersRound className="h-4 w-4 text-[#0799bf]" aria-hidden="true" />
          <span>{total.toLocaleString()} {total === 1 ? 'user' : 'users'}</span>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#858585]" aria-hidden="true" />
        <input
          type="search"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder="Search name, email, or phone…"
          aria-label="Search registered users"
          className="h-11 w-full rounded-xl border border-[#DCE8ED] bg-white pl-10 pr-4 text-sm text-[#151515] placeholder:text-[#858585] focus:border-[#0799bf]"
        />
      </div>

      {error && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#B91C1C]">
          <span>{error}</span>
          <button type="button" onClick={() => void loadUsers()} className="min-h-11 rounded-lg border border-[#FCA5A5] bg-white px-3 font-semibold text-[#991B1B]">Retry</button>
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#DCE8ED] bg-white">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-[#DCE8ED] bg-[#F5FAFC] text-xs font-semibold uppercase tracking-wide text-[#667982]">
              <tr>
                <th className="px-4 py-3.5">Customer</th>
                <th className="px-4 py-3.5">Account</th>
                <th className="px-4 py-3.5">Signed up</th>
                <th className="px-4 py-3.5">Last sign-in</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EDF4F6]">
              {loading ? <tr><td colSpan={4} className="px-5 py-14 text-center text-[#667982]">Loading registered users…</td></tr>
                : users.length === 0 ? <tr><td colSpan={4} className="px-5 py-14 text-center text-[#667982]">{search ? 'No users match your search.' : 'No website accounts have signed up yet.'}</td></tr>
                  : users.map((user) => <tr key={user.id} className="hover:bg-[#F5FAFC]">
                    <td className="px-4 py-3.5"><p className="font-semibold text-[#151515]">{user.fullName || 'Name unavailable'}</p><p className="mt-0.5 text-xs text-[#667982]">{user.email}</p>{user.phoneNumber && <p className="mt-0.5 text-xs text-[#667982]">{user.phoneNumber}</p>}</td>
                    <td className="px-4 py-3.5"><span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${user.emailVerified ? 'bg-[#EAF5EC] text-[#356348]' : 'bg-[#FFF7ED] text-[#9A4E0A]'}`}>{user.emailVerified ? 'Verified' : 'Email unverified'}</span><p className="mt-1.5 text-xs text-[#667982]">{user.signInMethod}</p></td>
                    <td className="px-4 py-3.5 text-xs text-[#536F79]">{formatUserDate(user.createdAt)}</td>
                    <td className="px-4 py-3.5 text-xs text-[#536F79]">{formatUserDate(user.lastLoginAt)}</td>
                  </tr>)}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-[#EDF4F6] md:hidden">
          {loading ? <p className="px-5 py-14 text-center text-sm text-[#667982]">Loading registered users…</p>
            : users.length === 0 ? <p className="px-5 py-14 text-center text-sm text-[#667982]">{search ? 'No users match your search.' : 'No website accounts have signed up yet.'}</p>
              : users.map((user) => <article key={user.id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><h2 className="truncate text-sm font-semibold text-[#151515]">{user.fullName || 'Name unavailable'}</h2><p className="mt-1 break-all text-xs text-[#667982]">{user.email}</p>{user.phoneNumber && <p className="mt-1 text-xs text-[#667982]">{user.phoneNumber}</p>}</div><span className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-semibold ${user.emailVerified ? 'bg-[#EAF5EC] text-[#356348]' : 'bg-[#FFF7ED] text-[#9A4E0A]'}`}>{user.emailVerified ? 'Verified' : 'Unverified'}</span></div>
                <div className="grid grid-cols-2 gap-3 border-t border-[#EDF4F6] pt-3 text-xs"><div><p className="text-[#667982]">Sign-in method</p><p className="mt-1 font-medium text-[#151515]">{user.signInMethod}</p></div><div><p className="text-[#667982]">Signed up</p><p className="mt-1 font-medium text-[#151515]">{formatUserDate(user.createdAt)}</p></div><div><p className="text-[#667982]">Last sign-in</p><p className="mt-1 font-medium text-[#151515]">{formatUserDate(user.lastLoginAt)}</p></div></div>
              </article>)}
        </div>

        {total > 25 && <div className="flex items-center justify-between border-t border-[#DCE8ED] px-4 py-3 text-xs text-[#667982]">
          <span>Page {page} of {totalPages}</span>
          <div className="flex gap-2"><button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="min-h-10 rounded-lg border border-[#DCE8ED] bg-white px-3 font-semibold disabled:opacity-50">Previous</button><button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="min-h-10 rounded-lg border border-[#DCE8ED] bg-white px-3 font-semibold disabled:opacity-50">Next</button></div>
        </div>}
      </div>
    </div>
  );
}
