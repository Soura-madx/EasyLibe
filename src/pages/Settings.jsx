import { useEffect, useState } from 'react';
import { QrCode, RefreshCw, Plus, Trash2, Building2, Save, Loader2, Lock } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';

export default function Settings() {
  const { user, library, setLibrary, branches, setBranches, activeBranchId } = useAuth();
  const toast = useToast();
  const activeBranch = branches.find((b) => b._id === activeBranchId);

  const [wa, setWa] = useState(null);
  const [saving, setSaving] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchSeats, setBranchSeats] = useState(30);
  const [totalSeats, setTotalSeats] = useState(activeBranch?.total_seats || 30);

  const [form, setForm] = useState({
    name: library?.name || '',
    upi_id: library?.upi_id || '',
    registration_fee: library?.registration_fee ?? 0,
    demo_enabled: library?.demo_enabled ?? true,
    demo_days: library?.demo_days ?? 2,
    late_fee_grace_days: library?.late_fee_grace_days ?? 5,
    late_fee_amount: library?.late_fee_amount ?? 100,
    reminder_time: library?.reminder_time || '09:30',
    auto_receipt_wa: library?.auto_receipt_wa ?? true,
    slot_plans: library?.slot_plans?.length
      ? library.slot_plans
      : [{ hours: 6, monthly_fee: 600, non_reserved_fee: 450 }],
    offers: library?.offers || [],
  });

  const [cred, setCred] = useState({
    phone: library?.phone || '',
    email: library?.email || '',
    old_password: '',
    new_password: '',
  });
  const [credBusy, setCredBusy] = useState(false);

  useEffect(() => {
    if (activeBranch?.total_seats) setTotalSeats(activeBranch.total_seats);
  }, [activeBranch]);

  const waEnabled = library?.features?.whatsapp_automation || library?.features?.whatsapp_bulk_only;
  const loadWa = () => {
    if (!waEnabled) return;
    api('/whatsapp/status').then(setWa).catch(() => {});
  };
  useEffect(loadWa, [waEnabled]);

  const connectWa = async () => {
    const r = await api('/whatsapp/connect', { method: 'POST', body: { fresh: true } });
    setWa(r);
    setTimeout(loadWa, 3500);
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api('/library/settings', { method: 'PUT', body: form });
      setLibrary(res.library);
      toast.ok('Settings saved!');
    } catch (err) {
      toast.err(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateTotalSeats = async () => {
    try {
      const res = await api('/seats/total', {
        method: 'PUT',
        body: { branch_id: activeBranchId, total_seats: Number(totalSeats) },
      });
      setBranches(branches.map((b) => (b._id === activeBranchId ? { ...b, total_seats: res.total_seats } : b)));
      toast.ok(`Total seats updated to ${res.total_seats}!`);
    } catch (err) {
      toast.err(err.message);
    }
  };

  const updateCredentials = async (e) => {
    e.preventDefault();
    setCredBusy(true);
    try {
      const res = await api('/library/credentials', { method: 'PUT', body: cred });
      setLibrary(res.library);
      setCred((p) => ({ ...p, old_password: '', new_password: '' }));
      toast.ok(res.message || 'Login details updated!');
    } catch (err) {
      toast.err(err.message);
    } finally {
      setCredBusy(false);
    }
  };

  const addBranch = async (e) => {
    e.preventDefault();
    try {
      const res = await api('/branches', {
        method: 'POST',
        body: { name: branchName, total_seats: Number(branchSeats) },
      });
      setBranches([...branches, res.branch]);
      setBranchName('');
      toast.ok(`Branch "${res.branch.name}" created!`);
    } catch (err) {
      toast.err(err.message);
    }
  };

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        {/* WhatsApp QR Section */}
        {waEnabled && (
          <section className="neu-card space-y-3 p-5">
            <div className="flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-base font-extrabold">
                <QrCode size={18} /> WhatsApp Session (Zero-Cost Baileys)
              </h2>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-bold capitalize text-slate-700">
                {wa?.status || 'disconnected'} {wa?.phone ? `(${wa.phone})` : ''}
              </span>
            </div>
            {wa?.error && <p className="text-xs font-bold text-rose-600">{wa.error}</p>}
            <div className="flex gap-2">
              <button onClick={connectWa} className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-bold text-white">
                Generate WhatsApp QR
              </button>
              <button onClick={loadWa} className="flex items-center gap-1 rounded-xl bg-white px-4 py-2 text-xs font-bold text-slate-700">
                <RefreshCw size={13} /> Refresh Status
              </button>
            </div>
            {wa?.qr && (
              <div className="inline-block rounded-2xl bg-white p-3 shadow-sm">
                <img src={wa.qr} alt="WhatsApp QR" className="h-52 w-52" />
              </div>
            )}
          </section>
        )}

        {/* Main Owner Settings Form */}
        <form onSubmit={saveSettings} className="neu-card space-y-5 p-5">
          <h2 className="text-base font-extrabold">Library Profile, UPI, Late Fee &amp; Demo</h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="text-xs font-bold text-slate-600">1. Library Name</label>
              <input
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">2. UPI ID (for reminders)</label>
              <input
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="yourname@upi"
                value={form.upi_id}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Registration Fee (₹)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                value={form.registration_fee}
                onChange={(e) => setForm({ ...form, registration_fee: Number(e.target.value) })}
              />
            </div>
          </div>

          {/* Late Fee Rule & Demo */}
          <div className="grid gap-3 sm:grid-cols-4">
            <div>
              <label className="text-xs font-bold text-slate-600">Late Fee Grace (Days)</label>
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                value={form.late_fee_grace_days}
                onChange={(e) => setForm({ ...form, late_fee_grace_days: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Late Fee Amount (₹)</label>
              <input
                type="number"
                min={0}
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                value={form.late_fee_amount}
                onChange={(e) => setForm({ ...form, late_fee_amount: Number(e.target.value) })}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Demo Days</label>
              <input
                type="number"
                min={1}
                max={30}
                className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                value={form.demo_days}
                onChange={(e) => setForm({ ...form, demo_days: Number(e.target.value) })}
              />
            </div>
            {library?.features?.whatsapp_automation && (
              <div>
                <label className="text-xs font-bold text-slate-600">Daily Reminder (IST)</label>
                <input
                  type="time"
                  className="mt-1 w-full rounded-xl bg-white px-3 py-2 text-sm font-bold"
                  value={form.reminder_time}
                  onChange={(e) => setForm({ ...form, reminder_time: e.target.value })}
                />
              </div>
            )}
          </div>

          {/* 4. Slot Plans */}
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">4. Slot Plans (Ghante &amp; Monthly Fee)</h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    slot_plans: [...form.slot_plans, { hours: 6, monthly_fee: 600, non_reserved_fee: 450 }],
                  })
                }
                className="flex items-center gap-1 rounded-xl bg-white px-3 py-1 text-xs font-bold text-indigo-700"
              >
                <Plus size={13} /> Add Slot
              </button>
            </div>
            {form.slot_plans.map((p, idx) => (
              <div key={idx} className="grid grid-cols-4 items-center gap-2">
                <input
                  type="number"
                  className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold"
                  placeholder="Hours"
                  value={p.hours}
                  onChange={(e) => {
                    const next = [...form.slot_plans];
                    next[idx] = { ...p, hours: Number(e.target.value) };
                    setForm({ ...form, slot_plans: next });
                  }}
                />
                <input
                  type="number"
                  className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold"
                  placeholder="Reserved ₹"
                  value={p.monthly_fee}
                  onChange={(e) => {
                    const next = [...form.slot_plans];
                    next[idx] = { ...p, monthly_fee: Number(e.target.value) };
                    setForm({ ...form, slot_plans: next });
                  }}
                />
                <input
                  type="number"
                  className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold"
                  placeholder="Non-Res ₹"
                  value={p.non_reserved_fee}
                  onChange={(e) => {
                    const next = [...form.slot_plans];
                    next[idx] = { ...p, non_reserved_fee: Number(e.target.value) };
                    setForm({ ...form, slot_plans: next });
                  }}
                />
                <button
                  type="button"
                  onClick={() => setForm({ ...form, slot_plans: form.slot_plans.filter((_, i) => i !== idx) })}
                  className="justify-self-end rounded-xl bg-rose-50 p-2 text-rose-600"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          {/* 5. Offers */}
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold">5. Offers &amp; Discounts</h3>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    offers: [
                      ...form.offers,
                      { label: '3 Month Offer', type: 'percent', value: 10, hours: 0, min_months: 3, new_only: false },
                    ],
                  })
                }
                className="flex items-center gap-1 rounded-xl bg-white px-3 py-1 text-xs font-bold text-indigo-700"
              >
                <Plus size={13} /> Add Offer
              </button>
            </div>
            {form.offers.map((o, idx) => (
              <div key={idx} className="space-y-2 rounded-2xl bg-white p-3">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <input
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                    placeholder="Offer Name"
                    value={o.label}
                    onChange={(e) => {
                      const next = [...form.offers];
                      next[idx] = { ...o, label: e.target.value };
                      setForm({ ...form, offers: next });
                    }}
                  />
                  <select
                    className="rounded-xl border border-slate-200 px-2 py-1.5 text-xs font-bold"
                    value={o.type}
                    onChange={(e) => {
                      const next = [...form.offers];
                      next[idx] = { ...o, type: e.target.value };
                      setForm({ ...form, offers: next });
                    }}
                  >
                    <option value="percent">% Off</option>
                    <option value="flat">Rs Off</option>
                    <option value="fixed">Fixed Price</option>
                  </select>
                  <input
                    type="number"
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-bold"
                    placeholder="Value"
                    value={o.value}
                    onChange={(e) => {
                      const next = [...form.offers];
                      next[idx] = { ...o, value: Number(e.target.value) };
                      setForm({ ...form, offers: next });
                    }}
                  />
                  <input
                    type="number"
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                    placeholder="Slot hrs (0=sab)"
                    value={o.hours}
                    onChange={(e) => {
                      const next = [...form.offers];
                      next[idx] = { ...o, hours: Number(e.target.value) };
                      setForm({ ...form, offers: next });
                    }}
                  />
                  <input
                    type="number"
                    min={1}
                    className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs"
                    placeholder="Min months"
                    value={o.min_months}
                    onChange={(e) => {
                      const next = [...form.offers];
                      next[idx] = { ...o, min_months: Number(e.target.value) };
                      setForm({ ...form, offers: next });
                    }}
                  />
                </div>
                <div className="flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold text-slate-600">
                    <input
                      type="checkbox"
                      checked={o.new_only}
                      onChange={(e) => {
                        const next = [...form.offers];
                        next[idx] = { ...o, new_only: e.target.checked };
                        setForm({ ...form, offers: next });
                      }}
                    />
                    Sirf naye registration par
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, offers: form.offers.filter((_, i) => i !== idx) })}
                    className="text-xs font-bold text-rose-600"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save All Settings
          </button>
        </form>

        {/* 3. Increase or Decrease Total Seats */}
        <section className="neu-card flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h3 className="text-sm font-extrabold">3. Total Seats (Increase / Decrease)</h3>
            <p className="text-xs text-slate-500">Current branch: {activeBranch?.name || 'Main Branch'}</p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={500}
              className="w-24 rounded-xl bg-white px-3 py-2 text-sm font-bold"
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
            />
            <button onClick={updateTotalSeats} className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white">
              Update Total Seats
            </button>
          </div>
        </section>

        {/* 6. Owner Login Credentials Change */}
        {user?.role === 'owner' && (
          <form onSubmit={updateCredentials} className="neu-card space-y-3 p-5">
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <Lock size={17} /> 6. Change Owner Login Details &amp; Password
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="Login Phone (10 digits)"
                maxLength={10}
                value={cred.phone}
                onChange={(e) => setCred({ ...cred, phone: e.target.value.replace(/\D/g, '') })}
              />
              <input
                type="email"
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="Owner Email"
                value={cred.email}
                onChange={(e) => setCred({ ...cred, email: e.target.value })}
              />
              <input
                type="password"
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="Current / Old Password *"
                value={cred.old_password}
                onChange={(e) => setCred({ ...cred, old_password: e.target.value })}
                required
              />
              <input
                type="password"
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="New Password (optional)"
                value={cred.new_password}
                onChange={(e) => setCred({ ...cred, new_password: e.target.value })}
              />
            </div>
            <button
              type="submit"
              disabled={credBusy}
              className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-bold text-white"
            >
              {credBusy && <Loader2 size={13} className="animate-spin" />}
              Update Login Details
            </button>
          </form>
        )}

        {/* Multi-Branch Creator */}
        {user?.role === 'owner' && library?.features?.multi_branch && (
          <form onSubmit={addBranch} className="neu-card space-y-3 p-5">
            <h3 className="flex items-center gap-2 text-base font-extrabold">
              <Building2 size={18} /> Add New Branch
            </h3>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="Branch Name"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                required
              />
              <input
                type="number"
                className="rounded-xl bg-white px-3 py-2 text-sm"
                placeholder="Initial Seats"
                value={branchSeats}
                onChange={(e) => setBranchSeats(e.target.value)}
              />
              <button type="submit" className="rounded-xl bg-slate-900 py-2 text-sm font-bold text-white">
                + Create Branch
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
