import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, Plus, RefreshCw, Search, X, UserCheck } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import SplitPaymentInput, { EMPTY_SPLITS, evaluateSplits } from '../components/SplitPaymentInput.jsx';
import Navbar from '../components/Navbar.jsx';
import {
  addMonthsInput,
  fmtHour,
  fmtINR,
  freeStarts,
  spaceLabels,
  todayInput,
} from '../utils.js';

function ConvertEnquiryModal({ enquiry, onClose, onConverted }) {
  const { user, library, activeBranchId } = useAuth();
  const isOwner = user?.role === 'owner';
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const hasReserveNonReserve = Boolean(library?.features?.reserve_non_reserve);

  const plans = useMemo(
    () =>
      library?.slot_plans?.length
        ? library.slot_plans
        : [
            { hours: 6, monthly_fee: 600, non_reserved_fee: 450 },
            { hours: 12, monthly_fee: 900, non_reserved_fee: 700 },
            { hours: 24, monthly_fee: 1400, non_reserved_fee: 1000 },
          ],
    [library?.slot_plans]
  );

  const getPlanFee = (hrs, isNonRes) => {
    const p = plans.find((x) => Number(x.hours) === Number(hrs));
    if (!p) return 0;
    return isNonRes && Number(p.non_reserved_fee) > 0
      ? Number(p.non_reserved_fee)
      : Number(p.monthly_fee);
  };

  const joinToday = todayInput();
  const defaultDur = Number(plans[0]?.hours || 12);

  const [form, setForm] = useState({
    admission_mode: isOwner ? 'paid' : 'pending', // 'paid' | 'pending'
    seat_type: 'reserved',
    seat_id: '',
    physical_seat_number: '',
    duration_hours: defaultDur,
    start_hour: 6,
    plan_months: 1,
    fee_amount: String(getPlanFee(defaultDur, false)),
    payment_mode: 'Cash',
    join_date: joinToday,
    expiry_date: addMonthsInput(joinToday, 1),
    notes: enquiry?.notes || '',
  });

  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paymentSplits, setPaymentSplits] = useState(EMPTY_SPLITS);

  const nonReservedMode = form.seat_type === 'non_reserved';
  const isPendingMode = !isOwner || form.admission_mode === 'pending';

  useEffect(() => {
    if (nonReservedMode || !activeBranchId) return undefined;
    let active = true;
    setSeatsLoading(true);
    api(`/seats?branch_id=${activeBranchId}&filter=all`)
      .then((res) => {
        if (!active) return;
        const list = res.seats || [];
        setSeats(list);
        const preferred =
          list.find((s) => freeStarts(s.hours || Array(24).fill(null), form.duration_hours).length > 0) ||
          list[0];
        if (preferred) {
          const starts = freeStarts(preferred.hours || Array(24).fill(null), form.duration_hours);
          setForm((p) => ({
            ...p,
            seat_id: String(preferred._id || preferred.id),
            physical_seat_number: p.physical_seat_number || String(preferred.seat_number),
            start_hour: starts.includes(Number(p.start_hour)) ? p.start_hour : starts[0] ?? 0,
          }));
        }
      })
      .catch((err) => toast.err(err.message || 'Could not load seats.'))
      .finally(() => {
        if (active) setSeatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [nonReservedMode, activeBranchId]);

  const selectedSeatObj = useMemo(
    () => seats.find((s) => String(s._id || s.id) === String(form.seat_id)) || null,
    [seats, form.seat_id]
  );

  const starts = useMemo(() => {
    if (nonReservedMode) return Array.from({ length: 24 }, (_, i) => i);
    if (!selectedSeatObj) return [];
    return freeStarts(selectedSeatObj.hours || Array(24).fill(null), Number(form.duration_hours));
  }, [nonReservedMode, selectedSeatObj, form.duration_hours]);

  useEffect(() => {
    if (!nonReservedMode && starts.length > 0 && !starts.includes(Number(form.start_hour))) {
      setForm((p) => ({ ...p, start_hour: starts[0] }));
    }
  }, [starts, nonReservedMode, form.start_hour]);

  const updatePlanOrType = (nextDur, nextType) => {
    const isNonRes = nextType === 'non_reserved';
    const months = Math.max(1, Number(form.plan_months) || 1);
    setForm((p) => ({
      ...p,
      seat_type: nextType,
      duration_hours: Number(nextDur),
      fee_amount: String(getPlanFee(nextDur, isNonRes) * months),
    }));
  };

  const feeNumNow = Math.max(0, Number(form.fee_amount) || 0);
  const splitCheck = evaluateSplits(!isPendingMode ? form.payment_mode : 'Cash', paymentSplits, feeNumNow);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!nonReservedMode) {
      if (!form.seat_id) {
        toast.err(`Select a ${labels.unit.toLowerCase()}.`);
        return;
      }
      if (starts.length === 0) {
        toast.err(`No free ${form.duration_hours}h slot on this ${labels.unit.toLowerCase()}.`);
        return;
      }
    }

    if (!isPendingMode && form.payment_mode === 'Split' && !splitCheck.valid) {
      toast.err(`Split payment must use at least 2 modes and total ${fmtINR(feeNumNow)}.`);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        branch_id: activeBranchId,
        seat_type: form.seat_type,
        seat_id: nonReservedMode ? null : form.seat_id,
        ...(nonReservedMode
          ? {}
          : {
              seat_number: Number(
                form.physical_seat_number || selectedSeatObj?.seat_number || 1
              ),
              physical_seat_number: Number(
                form.physical_seat_number || selectedSeatObj?.seat_number || 1
              ),
            }),
        name: enquiry.name,
        phone: enquiry.phone,
        notes: form.notes,
        start_hour: Number(form.duration_hours) >= 24 ? 0 : Number(form.start_hour),
        duration_hours: Number(form.duration_hours),
        plan_months: Math.max(1, Number(form.plan_months) || 1),
        fee_amount: Math.max(0, Number(form.fee_amount) || 0),
        payment_mode: splitCheck.payment_mode,
        ...(splitCheck.payment_splits ? { payment_splits: splitCheck.payment_splits } : {}),
        admission_mode: isPendingMode ? 'pending' : 'paid',
        join_date: form.join_date,
        expiry_date: form.expiry_date,
      };

      await api('/students', {
        method: 'POST',
        body: payload,
      });

      await api(`/enquiries/${enquiry.id || enquiry._id}`, {
        method: 'PUT',
        body: { status: 'converted' },
      });

      toast.ok(
        `${enquiry.name} added to Seat Map (${isPendingMode ? 'Pending' : 'Active'})!`
      );
      onConverted();
    } catch (err) {
      toast.err(err.message || 'Could not convert enquiry.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-900';
  const labelCls = 'mb-1 block text-[11px] font-medium text-slate-500';

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[10001] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <UserCheck size={16} className="text-emerald-600" />
              Convert {enquiry?.name} to Seat
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{enquiry?.phone}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 space-y-3.5 overflow-y-auto p-5 pb-8">
          {!isOwner ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Staff Entry: Student will be saved as <strong>Pending</strong> until Owner approves.
            </div>
          ) : (
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, admission_mode: 'paid' }))}
              className={`rounded-md py-1.5 text-xs font-medium transition ${
                !isPendingMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Paid Admission
            </button>
            <button
              type="button"
              onClick={() => setForm((p) => ({ ...p, admission_mode: 'pending' }))}
              className={`rounded-md py-1.5 text-xs font-medium transition ${
                isPendingMode ? 'bg-amber-100 text-amber-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Pending / Trial
            </button>
          </div>
          )}

          {hasReserveNonReserve && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => updatePlanOrType(form.duration_hours, 'reserved')}
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  !nonReservedMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Reserved {labels.unit}
              </button>
              <button
                type="button"
                onClick={() => updatePlanOrType(form.duration_hours, 'non_reserved')}
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  nonReservedMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Non-Reserved
              </button>
            </div>
          )}

          {!nonReservedMode && (
            <div>
              <label className={labelCls}>{labels.unit} Number *</label>
              <input
                type="number"
                min={1}
                max={9999}
                required
                className={`${inputCls} tabular-nums`}
                placeholder="e.g. 12"
                value={form.physical_seat_number}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = seats.find((s) => String(s.seat_number) === String(val));
                  setForm((p) => ({
                    ...p,
                    physical_seat_number: val,
                    seat_id: match ? String(match._id || match.id) : p.seat_id,
                  }));
                }}
              />
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>Shift Plan</label>
              <select
                className={inputCls}
                value={form.duration_hours}
                onChange={(e) => updatePlanOrType(e.target.value, form.seat_type)}
              >
                {plans.map((p) => (
                  <option key={p.hours} value={p.hours}>
                    {p.hours} hrs — {fmtINR(getPlanFee(p.hours, nonReservedMode))}/mo
                  </option>
                ))}
              </select>
            </div>

            {Number(form.duration_hours) < 24 && (
              <div>
                <label className={labelCls}>Time Slot</label>
                {starts.length === 0 ? (
                  <div className="flex h-10 items-center rounded-lg border border-amber-200 bg-amber-50 px-2.5 text-[11px] font-medium text-amber-800">
                    No free slot
                  </div>
                ) : (
                  <select
                    className={inputCls}
                    value={form.start_hour}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, start_hour: Number(e.target.value) }))
                    }
                  >
                    {starts.map((h) => (
                      <option key={h} value={h}>
                        {fmtHour(h)} – {fmtHour(h + Number(form.duration_hours))}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>Fee (₹)</label>
              <input
                type="number"
                min={0}
                className={`${inputCls} font-semibold tabular-nums`}
                value={form.fee_amount}
                onChange={(e) => setForm((p) => ({ ...p, fee_amount: e.target.value }))}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Payment Mode</label>
              <select
                className={inputCls}
                value={form.payment_mode}
                onChange={(e) => setForm((p) => ({ ...p, payment_mode: e.target.value }))}
              >
                {(isPendingMode ? ['Cash', 'UPI', 'Bank'] : ['Cash', 'UPI', 'Bank', 'Split']).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!isPendingMode && form.payment_mode === 'Split' && (
            <SplitPaymentInput
              totalAmount={feeNumNow}
              splits={paymentSplits}
              onChange={setPaymentSplits}
            />
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>Join Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.join_date}
                onChange={(e) => {
                  const val = e.target.value;
                  setForm((p) => ({
                    ...p,
                    join_date: val,
                    expiry_date: val ? addMonthsInput(val, Number(p.plan_months) || 1) : p.expiry_date,
                  }));
                }}
                required
              />
            </div>
            <div>
              <label className={labelCls}>Expiry Date</label>
              <input
                type="date"
                className={inputCls}
                value={form.expiry_date}
                onChange={(e) => setForm((p) => ({ ...p, expiry_date: e.target.value }))}
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy || (!nonReservedMode && starts.length === 0)}
            className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-white transition disabled:opacity-50 ${
              isPendingMode ? 'bg-amber-600 hover:bg-amber-700' : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {isPendingMode
              ? `Save Pending Admission · ${fmtINR(form.fee_amount)}`
              : `Confirm & Add to Seat Map · ${fmtINR(form.fee_amount)}`}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}

export default function Enquiries() {
  const { activeBranchId } = useAuth();
  const toast = useToast();

  const [list, setList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [convertTarget, setConvertTarget] = useState(null);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    preferred_slot: '',
    source: 'walk_in',
    notes: '',
  });

  const load = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ branch_id: activeBranchId });
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await api(`/enquiries?${qs.toString()}`);
      setList(res.enquiries || []);
    } catch (err) {
      toast.err(err.message || 'Could not load enquiries.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const addEnquiry = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/enquiries', {
        method: 'POST',
        body: { ...form, branch_id: activeBranchId },
      });
      toast.ok('Enquiry added.');
      setForm({ name: '', phone: '', preferred_slot: '', source: 'walk_in', notes: '' });
      await load();
    } catch (err) {
      toast.err(err.message || 'Failed to add enquiry.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api(`/enquiries/${id}`, {
        method: 'PUT',
        body: { status },
      });
      toast.ok(`Marked as ${status}.`);
      await load();
    } catch (err) {
      toast.err(err.message || 'Status update failed.');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = q
    ? list.filter(
        (e) =>
          String(e.name || '').toLowerCase().includes(q) ||
          String(e.phone || '').toLowerCase().includes(q) ||
          String(e.preferred_slot || '').toLowerCase().includes(q) ||
          String(e.notes || '').toLowerCase().includes(q)
      )
    : list;

  const inputCls =
    'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Enquiries</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Track walk-in leads, preferred slots, and convert directly to Seat Map
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex h-9 w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Add Enquiry Form */}
        <form
          onSubmit={addEnquiry}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
            <input
              required
              maxLength={10}
              inputMode="numeric"
              placeholder="Phone (10 digits)"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })
              }
              className={`${inputCls} tabular-nums`}
            />
            <input
              placeholder="Preferred slot (e.g. 6 AM - 12 PM)"
              value={form.preferred_slot}
              onChange={(e) => setForm({ ...form, preferred_slot: e.target.value })}
              className={inputCls}
            />
            <input
              placeholder="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
            <button
              type="submit"
              disabled={saving}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
              Add Enquiry
            </button>
          </div>
        </form>

        {/* Filters & Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-0.5 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
              {[
                ['all', 'All'],
                ['open', 'Open'],
                ['converted', 'Converted'],
                ['closed', 'Closed'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, phone or slot..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900 focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      <Loader2 className="mx-auto animate-spin" size={18} />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No enquiries found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-900">{e.name}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">{e.phone}</td>
                      <td className="px-4 py-3 text-slate-600">{e.preferred_slot || '-'}</td>
                      <td className="px-4 py-3 text-slate-500">{e.notes || '-'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            e.status === 'converted'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : e.status === 'closed'
                              ? 'border-slate-200 bg-slate-100 text-slate-600'
                              : 'border-amber-200 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {e.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {e.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={() => setConvertTarget(e)}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                              Convert to Seat
                            </button>
                          )}
                          {e.status !== 'closed' && (
                            <button
                              type="button"
                              onClick={() => updateStatus(e.id, 'closed')}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
                            >
                              Close
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>

      {convertTarget && (
        <ConvertEnquiryModal
          enquiry={convertTarget}
          onClose={() => setConvertTarget(null)}
          onConverted={() => {
            setConvertTarget(null);
            load();
          }}
        />
      )}
    </div>
  );
}