'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  KeyRound,
  Plus,
  Trash2,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { API_URL, apiFetch, ApiKeyItem } from '@/lib/api';

interface UsageData {
  planId: string;
  planName: string;
  balanceCents: number;
  balanceUsd: number;
  charsUsed: number;
  monthlyCharLimit: number;
  remainingChars: number;
  requestsUsed: number;
  rpmLimit: number;
  percentUsed: number;
}

interface WalletTx {
  id: string;
  type: string;
  amountUsd: number;
  balanceAfterUsd: number;
  note: string | null;
  createdAt: string;
}

export default function DashboardPage() {
  const { token, user, loading } = useAuth();
  const [usage, setUsage] = useState<UsageData | null>(null);
  const [keys, setKeys] = useState<ApiKeyItem[]>([]);
  const [transactions, setTransactions] = useState<WalletTx[]>([]);
  const [keyName, setKeyName] = useState('');
  const [newRawKey, setNewRawKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    if (!token) return;
    try {
      const [u, k, tx] = await Promise.all([
        apiFetch<UsageData>('/billing/usage', { token }),
        apiFetch<{ apiKeys: ApiKeyItem[] }>('/api-keys', { token }),
        apiFetch<{ transactions: WalletTx[] }>('/billing/transactions', {
          token,
        }),
      ]);
      setUsage(u);
      setKeys(k.apiKeys);
      setTransactions(tx.transactions);
    } catch {
      // ignore
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !keyName.trim()) return;
    setError('');
    try {
      const res = await apiFetch<{ apiKey: string }>('/api-keys', {
        method: 'POST',
        token,
        body: JSON.stringify({ name: keyName.trim() }),
      });
      setNewRawKey(res.apiKey);
      setKeyName('');
      await loadData();
    } catch (err: any) {
      setError(err?.message ?? 'Could not create API key.');
    }
  };

  const handleRevoke = async (id: string) => {
    if (!token) return;
    await apiFetch(`/api-keys/${id}`, { method: 'DELETE', token });
    await loadData();
  };

  const copyText = (val: string) => {
    navigator.clipboard.writeText(val);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (loading) {
    return (
      <div className="p-12 text-center text-slate-400">Loading dashboard...</div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-white">Developer Portal</h1>
        <p className="mt-2 text-slate-400">
          Sign in to manage your API keys, wallet balance, and character quota.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-block rounded-xl bg-indigo-500 px-6 py-2.5 text-sm font-semibold text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }

  const curlSnippet = `curl -X POST ${API_URL}/v1/tts \\
  -H "Content-Type: application/json" \\
  -H "x-api-key: ${newRawKey ?? 'YOUR_API_KEY'}" \\
  -d '{"text":"Hello from my app!","voice":"af_heart","speed":1.0}'`;

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6">
      <div>
        <h1 className="text-3xl font-bold text-white">Developer Dashboard</h1>
        <p className="mt-1 text-sm text-slate-400">
          Generate API keys, monitor monthly character usage, and check wallet
          transactions.
        </p>
      </div>

      {usage && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="text-xs text-slate-400">Wallet Balance</div>
            <div className="mt-2 flex items-center gap-2 text-2xl font-bold text-emerald-400">
              <Wallet className="h-5 w-5" />${usage.balanceUsd.toFixed(2)}
            </div>
            <Link
              href="/pricing"
              className="mt-2 inline-block text-xs text-indigo-400 hover:underline"
            >
              Upgrade plan →
            </Link>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5">
            <div className="text-xs text-slate-400">Current Plan</div>
            <div className="mt-2 text-2xl font-bold text-white">
              {usage.planName}
            </div>
            <div className="mt-1 text-xs text-slate-400">
              {usage.rpmLimit} requests / min
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 sm:col-span-2">
            <div className="flex justify-between text-xs text-slate-400">
              <span>Monthly Character Quota</span>
              <span>{usage.percentUsed}% used</span>
            </div>
            <div className="mt-2 text-xl font-bold text-white">
              {usage.charsUsed.toLocaleString()} /{' '}
              {usage.monthlyCharLimit.toLocaleString()} chars
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-cyan-400"
                style={{ width: `${Math.min(100, usage.percentUsed)}%` }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
          <div className="flex items-center gap-2 text-base font-semibold text-white">
            <KeyRound className="h-4 w-4 text-indigo-400" />
            Developer API Keys
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Pass your key in the <code className="text-indigo-300">x-api-key</code>{' '}
            header to <code className="text-indigo-300">POST /v1/tts</code>.
          </p>

          <form onSubmit={handleCreateKey} className="mt-4 flex gap-2">
            <input
              type="text"
              required
              minLength={2}
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="e.g. Production Mobile App"
              className="flex-1 rounded-xl border border-white/10 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400"
            >
              <Plus className="h-4 w-4" />
              Create Key
            </button>
          </form>

          {error && (
            <div className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          {newRawKey && (
            <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="text-xs font-semibold text-emerald-300">
                Copy your new API key now — it won&apos;t be shown again:
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-slate-950 px-3 py-2 font-mono text-xs text-white">
                <span className="truncate">{newRawKey}</span>
                <button
                  onClick={() => copyText(newRawKey)}
                  className="shrink-0 text-emerald-400 hover:text-emerald-300"
                >
                  {copied ? (
                    <Check className="h-4 w-4" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            {keys.length === 0 ? (
              <p className="text-xs text-slate-500">No API keys created yet.</p>
            ) : (
              keys.map((k) => (
                <div
                  key={k.id}
                  className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/70 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-white">
                      {k.name}
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          k.active
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-red-500/15 text-red-300'
                        }`}
                      >
                        {k.active ? 'Active' : 'Revoked'}
                      </span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-slate-400">
                      {k.keyPrefix}••••••••
                    </div>
                  </div>
                  {k.active && (
                    <button
                      onClick={() => handleRevoke(k.id)}
                      className="rounded-lg bg-red-500/10 p-2 text-red-400 hover:bg-red-500/20"
                      title="Revoke key"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-6">
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-base font-semibold text-white">
                <Code2 className="h-4 w-4 text-cyan-400" />
                Quick Integration
              </div>
              <button
                onClick={() => copyText(curlSnippet)}
                className="inline-flex items-center gap-1 rounded-lg bg-white/5 px-2.5 py-1 text-xs text-slate-300 hover:bg-white/10"
              >
                <Copy className="h-3.5 w-3.5" />
                Copy cURL
              </button>
            </div>
            <pre className="mt-3 overflow-x-auto rounded-xl border border-white/10 bg-slate-950 p-4 font-mono text-xs leading-relaxed text-cyan-300">
              {curlSnippet}
            </pre>
          </div>

          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-6">
            <h2 className="text-base font-semibold text-white">
              Wallet Transactions
            </h2>
            {transactions.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No wallet transactions yet.
              </p>
            ) : (
              <div className="mt-3 space-y-2 max-h-56 overflow-y-auto">
                {transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between rounded-xl border border-white/10 bg-slate-950/70 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <div className="font-medium text-white capitalize">
                        {tx.type.replace('_', ' ')}
                      </div>
                      <div className="text-slate-400">
                        {tx.note ?? '—'} ·{' '}
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </div>
                    <div
                      className={`font-semibold ${
                        tx.amountUsd >= 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {tx.amountUsd >= 0 ? '+' : ''}${tx.amountUsd.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
