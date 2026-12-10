import { useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Loader2,
  RefreshCw,
  LogOut,
  UserPlus,
  Sparkles,
  ArrowLeftRight,
  MessageCircle,
  AlertTriangle,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import {
  addDaysInput,
  addMonthsInput,
  applyOffer,
  calculateLateFine,
  fmtDate,
  fmtHour,
  fmtINR,
  freeStarts,
  slotLabel,
  spaceLabels,
  todayInput,
  waStatusLink,
} from '../utils.js';

function ShiftPanel({ student, hours, plans, onUpdated, onDone }) {
  const toast = useToast();
  const own = hours.map((h) => (h && h.student_id === String(student._id) ? null : h));
  const [duration, setDuration] = useState(student.duration_hours);
  const [start, setStart] = useState(student.start_hour);
  const [fee, setFee] = useState(String(student.fee_amount));
  const [extra, setExtra] = useState('0');
  const [mode, setMode] = useState('Cash');
  const [busy, setBusy] = useState(false);

  const starts = student.seat_type === 'non_reserved' ? [0] : freeStarts(own, duration);

  const saveShift = async () => {
    setBusy(true);
    try {
      const res = await api(`/students/${student._id}/change-shift`, {
        method: 'POST',
        body: {
          start_hour: duration >= 24 ? 0 : start,
          duration_hours: duration,
          fee_amount: Number(fee),
          extra_amount: Number(extra || 0),
          payment_mode: mode,
        },
      });
      onUpdated(res.seat);
      toast.ok('Shift updated successfully!');
      onDone();
    } catch (e) {
      toast.err(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3">
      <p className="text-xs font-extrabold text-amber-900">Shift Badlo</p>
      <div className="grid grid-cols-2 gap-2">
        <select
          className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold"
          value={duration}
          onChange={(e) => {
            const d = Number(e.target.value);
            const s = student.seat_type === 'non_reserved' ? [0] : freeStarts(own, d);
            const matched = plans.find((p) => p.hours === d);
            setDuration(d);
            setStart(s[0] ?? 0);
            if (matched) setFee(String(student.seat_type === 'non_reserved' ? matched.non_reserved_fee || matched.monthly_fee : matched.monthly_fee));
          }}
        >
          {plans.map((p) => (
            <option key={p.hours} value={p.hours}>
              {p.hours} hrs
            </option>
          ))}
        </select>
        {student.seat_type !== 'non_reserved' && duration < 24 && (
          <select
            className="rounded-xl bg-white px-2.5 py-2 text-xs font-bold"
            value={start}
            onChange={(e) => setStart(Number(e.target.value))}
          >
            {starts.map((s) => (
              <option key={s} value={s}>
                {fmtHour(s)} – {fmtHour(s + duration)}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        <input
          type="number"
          className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold"
          placeholder="New Fee"
          value={fee}
          onChange={(e) => setFee(e.target.value)}
        />
        <input
          type="number"
          className="rounded-xl bg-white px-2.5 py-1.5 text-xs font-bold"
          placeholder="Extra ₹"
          value={extra}
          onChange={(e) => setExtra(e.target.value)}
        />
        <select
          className="rounded-xl bg-white px-2 py-1.5 text-xs font-bold"
          value={mode}
          onChange={(e) => setMode(e.target.value)}
        >
          <option value="Cash">Cash</option>
          <option value="UPI">UPI</option>
          <option value="Bank">Bank</option>
        </select>
      </div>
      <button
        type="button"
        onClick={saveShift}
        disabled={busy || starts.length === 0}
        className="flex w-full items-center justify-center gap-1 rounded-xl bg-amber-600 py-2 text-xs font-bold text-white"
      >
        {busy && <Loader2 size={13} className="animate-spin" />} Confirm Shift Change
      </button>
    </div>
  );
}

export default function SeatModal({ seat: initialSeat, nonReservedMode = false, onClose, onChanged }) {
  const { library, activeBranchId, can } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const [seat, setSeat] = useState(initialSeat);
  const [shiftOpenId, setShiftOpenId] = useState(null);

  const plans = library?.slot_plans?.length
    ? library.slot_plans
    : [
        { hours: 6, monthly_fee: 600, non_reserved_fee: 450 },
        { hours: 12, monthly_fee: 900, non_reserved_fee: 700 },
        { hours: 24, monthly_fee: 1400, non_reserved_fee: 1000 },
      ];

  const getPlanFee = (hrs, isNonRes) => {
    const p = plans.find((x) => x.hours === Number(hrs));
    if (!p) return 0;
    return isNonRes && p.non_reserved_fee > 0 ? p.non_reserved_fee : p.monthly_fee;
  };

  const defaultDur = plans[0]?.hours || 12;
  const availableStarts = nonReservedMode ? [0] : freeStarts(seat?.hours || Array(24).fill(null), defaultDur);

  const [form, setForm] = useState(() => {
    const join = todayInput();
    const base = getPlanFee(defaultDur, nonReservedMode) + Number(library?.registration_fee || 0);
    return {
      name: '',
      phone: '',
      is_demo: false,
      duration_hours: defaultDur,
      start_hour: availableStarts[0] ?? 0,
      plan_months: 1,
      offer_idx: -1,
      fee_amount: String(base),
      payment_mode: 'Cash',
      join_date: join,
      expiry_date: addMonthsInput(join, 1),
    };
  });
  const [busy, setBusy] = useState(false);

  const demoDays = library?.demo_days || 2;
  const eligibleOffers = (library?.offers || []).filter(
    (o) => (Number(o.hours) === 0 || Number(o.hours) === Number(form.duration_hours)) && Number(form.plan_months) >= Number(o.min_months || 1)
  );

  const recalcFee = (dur, months, offerIdx, isDemo) => {
    if (isDemo) return '0';
    const base = getPlanFee(dur, nonReservedMode) * Number(months) + Number(library?.registration_fee || 0);
    const chosen = offerIdx >= 0 ? eligibleOffers[offerIdx] : null;
    return String(applyOffer(base, chosen).total);
  };

  const toggleDemo = (checked) => {
    setForm((p) => ({
      ...p,
      is_demo: checked,
      fee_amount: recalcFee(p.duration_hours, p.plan_months, p.offer_idx, checked),
      expiry_date: checked ? addDaysInput(p.join_date, demoDays) : addMonthsInput(p.join_date, p.plan_months),
    }));
  };

  const assign = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api('/students', {
        method: 'POST',
        body: {
          branch_id: activeBranchId,
          seat_type: nonReservedMode ? 'non_reserved' : 'reserved',
          seat_id: nonReservedMode ? null : seat._id,
          ...form,
          fee_amount: Number(form.fee_amount),
        },
      });
      if (res.seat) setSeat(res.seat);
      onChanged();
      toast.ok(
        res.receipt_sent
          ? `${form.name} assigned! WhatsApp receipt sent (${res.receipt_no}).`
          : `${form.name} assigned (${res.receipt_no})!`
      );
      if (nonReservedMode) onClose();
      else setForm((p) => ({ ...p, name: '', phone: '' }));
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  const quickRenew = async (student) => {
    const baseFee = getPlanFee(student.duration_hours, student.seat_type === 'non_reserved') || student.fee_amount;
    const fine = calculateLateFine(student, library);
    const total = baseFee + fine;
    const msg = fine > 0
      ? `Renew ${student.name} for 1 month? Base ₹${baseFee} + Late Fine ₹${fine} = ₹${total}`
      : `Renew ${student.name} for 1 month (${fmtINR(total)})?`;
    if (!window.confirm(msg)) return;
    try {
      const res = await api(`/students/${student._id}/renew`, {
        method: 'POST',
        body: { months: 1, amount: total, late_fee: fine, payment_mode: 'Cash' },
      });
      if (res.seat) setSeat(res.seat);
      onChanged();
      toast.ok(res.receipt_sent ? `Renewed & WhatsApp receipt sent!` : 'Membership renewed!');
    } catch (err) {
      toast.err(err.message);
    }
  };

  const vacate = async (student) => {
    if (!window.confirm(`Vacate ${student.name}? You can reopen them anytime later.`)) return;
    try {
      const res = await api(`/students/${student._id}/vacate`, { method: 'POST' });
      if (res.seat) setSeat(res.seat);
      onChanged();
      toast.ok(`${student.name} moved to Vacated list.`);
    } catch (err) {
      toast.err(err.message);
    }
  };

  const starts = nonReservedMode ? [0] : freeStarts(seat?.hours || Array(24).fill(null), form.duration_hours);

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl bg-[#E6ECF5] p-5 pb-10 shadow-2xl sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {nonReservedMode ? `Add Non-Reserved ${labels.member}` : `${labels.unit} #${seat.seat_number}`}
            </h2>
            <p className="text-xs font-semibold text-slate-500">
              {nonReservedMode
                ? 'Flexible seating — sits on any free seat'
                : seat.is_empty
                ? 'Completely free (24 hrs)'
                : `${seat.free_hours} hrs free`}
            </p>
          </div>
          <button onClick={onClose} className="rounded-xl bg-white p-2 text-slate-600 shadow-xs">
            <X size={18} />
          </button>
        </div>

        {/* Existing Occupants */}
        {!nonReservedMode && seat.students?.length > 0 && (
          <div className="mb-4 space-y-2.5">
            {seat.students.map((st) => {
              const fine = calculateLateFine(st, library);
              return (
                <div key={st._id} className="rounded-2xl bg-white p-3.5 shadow-xs">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="font-extrabold text-slate-900">
                        {st.name}{' '}
                        {st.is_demo && (
                          <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-bold text-sky-700">
                            DEMO
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">{st.phone} • {slotLabel(st)}</p>
                      <p className="mt-1 text-xs font-semibold text-slate-700">
                        Fee: {fmtINR(st.fee_amount)} • Exp: {fmtDate(st.expiry_date)}
                      </p>
                      {fine > 0 && (
                        <p className="mt-1 flex items-center gap-1 text-[11px] font-bold text-rose-600">
                          <AlertTriangle size={12} /> Late Fine Applicable: ₹{fine}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <a
                      href={waStatusLink(st, library)}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-2 text-xs font-bold text-white"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                    {can('can_renew_fee') && (
                      <button
                        onClick={() => quickRenew(st)}
                        className="flex items-center justify-center gap-1 rounded-xl bg-slate-900 py-2 text-xs font-bold text-white"
                      >
                        <RefreshCw size={13} /> Renew
                      </button>
                    )}
                    {can('can_assign_student') && (
                      <button
                        onClick={() => setShiftOpenId(shiftOpenId === st._id ? null : st._id)}
                        className="flex items-center justify-center gap-1 rounded-xl bg-amber-50 py-2 text-xs font-bold text-amber-800"
                      >
                        <ArrowLeftRight size={13} /> Shift Badlo
                      </button>
                    )}
                    {can('can_vacate_student') && (
                      <button
                        onClick={() => vacate(st)}
                        className="flex items-center justify-center gap-1 rounded-xl bg-rose-50 py-2 text-xs font-bold text-rose-600"
                      >
                        <LogOut size={13} /> Vacate
                      </button>
                    )}
                  </div>

                  {shiftOpenId === st._id && (
                    <ShiftPanel
                      student={st}
                      hours={seat.hours}
                      plans={plans}
                      onUpdated={(newSeat) => {
                        if (newSeat) setSeat(newSeat);
                        onChanged();
                      }}
                      onDone={() => setShiftOpenId(null)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Assign Form */}
        {can('can_assign_student') && (nonReservedMode || !seat.is_fully_occupied) && (
          <form onSubmit={assign} className="space-y-3 rounded-2xl bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-1.5 text-sm font-extrabold text-indigo-700">
                <UserPlus size={15} /> Assign New {labels.member}
              </p>
              {library?.demo_enabled && (
                <label className="flex cursor-pointer items-center gap-1.5 rounded-full bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-sky-700">
                  <input
                    type="checkbox"
                    checked={form.is_demo}
                    onChange={(e) => toggleDemo(e.target.checked)}
                  />
                  <Sparkles size={12} /> {demoDays}-Day Demo
                </label>
              )}
            </div>

            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder={`${labels.member} Full Name`}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
              placeholder="10-digit WhatsApp Phone"
              maxLength={10}
              inputMode="numeric"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
              required
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={form.duration_hours}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  const nextStarts = nonReservedMode ? [0] : freeStarts(seat.hours, d);
                  setForm((p) => ({
                    ...p,
                    duration_hours: d,
                    start_hour: nextStarts[0] ?? 0,
                    fee_amount: recalcFee(d, p.plan_months, -1, p.is_demo),
                    offer_idx: -1,
                  }));
                }}
              >
                {plans.map((p) => (
                  <option key={p.hours} value={p.hours}>
                    {p.hours} hrs
                  </option>
                ))}
              </select>

              {!nonReservedMode && form.duration_hours < 24 && (
                <select
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={form.start_hour}
                  onChange={(e) => setForm({ ...form, start_hour: Number(e.target.value) })}
                >
                  {starts.map((s) => (
                    <option key={s} value={s}>
                      {fmtHour(s)} – {fmtHour(s + form.duration_hours)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            {!form.is_demo && (
              <div className="grid grid-cols-2 gap-2">
                <select
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  value={form.plan_months}
                  onChange={(e) => {
                    const m = Number(e.target.value);
                    setForm((p) => ({
                      ...p,
                      plan_months: m,
                      expiry_date: addMonthsInput(p.join_date, m),
                      fee_amount: recalcFee(p.duration_hours, m, -1, false),
                      offer_idx: -1,
                    }));
                  }}
                >
                  {[1, 2, 3, 6, 12].map((m) => (
                    <option key={m} value={m}>
                      {m} month(s)
                    </option>
                  ))}
                </select>

                {eligibleOffers.length > 0 && (
                  <select
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                    value={form.offer_idx}
                    onChange={(e) => {
                      const idx = Number(e.target.value);
                      setForm((p) => ({
                        ...p,
                        offer_idx: idx,
                        fee_amount: recalcFee(p.duration_hours, p.plan_months, idx, false),
                      }));
                    }}
                  >
                    <option value={-1}>No Offer</option>
                    {eligibleOffers.map((o, i) => (
                      <option key={i} value={i}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                placeholder="Fee ₹"
                value={form.fee_amount}
                onChange={(e) => setForm({ ...form, fee_amount: e.target.value })}
                required
              />
              <select
                className="rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={form.payment_mode}
                onChange={(e) => setForm({ ...form, payment_mode: e.target.value })}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Bank</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] font-bold text-slate-500">Join Date</label>
                <input
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  value={form.join_date}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      join_date: e.target.value,
                      expiry_date: form.is_demo
                        ? addDaysInput(e.target.value, demoDays)
                        : addMonthsInput(e.target.value, form.plan_months),
                    })
                  }
                  required
                />
              </div>
              <div>
                <label className="text-[10px] font-bold text-slate-500">Expiry Date</label>
                <input
                  type="date"
                  className="w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                  value={form.expiry_date}
                  onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 py-3 text-sm font-bold text-white shadow-md disabled:opacity-60"
            >
              {busy && <Loader2 size={15} className="animate-spin" />}
              {form.is_demo ? `Start ${demoDays}-Day Demo` : 'Assign & Auto-Send Receipt'}
            </button>
          </form>
        )}
      </div>
    </div>,
    document.body
  );
}
