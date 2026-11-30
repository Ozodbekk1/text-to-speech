'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AudioWaveform,
  DollarSign,
  PlusCircle,
  Search,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { apiFetch, PlanInfo } from '@/lib/api';

interface AdminStats {
  users: { total: number; active: number; admins: number };
  tts: { totalGenerations: number; totalCharsGenerated: number };
  finance: {
    totalTopupUsd: number;
    totalRevenueUsd: number;
    totalUserBalanceUsd: number;
  };
}

interface AdminUserRow {
  id: string;
  email: string;
  name: string;
  role: 'user' | 'admin';
  isActive: boolean;
  balanceUsd: number;
  balanceCents: number;
  planId: string;
  planName: string;
  charsUsed: number;
  monthlyCharLimit: number;
  activeApiKeys: number;
  createdAt: string;
}

interface AdminTxRow {
  id: string;
  userEmail: string;
  adminEmail: string | null;
  type: string;
  amountUsd: number;
  balanceAfterUsd: number;
  note: string | null;
  createdAt: string;
}

interface AdminGenRow {
  id: string;
  userEmail: string;
  textPreview: string;
  charCount: number;
  voice: string;
  speed: number;
  filename: string;
  createdAt: string;
}

export default function AdminPage() {
  const { token, user, loading, refreshProfile } = useAuth();
  const [tab, setTab] = useState<'users' | 'plans' | 'transactions' | 'generations'>('users');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserRow[]>([]);
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [transactions, setTransactions] = useState<AdminTxRow[]>([]);
  const [generations, setGenerations] = useState<AdminGenRow[]>([]);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState('');

  // Top-up modal state
  const [topupUser, setTopupUser] = useState<AdminUserRow | null>(null);
  const [topupUsd, setTopupUsd] = useState('25');
  const [topupNote, setTopupNote] = useState('Admin balance top-up');
  const [submitting, setSubmitting] = useState(false);

  const loadAll = useCallback(async () => {
    if (!token || user?.role !== 'admin') return;
    const [s, u, p, t, g] = await Promise.all([
      apiFetch<AdminStats>('/admin/stats', { token }),
      apiFetch<{ users: AdminUserRow[] }>(
        `/admin/users?search=${encodeURIComponent(search)}`,
        { token },
      ),
      apiFetch<{ plans: PlanInfo[] }>('/admin/plans', { token }),
      apiFetch<{ transactions: AdminTxRow[] }>('/admin/transactions?limit=50', {
        token,
      }),
      apiFetch<{ generations: AdminGenRow[] }>('/admin/generations?limit=50', {
        token,
      }),
    ]);
    setStats(s);
    setUsers(u.users);
    setPlans(p.plans);
    setTransactions(t.transactions);
    setGenerations(g.generations);
  }, [token, user?.role, search]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !topupUser) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>(
        `/admin/users/${topupUser.id}/topup`,
        {
          method: 'POST',
          token,
          body: JSON.stringify({
            amountUsd: Number(topupUsd),
            note: topupNote,
          }),
        },
      );
      setFeedback(res.message);
      setTopupUser(null);
      await Promise.all([loadAll(), refreshProfile()]);
    } catch (err: any) {
      setFeedback(err?.message ?? 'Top-up failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateUser = async (
    targetId: string,
    payload: { planId?: string; isActive?: boolean; resetUsage?: boolean; role?: string },
  ) => {
    if (!token) return;
    await apiFetch(`/admin/users/${targetId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify(payload),
    });
    setFeedback('User updated.');
    await loadAll();
  };

  const handleUpdatePlan = async (planId: string, priceCents: number, charLimit: number, rpm: number) => {
    if (!token) return;
    await apiFetch(`/admin/plans/${planId}`, {
      method: 'PATCH',
      token,
      body: JSON.stringify({
        priceMonthlyCents: priceCents,
        monthlyCharLimit: charLimit,
        rpmLimit: rpm,
      }),
    });
    setFeedback(`Plan "${planId}" updated.`);
    await loadAll();
  };

  if (loading) {
    return <div className="p-12 text-center text-slate-400">Loading...</div>;
  }

  if (!user || user.role !== 'admin') {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <ShieldCheck className="mx-auto h-10 w-10 text-amber-400" />
        <h1 className="mt-3 text-2xl font-bold text-white">
          Administrator Access Required
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Sign in with an admin account (default: <code className="text-amber-300">admin@tts.local</code>) to manage users and top up balances.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin Control Center
          </div>
          <h1 className="mt-2 text-3xl font-bold text-white">
            Platform &amp; Wallet Management
          </h1>
        </div>
        {feedback && (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">
            {feedback}
          </div>
        )}
      </div>

      {stats && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Users className="h-4 w-4 text-indigo-400" />
              Total Users
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.users.total}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {stats.users.active} active · {stats.users.admins} admin
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Wallet className="h-4 w-4 text-emerald-400" />
              Total Admin Top-Ups
            </div>
            <div className="mt-2 text-2xl font-bold text-emerald-400">
              ${stats.finance.totalTopupUsd.toFixed(2)}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              Held in wallets: ${stats.finance.totalUserBalanceUsd.toFixed(2)}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <DollarSign className="h-4 w-4 text-amber-400" />
              Plan Revenue
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              ${stats.finance.totalRevenueUsd.toFixed(2)}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              From wallet plan purchases
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Activity className="h-4 w-4 text-cyan-400" />
              TTS Volume
            </div>
            <div className="mt-2 text-2xl font-bold text-white">
              {stats.tts.totalGenerations} runs
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {stats.tts.totalCharsGenerated.toLocaleString()} chars synthesized
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {(
          [
            ['users', 'Users & Top-Up'],
            ['plans', 'Plans & Limits'],
            ['transactions', 'Wallet Ledger'],
            ['generations', 'TTS Logs'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              tab === key
                ? 'bg-indigo-500 text-white'
                : 'bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user by email or name..."
              className="w-full rounded-xl border border-white/10 bg-slate-900 py-2 pl-9 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/60">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">User</th>
                  <th className="px-4 py-3">Balance</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Usage</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {users.map((u) => (
                  <tr key={u.id} className="hover:bg-white/[0.02]">
                    <td className="px-4 py-3">
                      <div className="font-medium text-white">
                        {u.name}{' '}
                        {u.role === 'admin' && (
                          <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                            ADMIN
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400">{u.email}</div>
                    </td>
                    <td className="px-4 py-3 font-semibold text-emerald-400">
                      ${u.balanceUsd.toFixed(2)}
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={u.planId}
                        onChange={(e) =>
                          handleUpdateUser(u.id, { planId: e.target.value })
                        }
                        className="rounded-lg border border-white/10 bg-slate-950 px-2 py-1 text-xs text-white"
                      >
                        <option value="free">Free</option>
                        <option value="pro">Pro</option>
                        <option value="business">Business</option>
                      </select>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300">
                      {u.charsUsed.toLocaleString()} /{' '}
                      {u.monthlyCharLimit.toLocaleString()}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          u.isActive
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => setTopupUser(u)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/30"
                        >
                          <PlusCircle className="h-3.5 w-3.5" />
                          Top Up
                        </button>
                        <button
                          onClick={() =>
                            handleUpdateUser(u.id, { resetUsage: true })
                          }
                          className="rounded-lg bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
                        >
                          Reset Quota
                        </button>
                        {u.id !== user.id && (
                          <button
                            onClick={() =>
                              handleUpdateUser(u.id, { isActive: !u.isActive })
                            }
                            className="rounded-lg bg-red-500/10 px-2.5 py-1 text-xs text-red-300 hover:bg-red-500/20"
                          >
                            {u.isActive ? 'Suspend' : 'Activate'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'plans' && (
        <div className="grid gap-4 md:grid-cols-3">
          {plans.map((p) => (
            <PlanEditorCard
              key={p.id}
              plan={p}
              onSave={handleUpdatePlan}
            />
          ))}
        </div>
      )}

      {tab === 'transactions' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Amount</th>
                <th className="px-4 py-3">Balance After</th>
                <th className="px-4 py-3">Note / Admin</th>
                <th className="px-4 py-3">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {transactions.map((tx) => (
                <tr key={tx.id}>
                  <td className="px-4 py-3 text-white">{tx.userEmail}</td>
                  <td className="px-4 py-3 capitalize text-slate-300">
                    {tx.type.replace('_', ' ')}
                  </td>
                  <td
                    className={`px-4 py-3 font-semibold ${
                      tx.amountUsd >= 0 ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {tx.amountUsd >= 0 ? '+' : ''}${tx.amountUsd.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    ${tx.balanceAfterUsd.toFixed(2)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {tx.note} {tx.adminEmail ? `(by ${tx.adminEmail})` : ''}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">
                    {new Date(tx.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'generations' && (
        <div className="overflow-x-auto rounded-2xl border border-white/10 bg-slate-900/60">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-white/10 text-xs uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Text</th>
                <th className="px-4 py-3">Voice</th>
                <th className="px-4 py-3">Chars</th>
                <th className="px-4 py-3">File</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {generations.map((g) => (
                <tr key={g.id}>
                  <td className="px-4 py-3 text-white">{g.userEmail}</td>
                  <td className="max-w-xs truncate px-4 py-3 text-xs text-slate-300">
                    {g.textPreview}
                  </td>
                  <td className="px-4 py-3 text-xs text-indigo-300">
                    {g.voice} ({g.speed}x)
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {g.charCount}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <AudioWaveform className="h-3.5 w-3.5 text-cyan-400" />
                      {g.filename}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {topupUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white">
              Top Up Wallet Balance
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              User: <strong className="text-white">{topupUser.email}</strong>{' '}
              (Current: ${topupUser.balanceUsd.toFixed(2)})
            </p>

            <form onSubmit={handleTopUp} className="mt-5 space-y-4">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Amount (USD)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={topupUsd}
                  onChange={(e) => setTopupUsd(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Note
                </label>
                <input
                  type="text"
                  value={topupNote}
                  onChange={(e) => setTopupNote(e.target.value)}
                  className="w-full rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setTopupUser(null)}
                  className="rounded-xl border border-white/10 px-4 py-2 text-sm text-slate-300 hover:bg-white/5"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {submitting ? 'Adding...' : `Add $${Number(topupUsd || 0).toFixed(2)}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function PlanEditorCard({
  plan,
  onSave,
}: {
  plan: PlanInfo;
  onSave: (id: string, priceCents: number, charLimit: number, rpm: number) => Promise<void>;
}) {
  const [priceCents, setPriceCents] = useState(plan.priceMonthlyCents ?? 0);
  const [charLimit, setCharLimit] = useState(plan.monthlyCharLimit ?? 10000);
  const [rpm, setRpm] = useState(plan.rpmLimit ?? 10);
  const [saving, setSaving] = useState(false);

  return (
    <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 space-y-3">
      <div className="text-lg font-bold text-white">{plan.name}</div>
      <div>
        <label className="text-xs text-slate-400">Monthly Price (cents)</label>
        <input
          type="number"
          value={priceCents}
          onChange={(e) => setPriceCents(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-1.5 text-sm text-white"
        />
      </div>
      <div>
        <label className="text-xs text-slate-400">Monthly Char Limit</label>
        <input
          type="number"
          value={charLimit}
          onChange={(e) => setCharLimit(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-1.5 text-sm text-white"
        />
      </div>
      <div>
        <label className="text-xs text-slate-400">Rate Limit (RPM)</label>
        <input
          type="number"
          value={rpm}
          onChange={(e) => setRpm(Number(e.target.value))}
          className="mt-1 w-full rounded-lg border border-white/10 bg-slate-950 px-3 py-1.5 text-sm text-white"
        />
      </div>
      <button
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          await onSave(plan.id, priceCents, charLimit, rpm);
          setSaving(false);
        }}
        className="w-full rounded-xl bg-indigo-500 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
      >
        {saving ? 'Saving...' : 'Save Plan Settings'}
      </button>
    </div>
  );
}
