import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, ShieldCheck, BookOpen } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function Login() {
  const navigate = useNavigate();
  const { hydrate } = useAuth();
  const [mode, setMode] = useState('tenant'); // 'tenant' | 'superadmin'
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (mode === 'superadmin') {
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
    <div className="flex min-h-screen items-center justify-center bg-[#0B1120] p-4">
      <div className="w-full max-w-md rounded-3xl border border-white/10 bg-white/95 p-6 shadow-2xl">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-900 text-white">
            {mode === 'superadmin' ? <ShieldCheck size={22} /> : <BookOpen size={22} />}
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">ReadFlix Pro</h1>
            <p className="text-xs font-semibold text-slate-500">
              {mode === 'superadmin' ? 'Super Admin Control Panel' : 'Owner & Staff Login'}
            </p>
          </div>
        </div>

        <div className="mb-4 grid grid-cols-2 gap-1.5 rounded-2xl bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setMode('tenant')}
            className={`rounded-xl py-2 text-xs font-bold ${
              mode === 'tenant' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Owner / Staff
          </button>
          <button
            type="button"
            onClick={() => setMode('superadmin')}
            className={`rounded-xl py-2 text-xs font-bold ${
              mode === 'superadmin' ? 'bg-slate-900 text-white' : 'text-slate-600'
            }`}
          >
            Super Admin
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3.5">
          <div>
            <label className="text-xs font-bold text-slate-600">
              {mode === 'superadmin' ? 'Super Admin Email' : 'Phone or Email'}
            </label>
            <input
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              placeholder={mode === 'superadmin' ? 'admin@readflix.in' : '10-digit phone or email'}
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600">Password</label>
            <input
              type="password"
              className="mt-1 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none focus:border-slate-900"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {err && <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">{err}</p>}

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-lg disabled:opacity-60"
          >
            {busy && <Loader2 size={16} className="animate-spin" />}
            Sign In
          </button>
        </form>
      </div>
    </div>
  );
}
