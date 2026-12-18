import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Loader2,
  ShieldCheck,
  BookOpen,
  Eye,
  EyeOff,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  AlertCircle,
  LayoutGrid,
  Building2,
  IndianRupee,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

const PREVIEW_SEATS = [
  {
    num: '01',
    status: 'Full',
    dot: 'bg-emerald-400',
    bars: ['bg-emerald-500', 'bg-emerald-500', 'bg-emerald-500', 'bg-emerald-500'],
  },
  {
    num: '02',
    status: '6h free',
    dot: 'bg-amber-400',
    bars: ['bg-emerald-500', 'bg-amber-400', 'bg-amber-400', 'bg-slate-700/80'],
  },
  {
    num: '03',
    status: 'Due',
    dot: 'bg-rose-400',
    bars: ['bg-rose-500', 'bg-rose-500', 'bg-slate-700/80', 'bg-slate-700/80'],
  },
  {
    num: '04',
    status: 'Demo',
    dot: 'bg-sky-400',
    bars: ['bg-sky-400', 'bg-sky-400', 'bg-slate-700/80', 'bg-slate-700/80'],
  },
  {
    num: '05',
    status: 'Free',
    dot: 'bg-slate-500',
    bars: ['bg-slate-700/80', 'bg-slate-700/80', 'bg-slate-700/80', 'bg-slate-700/80'],
  },
  {
    num: '06',
    status: 'Full',
    dot: 'bg-emerald-400',
    bars: ['bg-emerald-500', 'bg-emerald-500', 'bg-emerald-500', 'bg-emerald-500'],
  },
];

const HIGHLIGHTS = [
  { icon: LayoutGrid, label: '24-hour shift map' },
  { icon: Building2, label: 'Multi-branch control' },
  { icon: IndianRupee, label: 'Fee & renewal ledger' },
];

export default function Login() {
  const navigate = useNavigate();
  const { hydrate } = useAuth();
  const [mode, setMode] = useState('tenant'); // 'tenant' | 'superadmin'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const isSuperAdmin = mode === 'superadmin';

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    setMode(nextMode);
    setErr('');
  };

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (isSuperAdmin) {
        const res = await api('/auth/superadmin/login', {
          method: 'POST',
          body: { email: identifier, password },
        });
        localStorage.setItem('superadmin_token', res.token);
        navigate('/super-admin');
      } else {
        const res = await api('/auth/login', {
          method: 'POST',
          body: { identifier, password },
        });
        localStorage.setItem('tenant_token', res.token);
        await hydrate();
        navigate('/');
      }
    } catch (error) {
      setErr(error.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen bg-[#F8FAFC] lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left Brand & Live Product Preview Panel (Desktop) */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[#0F172A] p-10 text-white lg:flex xl:p-14">
        {/* Subtle architectural dot grid + ambient top edge light */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            backgroundImage: 'radial-gradient(rgba(148, 163, 184, 0.2) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-28 -left-24 h-80 w-80 rounded-full bg-emerald-500/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -bottom-24 h-72 w-72 rounded-full bg-sky-500/10 blur-3xl"
        />

        {/* Brand Top Bar */}
        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white shadow-xs">
              <BookOpen size={19} strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[15px] font-semibold tracking-tight text-white">ReadFlix Pro</p>
              <p className="text-[11px] text-slate-400">Multi-Space Management</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/25 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Live Workspace
          </span>
        </div>

        {/* Center Pitch + Mini Seat Map Preview */}
        <div className="relative z-10 my-10 max-w-lg space-y-8">
          <div>
            <h2 className="text-3xl font-semibold leading-tight tracking-tight text-white xl:text-[34px]">
              Every seat, shift, and renewal in one calm workspace.
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              Built for reading libraries, hostels, and coaching centres to manage occupancy, track
              due fees, and run multi-branch operations without spreadsheets.
            </p>
          </div>

          {/* Crisp Mini Product Mockup Card */}
          <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 shadow-2xl shadow-black/40 backdrop-blur-sm">
            <div className="mb-3 flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <p className="text-xs font-semibold text-white">Reading Hall · Main Branch</p>
                <p className="text-[10px] text-slate-400">Live 24-hour slot overview</p>
              </div>
              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[10px] font-medium text-slate-300 tabular-nums">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                83% occupied
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {PREVIEW_SEATS.map((s) => (
                <div
                  key={s.num}
                  className="rounded-xl border border-white/10 bg-slate-800/60 p-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-100 tabular-nums">
                      #{s.num}
                    </span>
                    <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} />
                  </div>
                  <div className="mt-2 flex h-1 gap-[2px] overflow-hidden rounded-full">
                    {s.bars.map((cls, i) => (
                      <span key={i} className={`flex-1 ${cls}`} />
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-400">{s.status}</p>
                </div>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-white/10 pt-3">
              {HIGHLIGHTS.map(({ icon: Icon, label }) => (
                <span
                  key={label}
                  className="flex items-center gap-1.5 text-[11px] font-medium text-slate-300"
                >
                  <Icon size={12} className="text-slate-400" />
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Spaces Tagline */}
        <div className="relative z-10 flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-400">
          <span>Libraries · Hostels · Coaching Centres</span>
          <span className="text-slate-500">Role-based access</span>
        </div>
      </aside>

      {/* Right Sign-In Form Panel */}
      <main className="relative flex flex-col justify-center px-5 py-10 sm:px-8 lg:px-12 xl:px-16">
        <div className="mx-auto w-full max-w-sm">
          {/* Mobile Brand Header (hidden on desktop where left panel shows) */}
          <div className="mb-7 flex items-center justify-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white shadow-sm">
              <BookOpen size={19} strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-base font-semibold tracking-tight text-slate-900">ReadFlix Pro</p>
              <p className="text-[11px] text-slate-500">Libraries · Hostels · Coaching</p>
            </div>
          </div>

          {/* Card container (elevated on mobile, clean open surface on desktop) */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-7 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            {/* Heading */}
            <div className="mb-6">
              <div
                className={`mb-3 inline-flex h-10 w-10 items-center justify-center rounded-xl border transition-colors ${
                  isSuperAdmin
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border-slate-200 bg-white text-slate-900 shadow-xs'
                }`}
              >
                {isSuperAdmin ? <ShieldCheck size={19} /> : <BookOpen size={19} />}
              </div>

              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                {isSuperAdmin ? 'Super Admin Access' : 'Welcome back'}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                {isSuperAdmin
                  ? 'Sign in to onboard organizations and manage feature flags.'
                  : 'Sign in with your owner or staff credentials to open your workspace.'}
              </p>
            </div>

            {/* Segmented Mode Toggle */}
            <div
              role="tablist"
              aria-label="Login role"
              className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-slate-200/80 bg-slate-100/90 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!isSuperAdmin}
                onClick={() => switchMode('tenant')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  !isSuperAdmin
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen size={13} />
                Owner / Staff
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isSuperAdmin}
                onClick={() => switchMode('superadmin')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-medium transition ${
                  isSuperAdmin
                    ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldCheck size={13} />
                Super Admin
              </button>
            </div>

            {/* Form */}
            <form onSubmit={submit} className="space-y-4">
              <div>
                <label
                  htmlFor="login-identifier"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  {isSuperAdmin ? 'Super Admin Email' : 'Phone Number or Email'}
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">
                    {isSuperAdmin ? <Mail size={15} /> : <Phone size={15} />}
                  </span>
                  <input
                    id="login-identifier"
                    type={isSuperAdmin ? 'email' : 'text'}
                    autoComplete={isSuperAdmin ? 'email' : 'username'}
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-3.5 pl-9 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5"
                    placeholder={isSuperAdmin ? 'admin@readflix.in' : '10-digit phone or email'}
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      if (err) setErr('');
                    }}
                    required
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="login-password"
                  className="mb-1.5 block text-xs font-medium text-slate-700"
                >
                  Password
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400">
                    <Lock size={15} />
                  </span>
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-4 focus:ring-slate-900/5"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (err) setErr('');
                    }}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>

              {err && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700"
                >
                  <AlertCircle size={15} className="mt-0.5 shrink-0 text-rose-600" />
                  <span>{err}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="group mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-medium text-white shadow-sm transition hover:bg-slate-800 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    {isSuperAdmin ? 'Sign in to Admin Panel' : 'Sign in to Workspace'}
                    <ArrowRight
                      size={15}
                      className="transition-transform group-hover:translate-x-0.5"
                    />
                  </>
                )}
              </button>
            </form>

            {/* Footer Note */}
            <div className="mt-6 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <Lock size={11} />
              <span>Protected session · Contact your owner for staff resets</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}