import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Plus, LogOut, Loader2, Building2 } from 'lucide-react';
import { api } from '../api.js';
import { useToast } from '../components/Toast.jsx';

const BIZ_TYPES = [
  ['library', 'Library'],
  ['hostel', 'Hostel'],
  ['coaching', 'Coaching'],
];

export default function SuperAdminDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const [libraries, setLibraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: '',
    owner_name: '',
    phone: '',
    email: '',
    password: '',
    total_seats: 30,
    business_types: ['library'],
    features: {
      multi_branch: false,
      reserve_non_reserve: false,
      whatsapp_automation: false,
      whatsapp_bulk_only: false,
      staff_enabled: false,
    },
  });

  const load = () => {
    api('/superadmin/libraries', { role: 'superadmin' })
      .then((r) => setLibraries(r.libraries || []))
      .catch((e) => toast.err(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const toggleBizType = (val) => {
    setForm((p) => {
      const exists = p.business_types.includes(val);
      if (exists && p.business_types.length === 1) return p; // at least 1 required
      return {
        ...p,
        business_types: exists ? p.business_types.filter((x) => x !== val) : [...p.business_types, val],
      };
    });
  };

  const setFeature = (k, v) =>
    setForm((p) => ({
      ...p,
      features: {
        ...p.features,
        [k]: v,
        ...(k === 'whatsapp_automation' && v ? { whatsapp_bulk_only: true } : {}),
      },
    }));

  const createOrg = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/superadmin/libraries', { method: 'POST', role: 'superadmin', body: form });
      toast.ok(`${form.name} registered successfully!`);
      setForm({
        name: '',
        owner_name: '',
        phone: '',
        email: '',
        password: '',
        total_seats: 30,
        business_types: ['library'],
        features: {
          multi_branch: false,
          reserve_non_reserve: false,
          whatsapp_automation: false,
          whatsapp_bulk_only: false,
          staff_enabled: false,
        },
      });
      load();
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleFlag = async (lib, key) => {
    const next = { ...lib.features, [key]: !lib.features[key] };
    if (key === 'whatsapp_automation' && next.whatsapp_automation) next.whatsapp_bulk_only = true;
    try {
      await api(`/superadmin/libraries/${lib._id}`, {
        method: 'PUT',
        role: 'superadmin',
        body: { features: next },
      });
      toast.ok(`Updated ${lib.name}`);
      load();
    } catch (err) {
      toast.err(err.message);
    }
  };

  const logout = () => {
    localStorage.removeItem('superadmin_token');
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-[#E6ECF5] pb-12">
      <header className="liquid-glass sticky top-0 z-20 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck size={20} className="text-emerald-400" />
            <h1 className="text-base font-extrabold">Super Admin — Client Onboarding</h1>
          </div>
          <button
            onClick={logout}
            className="flex items-center gap-1.5 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-bold text-rose-100"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 pt-6">
        <form onSubmit={createOrg} className="neu-card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-900">
            <Plus size={18} /> Register New Organization
          </h2>

          <div className="grid gap-3 sm:grid-cols-2">
            <input
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Organization Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Owner Name"
              value={form.owner_name}
              onChange={(e) => setForm({ ...form, owner_name: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <input
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Owner Phone (Login ID)"
              maxLength={10}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
              required
            />
            <input
              type="email"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Owner Email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <input
              type="password"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Initial Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
            <input
              type="number"
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Initial Seats/Beds"
              value={form.total_seats}
              onChange={(e) => setForm({ ...form, total_seats: e.target.value })}
            />
          </div>

          {/* 6. Multi-Select Business Types */}
          <div>
            <p className="mb-1.5 text-xs font-extrabold text-slate-600">
              6. Business Type (Multi-Select Allowed):
            </p>
            <div className="flex flex-wrap gap-2">
              {BIZ_TYPES.map(([val, lbl]) => {
                const active = form.business_types.includes(val);
                return (
                  <button
                    key={val}
                    type="button"
                    onClick={() => toggleBizType(val)}
                    className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                      active ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ['multi_branch', '1. Multi-Branch Feature'],
              ['reserve_non_reserve', '2. Reserve & Non-Reserve Seats'],
              ['whatsapp_automation', '3. Full WhatsApp Automation (Auto + Receipts + Bulk)'],
              ['whatsapp_bulk_only', '4. One-Tap Bulk WhatsApp Only'],
              ['staff_enabled', '5. Staff Management (RBAC)'],
            ].map(([key, label]) => (
              <label
                key={key}
                className="flex cursor-pointer items-center gap-2.5 rounded-xl bg-white p-3 text-xs font-bold text-slate-800 shadow-2xs"
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-slate-900"
                  checked={form.features[key]}
                  disabled={key === 'whatsapp_bulk_only' && form.features.whatsapp_automation}
                  onChange={(e) => setFeature(key, e.target.checked)}
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white shadow-md"
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            Create Organization
          </button>
        </form>

        <div className="space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-500">
            Registered Clients ({libraries.length})
          </h2>
          {loading ? (
            <Loader2 className="animate-spin text-slate-600" />
          ) : (
            libraries.map((lib) => (
              <div key={lib._id} className="rounded-2xl bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex flex-wrap items-center gap-1.5 text-base font-extrabold text-slate-900">
                      <Building2 size={16} className="text-indigo-600" />
                      {lib.name}
                      {(lib.business_types || [lib.business_type]).map((t) => (
                        <span key={t} className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] uppercase text-indigo-700">
                          {t}
                        </span>
                      ))}
                    </p>
                    <p className="text-xs text-slate-500">
                      Owner: {lib.owner_name} • {lib.phone} • {lib.branch_count} branch(es)
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {[
                    ['multi_branch', 'Multi-Branch'],
                    ['reserve_non_reserve', 'Reserve/Non-Reserve'],
                    ['whatsapp_automation', 'WA Full Auto'],
                    ['whatsapp_bulk_only', 'WA Bulk Button'],
                    ['staff_enabled', 'Staff RBAC'],
                  ].map(([k, lbl]) => (
                    <button
                      key={k}
                      onClick={() => toggleFlag(lib, k)}
                      className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                        lib.features?.[k]
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-400'
                      }`}
                    >
                      {lib.features?.[k] ? '✓ ' : '+ '}
                      {lbl}
                    </button>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
