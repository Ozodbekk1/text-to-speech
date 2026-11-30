'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  AudioWaveform,
  CreditCard,
  KeyRound,
  LogOut,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useAuth } from '@/context/auth-context';

export function Navbar() {
  const pathname = usePathname();
  const { user, plan, logout } = useAuth();

  const navLink = (href: string, label: string, icon: React.ReactNode) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
          active
            ? 'bg-white/[0.09] text-white shadow-inner shadow-white/5 border border-white/15'
            : 'text-slate-400 hover:text-white hover:bg-white/[0.04]'
        }`}
      >
        {icon}
        {label}
      </Link>
    );
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#06080f]/75 backdrop-blur-2xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="group flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-500 to-cyan-400 text-white shadow-lg shadow-indigo-500/30 transition-transform group-hover:scale-105">
              <AudioWaveform className="h-5 w-5" />
            </div>
            <div className="flex flex-col">
              <span className="text-base font-bold tracking-tight text-white leading-none">
                Vox<span className="bg-gradient-to-r from-indigo-400 to-cyan-300 bg-clip-text text-transparent">Forge</span>
              </span>
              <span className="text-[10px] font-medium tracking-widest uppercase text-slate-500">
                Neural Voice
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {navLink('/', 'Studio', <AudioWaveform className="h-4 w-4 text-indigo-400" />)}
            {navLink('/pricing', 'Pricing', <CreditCard className="h-4 w-4 text-cyan-400" />)}
            {user &&
              navLink(
                '/dashboard',
                'API & Usage',
                <KeyRound className="h-4 w-4 text-violet-400" />,
              )}
            {user?.role === 'admin' &&
              navLink(
                '/admin',
                'Admin',
                <ShieldCheck className="h-4 w-4 text-amber-400" />,
              )}
          </nav>
        </div>

        <div className="flex items-center gap-3">
          {user ? (
            <>
              <Link
                href="/dashboard"
                className="hidden sm:flex items-center gap-2 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/15 transition"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>${(user.balance_cents / 100).toFixed(2)}</span>
                <span className="h-3 w-px bg-white/15" />
                <span className="uppercase tracking-wider text-indigo-300">
                  {plan?.name ?? user.plan_id}
                </span>
              </Link>
              <span className="hidden lg:inline text-xs text-slate-400">
                {user.email}
              </span>
              <button
                onClick={logout}
                className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.09] hover:text-white transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2.5">
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-slate-300 hover:text-white transition"
              >
                Sign in
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-indigo-500/25 hover:opacity-90 transition"
              >
                Get Started
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
