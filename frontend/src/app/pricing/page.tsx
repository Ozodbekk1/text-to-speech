'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Check, Sparkles, Wallet, Zap } from 'lucide-react';
import { useAuth } from '@/context/auth-context';
import { apiFetch, PlanInfo } from '@/lib/api';

export default function PricingPage() {
  const { token, user, refreshProfile } = useAuth();
  const [plans, setPlans] = useState<PlanInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [subscribing, setSubscribing] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ plans: PlanInfo[] }>('/pricing/plans')
      .then((res) => setPlans(res.plans))
      .finally(() => setLoading(false));
  }, []);

  const handleSubscribe = async (planId: string) => {
    if (!token) return;
    setFeedback(null);
    setSubscribing(planId);
    try {
      const res = await apiFetch<{ message: string }>('/billing/subscribe', {
        method: 'POST',
        token,
        body: JSON.stringify({ planId }),
      });
      await refreshProfile();
      setFeedback({ type: 'ok', text: res.message });
    } catch (err: any) {
      setFeedback({
        type: 'err',
        text: err?.message ?? 'Failed to switch plan.',
      });
    } finally {
      setSubscribing(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
      <div className="text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/25 bg-indigo-500/10 px-3.5 py-1 text-xs font-medium text-indigo-300">
          <Sparkles className="h-3.5 w-3.5" />
          Transparent Wallet-Backed Plans
        </span>
        <h1 className="mt-4 text-4xl font-bold tracking-tight text-white sm:text-5xl">
          Predictable pricing for{' '}
          <span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">
            every voice app
          </span>
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-slate-400">
          Start free with 10,000 characters/month, or top up your account
          wallet via an administrator to unlock Pro and Business tiers.
        </p>

        {user && (
          <div className="mt-6 inline-flex items-center gap-2.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 text-sm text-emerald-300">
            <Wallet className="h-4 w-4" />
            Wallet Balance:{' '}
            <strong className="text-white">
              ${(user.balance_cents / 100).toFixed(2)}
            </strong>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`mx-auto mt-8 max-w-2xl rounded-2xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              : 'border-red-500/30 bg-red-500/10 text-red-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {loading ? (
        <div className="mt-14 text-center text-slate-400">Loading plans...</div>
      ) : (
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {plans.map((p) => {
            const isCurrent = user?.plan_id === p.id;
            const isPro = p.id === 'pro';
            const priceUsd = p.priceMonthlyUsd ?? (p.priceMonthlyCents ?? 0) / 100;
            return (
              <div
                key={p.id}
                className={`relative flex flex-col rounded-3xl border p-8 transition ${
                  isPro
                    ? 'border-indigo-500/60 bg-gradient-to-b from-indigo-950/60 via-slate-900/90 to-slate-950 shadow-2xl shadow-indigo-500/15'
                    : 'border-white/[0.08] bg-slate-900/55 hover:border-white/15'
                }`}
              >
                {isPro && (
                  <span className="absolute -top-3.5 right-6 inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-indigo-500 to-cyan-500 px-3.5 py-1 text-xs font-semibold text-white shadow-lg">
                    <Zap className="h-3 w-3" />
                    Most Popular
                  </span>
                )}
                <h2 className="text-xl font-bold text-white">{p.name}</h2>
                <p className="mt-1 text-sm text-slate-400">{p.description}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="text-5xl font-extrabold tracking-tight text-white">
                    ${priceUsd}
                  </span>
                  <span className="text-sm text-slate-400">/ month</span>
                </div>

                <div className="my-6 h-px bg-white/[0.08]" />

                <ul className="flex-1 space-y-3.5 text-sm text-slate-300">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-indigo-500/15 text-indigo-400">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                <div className="mt-8">
                  {!user ? (
                    <Link
                      href="/register"
                      className={`block w-full rounded-xl py-3 text-center text-sm font-semibold transition ${
                        isPro
                          ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/25 hover:opacity-90'
                          : 'bg-white/10 text-white hover:bg-white/15'
                      }`}
                    >
                      Get Started
                    </Link>
                  ) : isCurrent ? (
                    <button
                      disabled
                      className="w-full rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-3 text-sm font-semibold text-emerald-300"
                    >
                      Current Plan
                    </button>
                  ) : (
                    <button
                      onClick={() => handleSubscribe(p.id)}
                      disabled={subscribing === p.id}
                      className={`w-full rounded-xl py-3 text-sm font-semibold transition ${
                        isPro
                          ? 'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-500/25 hover:opacity-90'
                          : 'bg-white/10 text-white hover:bg-white/15'
                      } disabled:opacity-50`}
                    >
                      {subscribing === p.id
                        ? 'Processing...'
                        : `Switch to ${p.name}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
