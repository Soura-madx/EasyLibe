



import { useCallback, useEffect, useState } from 'react';
import {
  QrCode,
  RefreshCw,
  Plus,
  Trash2,
  Building2,
  Save,
  Loader2,
  Lock,
  Eye,
  EyeOff,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';
import { spaceLabels } from '../utils.js';

const WA_STATUS_META = {
  connected: {
    label: 'Connected',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  qr: {
    label: 'Scan QR Code',
    badge: 'border-amber-200 bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
  },
  connecting: {
    label: 'Connecting...',
    badge: 'border-sky-200 bg-sky-50 text-sky-700',
    dot: 'bg-sky-500 animate-pulse',
  },
  disconnected: {
    label: 'Not Connected',
    badge: 'border-slate-200 bg-slate-50 text-slate-600',
    dot: 'bg-slate-400',
  },
};


function compressQrFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const maxDim = 650;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

export default function Settings() {
  const { user, library, setLibrary, branches, setBranches, activeBranchId } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const activeBranch = branches.find((b) => b._id === activeBranchId);

  const hasReserveNonReserve = Boolean(library?.features?.reserve_non_reserve);
  const hasWaAuto = Boolean(library?.features?.whatsapp_automation);
  const waEnabled = Boolean(hasWaAuto || library?.features?.whatsapp_bulk_only);

  const [wa, setWa] = useState(null);
  const [waBusy, setWaBusy] = useState(false);
  const [waRefreshing, setWaRefreshing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [seatsBusy, setSeatsBusy] = useState(false);
  const [branchBusy, setBranchBusy] = useState(false);
  const [branchName, setBranchName] = useState('');
  const [branchSeats, setBranchSeats] = useState(30);
  const [totalSeats, setTotalSeats] = useState(activeBranch?.total_seats || 30);

  const [form, setForm] = useState({
    name: library?.name || '',
    upi_id: library?.upi_id || '',
    payment_qr: library?.payment_qr || '',
    registration_fee: library?.registration_fee ?? 0,
    demo_enabled: library?.demo_enabled ?? true,
    demo_days: library?.demo_days ?? 2,
    late_fee_grace_days: library?.late_fee_grace_days ?? 5,
    late_fee_amount: library?.late_fee_amount ?? 100,
    reminder_time: library?.reminder_time || '09:30',
    auto_receipt_wa: library?.auto_receipt_wa ?? true,
    slot_plans: library?.slot_plans?.length
      ? library.slot_plans
      : [{ hours: 6, monthly_fee: 600, non_reserved_fee: 0 }],
    offers: library?.offers || [],
  });

  const [cred, setCred] = useState({
    phone: library?.phone || '',
    email: library?.email || '',
    old_password: '',
    new_password: '',
  });
  const [credBusy, setCredBusy] = useState(false);
  const [showOldPw, setShowOldPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  useEffect(() => {
    if (activeBranch?.total_seats) setTotalSeats(activeBranch.total_seats);
  }, [activeBranch]);

  const loadWa = useCallback(
    async (showSpinner = false) => {
      if (!waEnabled) return;
      if (showSpinner) setWaRefreshing(true);
      try {
        const res = await api('/whatsapp/status');
        setWa(res);
      } catch {
        // Keep status check quiet for the owner
      } finally {
        if (showSpinner) setWaRefreshing(false);
      }
    },
    [waEnabled]
  );

  useEffect(() => {
    loadWa(false);
  }, [loadWa]);

  // Auto-poll while waiting for QR generation or scan
  useEffect(() => {
    if (!waEnabled) return undefined;
    if (wa?.status !== 'connecting' && wa?.status !== 'qr') return undefined;
    const timer = setInterval(() => loadWa(false), 3000);
    return () => clearInterval(timer);
  }, [waEnabled, wa?.status, loadWa]);

  const connectWa = async () => {
    setWaBusy(true);
    try {
      const r = await api('/whatsapp/connect', { method: 'POST', body: { fresh: true } });
      setWa(r);
      setTimeout(() => loadWa(false), 2500);
    } catch {
      toast.err('Could not generate QR right now. Please try again in a moment.');
    } finally {
      setWaBusy(false);
    }
  };

  const updateSlotPlan = (idx, field, rawVal) => {
    const val = rawVal === '' ? '' : Number(rawVal);
    setForm((prev) => ({
      ...prev,
      slot_plans: prev.slot_plans.map((p, i) => (i === idx ? { ...p, [field]: val } : p)),
    }));
  };

  const addSlotPlan = () => {
    setForm((prev) => ({
      ...prev,
      slot_plans: [
        ...prev.slot_plans,
        hasReserveNonReserve
          ? { hours: 6, monthly_fee: 600, non_reserved_fee: 450 }
          : { hours: 6, monthly_fee: 600, non_reserved_fee: 0 },
      ],
    }));
  };

  const removeSlotPlan = (idx) => {
    setForm((prev) => {
      if (prev.slot_plans.length <= 1) return prev;
      return { ...prev, slot_plans: prev.slot_plans.filter((_, i) => i !== idx) };
    });
  };

  const updateOffer = (idx, field, value) => {
    setForm((prev) => ({
      ...prev,
      offers: prev.offers.map((o, i) => (i === idx ? { ...o, [field]: value } : o)),
    }));
  };

  const saveSettings = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        registration_fee: Number(form.registration_fee) || 0,
        demo_days: Math.min(30, Math.max(1, Number(form.demo_days) || 1)),
        late_fee_grace_days: Math.max(0, Number(form.late_fee_grace_days) || 0),
        late_fee_amount: Math.max(0, Number(form.late_fee_amount) || 0),
        slot_plans: form.slot_plans.map((p) => ({
          hours: Math.max(1, Math.min(24, Number(p.hours) || 1)),
          monthly_fee: Math.max(0, Number(p.monthly_fee) || 0),
          non_reserved_fee: Math.max(0, Number(p.non_reserved_fee) || 0),
        })),
        offers: form.offers.map((o) => ({
          ...o,
          value: Number(o.value) || 0,
          hours: Number(o.hours) || 0,
          min_months: Math.max(1, Number(o.min_months) || 1),
        })),
      };

      const res = await api('/library/settings', { method: 'PUT', body: payload });
      setLibrary(res.library);
      setForm((prev) => ({
        ...prev,
        registration_fee: res.library?.registration_fee ?? payload.registration_fee,
        demo_days: res.library?.demo_days ?? payload.demo_days,
        late_fee_grace_days: res.library?.late_fee_grace_days ?? payload.late_fee_grace_days,
        late_fee_amount: res.library?.late_fee_amount ?? payload.late_fee_amount,
        slot_plans: res.library?.slot_plans?.length ? res.library.slot_plans : payload.slot_plans,
        offers: res.library?.offers ?? payload.offers,
      }));
      toast.ok('Settings saved successfully.');
    } catch (err) {
      toast.err(err.message);
    } finally {
      setSaving(false);
    }
  };

  const updateTotalSeats = async () => {
    const nextTotal = Number(totalSeats);
    if (!Number.isFinite(nextTotal) || nextTotal < 1 || nextTotal > 500) {
      toast.err(`Enter a valid count between 1 and 500 ${labels.units.toLowerCase()}.`);
      return;
    }
    setSeatsBusy(true);
    try {
      const res = await api('/seats/total', {
        method: 'PUT',
        body: { branch_id: activeBranchId, total_seats: nextTotal },
      });
      setBranches(
        branches.map((b) =>
          b._id === activeBranchId ? { ...b, total_seats: res.total_seats } : b
        )
      );
      setTotalSeats(res.total_seats);
      toast.ok(`Total ${labels.units.toLowerCase()} updated to ${res.total_seats}.`);
    } catch (err) {
      toast.err(err.message);
    } finally {
      setSeatsBusy(false);
    }
  };

  const updateCredentials = async (e) => {
    e.preventDefault();
    setCredBusy(true);
    try {
      const res = await api('/library/credentials', { method: 'PUT', body: cred });
      setLibrary(res.library);
      setCred((p) => ({ ...p, old_password: '', new_password: '' }));
      toast.ok(res.message || 'Login details updated.');
    } catch (err) {
      toast.err(err.message);
    } finally {
      setCredBusy(false);
    }
  };

  const addBranch = async (e) => {
    e.preventDefault();
    setBranchBusy(true);
    try {
      const res = await api('/branches', {
        method: 'POST',
        body: { name: branchName.trim(), total_seats: Number(branchSeats) || 30 },
      });
      setBranches([...branches, res.branch]);
      setBranchName('');
      toast.ok(`Branch "${res.branch.name}" created.`);
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBranchBusy(false);
    }
  };

  const waMeta = WA_STATUS_META[wa?.status] || WA_STATUS_META.disconnected;

  const cardCls =
    'rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]';
  const inputCls =
    'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';
  const labelCls = 'mb-1.5 block text-xs font-medium text-slate-600';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Page Title */}
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">Settings</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Manage WhatsApp linking, {labels.org.toLowerCase()} rules, slot rates, offers, and
            account security
          </p>
        </div>

        {/* WhatsApp Connection Card (Owner-friendly, no technical error text) */}
        {waEnabled && (
          <section className={`${cardCls} space-y-4`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <QrCode size={18} />
                </span>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">WhatsApp Connection</h3>
                  <p className="text-xs text-slate-500">
                    Link your WhatsApp number to send fee receipts and renewal reminders
                  </p>
                </div>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${waMeta.badge}`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${waMeta.dot}`} />
                {waMeta.label}
                {wa?.phone ? ` · ${wa.phone}` : ''}
              </span>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={connectWa}
                disabled={waBusy}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-medium text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
              >
                {waBusy ? <Loader2 size={13} className="animate-spin" /> : <QrCode size={13} />}
                Generate WhatsApp QR
              </button>
              <button
                type="button"
                onClick={() => loadWa(true)}
                disabled={waRefreshing}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
              >
                <RefreshCw size={13} className={waRefreshing ? 'animate-spin' : ''} />
                Refresh Status
              </button>
            </div>

            {wa?.qr && (
              <div className="inline-flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="rounded-lg border border-slate-200 bg-white p-2">
                  <img src={wa.qr} alt="WhatsApp QR Code" className="h-48 w-48" />
                </div>
                <p className="mt-2.5 max-w-[220px] text-center text-[11px] leading-relaxed text-slate-500">
                  Open WhatsApp → <b>Linked Devices</b> → <b>Link a Device</b> and scan this code.
                </p>
              </div>
            )}
          </section>
        )}

        {/* Main Profile, Fee Rules, Slot Plans & Offers Form */}
        <form onSubmit={saveSettings} className={`${cardCls} space-y-6`}>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              {labels.org} Profile, UPI, Late Fee &amp; Demo
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Basic details and rules applied across new admissions and renewal reminders
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className={labelCls}>{labels.org} Name</label>
              <input
                className={`${inputCls} font-medium`}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div>
              <label className={labelCls}>UPI ID (for reminders)</label>
              <input
                className={inputCls}
                placeholder="yourname@upi"
                value={form.upi_id}
                onChange={(e) => setForm({ ...form, upi_id: e.target.value })}
              />
            </div>
            <div>
              <label className={labelCls}>Registration Fee (₹)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-medium tabular-nums`}
                value={form.registration_fee}
                onChange={(e) =>
                  setForm({
                    ...form,
                    registration_fee: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-slate-800">Payment QR Code (Optional)</p>
                <p className="text-[11px] text-slate-500">
                  Upload your PhonePe / Paytm / BharatPe QR — auto-attached to WhatsApp reminders
                </p>
              </div>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const dataUrl = await compressQrFile(file);
                    setForm((p) => ({ ...p, payment_qr: dataUrl }));
                  } catch (err) {
                    toast.err(err.message || 'Could not process QR image');
                  }
                }}
                className="text-xs text-slate-600 file:mr-2.5 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-white hover:file:bg-slate-800"
              />
            </div>
            {form.payment_qr && (
              <div className="flex items-start gap-3 pt-1">
                <img
                  src={form.payment_qr}
                  alt="Payment QR Preview"
                  className="h-32 w-32 rounded-lg border border-slate-200 bg-white object-contain p-1"
                />
                <button
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, payment_qr: '' }))}
                  className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-100"
                >
                  Remove QR
                </button>
              </div>
            )}
          </div>

          <div className={`grid gap-4 sm:grid-cols-2 ${hasWaAuto ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            <div>
              <label className={labelCls}>Late Fee Grace (Days)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-medium tabular-nums`}
                value={form.late_fee_grace_days}
                onChange={(e) =>
                  setForm({
                    ...form,
                    late_fee_grace_days: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Late Fee Amount (₹)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-medium tabular-nums`}
                value={form.late_fee_amount}
                onChange={(e) =>
                  setForm({
                    ...form,
                    late_fee_amount: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
            </div>
            <div>
              <label className={labelCls}>Demo Days</label>
              <input
                type="number"
                min={1}
                max={30}
                className={`${inputCls} font-medium tabular-nums`}
                value={form.demo_days}
                onChange={(e) =>
                  setForm({
                    ...form,
                    demo_days: e.target.value === '' ? '' : Number(e.target.value),
                  })
                }
              />
            </div>
            {hasWaAuto && (
              <div>
                <label className={labelCls}>Daily Reminder (IST)</label>
                <input
                  type="time"
                  className={`${inputCls} font-medium tabular-nums`}
                  value={form.reminder_time}
                  onChange={(e) => setForm({ ...form, reminder_time: e.target.value })}
                />
              </div>
            )}
          </div>

          <div className="flex flex-wrap gap-5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded accent-slate-900"
                checked={form.demo_enabled}
                onChange={(e) => setForm({ ...form, demo_enabled: e.target.checked })}
              />
              Enable free demo option
            </label>
            {hasWaAuto && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded accent-slate-900"
                  checked={form.auto_receipt_wa}
                  onChange={(e) => setForm({ ...form, auto_receipt_wa: e.target.checked })}
                />
                Auto-send fee receipt on WhatsApp
              </label>
            )}
          </div>

          {/* Slot Plans & Rates — Non-Reserved rate appears ONLY when reserve_non_reserve is enabled */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Slot Plans &amp; Rates</h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  {hasReserveNonReserve
                    ? 'Set shift duration along with Reserved and Non-Reserved monthly fees'
                    : 'Set shift duration and monthly fee for each plan'}
                </p>
              </div>
              <button
                type="button"
                onClick={addSlotPlan}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Plus size={13} /> Add Slot
              </button>
            </div>

            {/* Desktop Column Labels */}
            <div
              className={`hidden items-center gap-3 px-1 text-[11px] font-medium uppercase tracking-wide text-slate-400 sm:grid ${
                hasReserveNonReserve
                  ? 'sm:grid-cols-[1fr_1fr_1fr_40px]'
                  : 'sm:grid-cols-[1fr_1fr_40px]'
              }`}
            >
              <span>Shift Duration (Hours)</span>
              <span>{hasReserveNonReserve ? 'Reserved Rate (₹/mo)' : 'Monthly Rate (₹/mo)'}</span>
              {hasReserveNonReserve && <span>Non-Reserved Rate (₹/mo)</span>}
              <span className="sr-only">Action</span>
            </div>

            <div className="space-y-2.5">
              {form.slot_plans.map((p, idx) => (
                <div
                  key={idx}
                  className={`grid items-end gap-3 rounded-xl border border-slate-200/80 bg-slate-50/60 p-3 sm:border-0 sm:bg-transparent sm:p-0 ${
                    hasReserveNonReserve
                      ? 'grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_40px]'
                      : 'grid-cols-1 sm:grid-cols-[1fr_1fr_40px]'
                  }`}
                >
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                      Shift Duration (Hours)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      className={`${inputCls} font-medium tabular-nums`}
                      placeholder="e.g. 6"
                      value={p.hours}
                      onChange={(e) => updateSlotPlan(idx, 'hours', e.target.value)}
                      required
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                      {hasReserveNonReserve ? 'Reserved Rate (₹/mo)' : 'Monthly Rate (₹/mo)'}
                    </label>
                    <input
                      type="number"
                      min={0}
                      className={`${inputCls} font-medium tabular-nums`}
                      placeholder="e.g. 600"
                      value={p.monthly_fee}
                      onChange={(e) => updateSlotPlan(idx, 'monthly_fee', e.target.value)}
                      required
                    />
                  </div>

                  {hasReserveNonReserve && (
                    <div>
                      <label className="mb-1 block text-[11px] font-medium text-slate-500 sm:hidden">
                        Non-Reserved Rate (₹/mo)
                      </label>
                      <input
                        type="number"
                        min={0}
                        className={`${inputCls} font-medium tabular-nums`}
                        placeholder="e.g. 450"
                        value={p.non_reserved_fee ?? 0}
                        onChange={(e) => updateSlotPlan(idx, 'non_reserved_fee', e.target.value)}
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => removeSlotPlan(idx)}
                    disabled={form.slot_plans.length <= 1}
                    aria-label="Remove slot plan"
                    className="flex h-10 w-full items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-40 sm:w-10"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Offers & Discounts */}
          <div className="space-y-3 border-t border-slate-100 pt-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 className="text-sm font-semibold text-slate-900">Offers &amp; Discounts</h4>
                <p className="mt-0.5 text-xs text-slate-500">
                  Optional multi-month or new-admission discount rules
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm({
                    ...form,
                    offers: [
                      ...form.offers,
                      {
                        label: '3 Month Offer',
                        type: 'percent',
                        value: 10,
                        hours: 0,
                        min_months: 3,
                        new_only: false,
                      },
                    ],
                  })
                }
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
              >
                <Plus size={13} /> Add Offer
              </button>
            </div>

            {form.offers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-5 text-center text-xs text-slate-400">
                No active offers added yet.
              </div>
            ) : (
              <div className="space-y-3">
                {form.offers.map((o, idx) => (
                  <div
                    key={idx}
                    className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Offer Name
                        </label>
                        <input
                          className={`${inputCls} text-xs font-medium`}
                          placeholder="3 Month Offer"
                          value={o.label}
                          onChange={(e) => updateOffer(idx, 'label', e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Discount Type
                        </label>
                        <select
                          className={`${inputCls} text-xs font-medium`}
                          value={o.type}
                          onChange={(e) => updateOffer(idx, 'type', e.target.value)}
                        >
                          <option value="percent">% Off</option>
                          <option value="flat">Flat ₹ Off</option>
                          <option value="fixed">Fixed Price (₹)</option>
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Value
                        </label>
                        <input
                          type="number"
                          min={0}
                          className={`${inputCls} text-xs font-medium tabular-nums`}
                          placeholder="10"
                          value={o.value}
                          onChange={(e) =>
                            updateOffer(
                              idx,
                              'value',
                              e.target.value === '' ? '' : Number(e.target.value)
                            )
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Slot Hrs (0 = All)
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={24}
                          className={`${inputCls} text-xs tabular-nums`}
                          placeholder="0"
                          value={o.hours}
                          onChange={(e) =>
                            updateOffer(
                              idx,
                              'hours',
                              e.target.value === '' ? '' : Number(e.target.value)
                            )
                          }
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-medium text-slate-500">
                          Min Months
                        </label>
                        <input
                          type="number"
                          min={1}
                          className={`${inputCls} text-xs tabular-nums`}
                          placeholder="1"
                          value={o.min_months}
                          onChange={(e) =>
                            updateOffer(
                              idx,
                              'min_months',
                              e.target.value === '' ? '' : Number(e.target.value)
                            )
                          }
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-200/70 pt-2.5">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                        <input
                          type="checkbox"
                          className="h-3.5 w-3.5 accent-slate-900"
                          checked={Boolean(o.new_only)}
                          onChange={(e) => updateOffer(idx, 'new_only', e.target.checked)}
                        />
                        Apply only on new admissions
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setForm({ ...form, offers: form.offers.filter((_, i) => i !== idx) })
                        }
                        className="text-xs font-medium text-rose-600 transition hover:text-rose-700"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="flex h-10 items-center justify-center gap-2 rounded-lg bg-slate-900 px-5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Save All Settings
            </button>
          </div>
        </form>

        {/* Total Seats Capacity */}
        <section
          className={`${cardCls} flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between`}
        >
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Total {labels.units} (Increase / Decrease)
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Current branch: <span className="font-medium text-slate-700">{activeBranch?.name || 'Main Branch'}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={500}
              aria-label={`Total ${labels.units}`}
              className={`${inputCls} w-24 font-semibold tabular-nums`}
              value={totalSeats}
              onChange={(e) => setTotalSeats(e.target.value)}
            />
            <button
              type="button"
              disabled={seatsBusy}
              onClick={updateTotalSeats}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {seatsBusy && <Loader2 size={13} className="animate-spin" />}
              Update Total {labels.units}
            </button>
          </div>
        </section>

        {/* Owner Login Credentials */}
        {user?.role === 'owner' && (
          <form onSubmit={updateCredentials} className={`${cardCls} space-y-4`}>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Lock size={17} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Owner Login Details &amp; Password
                </h3>
                <p className="text-xs text-slate-500">
                  Enter your current password to save changes
                </p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Login Phone (10 digits)</label>
                <input
                  className={`${inputCls} tabular-nums`}
                  placeholder="9876543210"
                  maxLength={10}
                  inputMode="numeric"
                  value={cred.phone}
                  onChange={(e) =>
                    setCred({ ...cred, phone: e.target.value.replace(/\D/g, '') })
                  }
                />
              </div>
              <div>
                <label className={labelCls}>Owner Email</label>
                <input
                  type="email"
                  className={inputCls}
                  placeholder="owner@example.com"
                  value={cred.email}
                  onChange={(e) => setCred({ ...cred, email: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Current Password *</label>
                <div className="relative">
                  <input
                    type={showOldPw ? 'text' : 'password'}
                    className={`${inputCls} pr-10`}
                    placeholder="Enter current password"
                    value={cred.old_password}
                    onChange={(e) => setCred({ ...cred, old_password: e.target.value })}
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowOldPw((v) => !v)}
                    aria-label={showOldPw ? 'Hide current password' : 'Show current password'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showOldPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
              <div>
                <label className={labelCls}>New Password (optional)</label>
                <div className="relative">
                  <input
                    type={showNewPw ? 'text' : 'password'}
                    className={`${inputCls} pr-10`}
                    placeholder="Leave blank to keep unchanged"
                    value={cred.new_password}
                    onChange={(e) => setCred({ ...cred, new_password: e.target.value })}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    {showNewPw ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={credBusy}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {credBusy && <Loader2 size={13} className="animate-spin" />}
              Update Login Details
            </button>
          </form>
        )}

        {/* Multi-Branch Creator */}
        {user?.role === 'owner' && library?.features?.multi_branch && (
          <form onSubmit={addBranch} className={`${cardCls} space-y-4`}>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <Building2 size={17} />
              </span>
              <div>
                <h3 className="text-sm font-semibold text-slate-900">Add New Branch</h3>
                <p className="text-xs text-slate-500">
                  Create another location with isolated {labels.units.toLowerCase()} and records
                </p>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_140px_auto] sm:items-end">
              <div>
                <label className={labelCls}>Branch Name</label>
                <input
                  className={inputCls}
                  placeholder="e.g. Vijay Nagar Branch"
                  value={branchName}
                  onChange={(e) => setBranchName(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>Initial {labels.units}</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  className={`${inputCls} font-medium tabular-nums`}
                  value={branchSeats}
                  onChange={(e) => setBranchSeats(e.target.value)}
                />
              </div>
              <button
                type="submit"
                disabled={branchBusy}
                className="flex h-10 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
              >
                {branchBusy ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
                Create Branch
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
