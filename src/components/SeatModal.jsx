import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Loader2,
  UserPlus,
  Sparkles,
  ChevronRight,
  ArrowLeft,
  Tag,
  Clock,
  Hash,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import StudentDetailModal from './StudentDetailModal.jsx';
import SplitPaymentInput, { EMPTY_SPLITS, evaluateSplits } from './SplitPaymentInput.jsx';
import ShiftBlocksEditor from './ShiftBlocksEditor.jsx';
import {
  addDaysInput,
  addMonthsInput,
  applyOffer,
  fmtHour,
  fmtINR,
  freeStarts,
  spaceLabels,
  todayInput,
} from '../utils.js';

const MONTH_PRESETS = [1, 2, 3, 6, 12];

const DOT_COLOR = {
  active: 'bg-emerald-500',
  expiring: 'bg-amber-400',
  expired: 'bg-rose-500',
  demo: 'bg-sky-500',
  pending: 'bg-amber-500',
};

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function SeatModal({ seat: initialSeat, nonReservedMode = false, onClose, onChanged }) {
  const { user, library, activeBranchId, can } = useAuth();
  const isOwner = user?.role === 'owner';
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);

  const [seat, setSeat] = useState(initialSeat);
  useEffect(() => {
    if (initialSeat) setSeat(initialSeat);
  }, [initialSeat]);

  const isEmptySeat = !nonReservedMode && (!seat?.students || seat.students.length === 0);
  const [showAddForm, setShowAddForm] = useState(nonReservedMode || isEmptySeat);
  const [detailStudentId, setDetailStudentId] = useState(null);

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

  const offers = library?.offers || [];
  const demoDays = Number(library?.demo_days || 2);
  const configuredRegFee = Number(library?.registration_fee || 0);

  const getPlanFee = (hrs, isNonRes) => {
    const p = plans.find((x) => Number(x.hours) === Number(hrs));
    if (!p) return 0;
    return isNonRes && Number(p.non_reserved_fee) > 0
      ? Number(p.non_reserved_fee)
      : Number(p.monthly_fee);
  };

  const defaultDur = Number(plans[0]?.hours || 12);

  const makeInitialForm = () => {
    const join = todayInput();
    const freshStarts = nonReservedMode
      ? [0]
      : freeStarts(seat?.hours || Array(24).fill(null), defaultDur);
    return {
      name: '',
      phone: '',
      is_demo: false,
      admission_mode: isOwner ? 'paid' : 'pending', // 'paid' | 'pending'
      physical_seat_number: nonReservedMode ? '' : String(seat?.seat_number ?? ''),
      use_split_shift: false,
      shift_blocks: [{ start_hour: freshStarts[0] ?? 6, duration_hours: Math.min(6, defaultDur) }],
      duration_hours: defaultDur,
      start_hour: freshStarts[0] ?? 0,
      plan_months: 1,
      offerIdx: '',
      include_reg_fee: configuredRegFee > 0,
      fee_amount: String(getPlanFee(defaultDur, nonReservedMode)),
      payment_mode: 'Cash',
      join_date: join,
      expiry_date: addMonthsInput(join, 1),
    };
  };

  const [form, setForm] = useState(makeInitialForm);
  const [busy, setBusy] = useState(false);
  const [paymentSplits, setPaymentSplits] = useState(EMPTY_SPLITS);

  useEffect(() => {
    if (!nonReservedMode && seat?.seat_number != null) {
      setForm((p) => ({
        ...p,
        physical_seat_number: p.physical_seat_number || String(seat.seat_number),
      }));
    }
  }, [nonReservedMode, seat?.seat_number]);

  const starts = useMemo(
    () =>
      nonReservedMode
        ? Array.from({ length: 24 }, (_, i) => i)
        : freeStarts(seat?.hours || Array(24).fill(null), Number(form.duration_hours)),
    [nonReservedMode, seat?.hours, form.duration_hours]
  );

  useEffect(() => {
    if (
      !nonReservedMode &&
      !form.use_split_shift &&
      starts.length > 0 &&
      !starts.includes(Number(form.start_hour))
    ) {
      setForm((p) => ({ ...p, start_hour: starts[0] }));
    }
  }, [starts, nonReservedMode, form.use_split_shift, form.start_hour]);

  const isSplitActive = !nonReservedMode && form.use_split_shift;

  const splitTotalHours = useMemo(
    () =>
      (form.shift_blocks || []).reduce(
        (sum, b) => sum + (Number(b.duration_hours) || 0),
        0
      ),
    [form.shift_blocks]
  );

  const effectiveDuration = isSplitActive
    ? splitTotalHours || Number(form.duration_hours)
    : Number(form.duration_hours);

  const safeMonths = Math.max(1, Number(form.plan_months) || 1);
  const monthlyRate = getPlanFee(form.duration_hours, nonReservedMode);
  const baseTotal = form.is_demo ? 0 : monthlyRate * safeMonths;

  const evaluatedOffers = useMemo(
    () =>
      offers.map((o, idx) => {
        const minM = Number(o.min_months || 1);
        const slotHrs = Number(o.hours || 0);
        let reason = '';
        if (form.is_demo) reason = 'Disabled for demo';
        else if (slotHrs > 0 && slotHrs !== Number(form.duration_hours)) {
          reason = `Only for ${slotHrs}h plan`;
        } else if (safeMonths < minM) {
          reason = `Min ${minM} month${minM > 1 ? 's' : ''}`;
        }
        const calc = applyOffer(baseTotal, o);
        return {
          idx,
          offer: o,
          eligible: !reason,
          reason,
          finalPrice: calc.total,
          discount: calc.discount,
        };
      }),
    [offers, form.is_demo, form.duration_hours, safeMonths, baseTotal]
  );

  const selectedOffer =
    form.offerIdx !== ''
      ? evaluatedOffers.find((e) => String(e.idx) === String(form.offerIdx) && e.eligible) || null
      : null;

  useEffect(() => {
    if (form.is_demo) {
      setForm((p) => ({ ...p, offerIdx: '', fee_amount: '0' }));
      return;
    }
    if (form.offerIdx !== '' && !selectedOffer) {
      setForm((p) => ({ ...p, offerIdx: '', fee_amount: String(baseTotal) }));
      return;
    }
    const nextFee = selectedOffer ? selectedOffer.finalPrice : baseTotal;
    setForm((p) => ({ ...p, fee_amount: String(nextFee) }));
  }, [baseTotal, form.is_demo, selectedOffer?.idx, selectedOffer?.finalPrice]);

  const regFeeApplied =
    !form.is_demo && configuredRegFee > 0 && form.include_reg_fee ? configuredRegFee : 0;
  const feeNum = Math.max(0, Number(form.fee_amount) || 0);
  const discountAmount = form.is_demo ? 0 : Math.max(0, baseTotal - feeNum);
  const totalPayable = feeNum + regFeeApplied;
  const isPendingMode = !isOwner || (!form.is_demo && form.admission_mode === 'pending');
  const payableNow = form.is_demo ? feeNum : totalPayable;
  const splitCheck = evaluateSplits(!isPendingMode ? form.payment_mode : 'Cash', paymentSplits, payableNow);

  const toggleDemo = (checked) => {
    if (checked) {
      setForm((p) => ({
        ...p,
        is_demo: true,
        admission_mode: 'paid',
        offerIdx: '',
        include_reg_fee: false,
        fee_amount: '0',
        expiry_date: addDaysInput(p.join_date, demoDays),
      }));
    } else {
      setForm((p) => ({
        ...p,
        is_demo: false,
        include_reg_fee: configuredRegFee > 0,
        expiry_date: addMonthsInput(p.join_date, safeMonths),
      }));
    }
  };

  const selectMonths = (m) => {
    const val = m === '' ? '' : Math.max(1, Math.min(24, Number(m)));
    setForm((p) => ({
      ...p,
      plan_months: val,
      expiry_date: p.is_demo || !val ? p.expiry_date : addMonthsInput(p.join_date, val),
    }));
  };

  const resetForm = () => {
    setForm(makeInitialForm());
  };

  const assign = async (e) => {
    e.preventDefault();

    if (!nonReservedMode && !isSplitActive && starts.length === 0) {
      toast.err(`No free ${form.duration_hours}h window on this ${labels.unit.toLowerCase()}.`);
      return;
    }

    if (isSplitActive && (!form.shift_blocks || form.shift_blocks.length === 0)) {
      toast.err('Add at least one split shift slot.');
      return;
    }

    const physicalNum = form.physical_seat_number.trim();
    if (!nonReservedMode && physicalNum !== '' && (!/^\d+$/.test(physicalNum) || Number(physicalNum) <= 0)) {
      toast.err('Enter a valid positive physical seat number.');
      return;
    }

    if (!isPendingMode && form.payment_mode === 'Split' && !splitCheck.valid) {
      toast.err(`Split payment must use at least 2 modes and total ${fmtINR(payableNow)}.`);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        branch_id: activeBranchId,
        seat_type: nonReservedMode ? 'non_reserved' : 'reserved',
        seat_id: nonReservedMode ? null : seat._id,
        ...(nonReservedMode
          ? {}
          : {
              physical_seat_number: physicalNum ? Number(physicalNum) : Number(seat.seat_number),
              seat_number: physicalNum ? Number(physicalNum) : Number(seat.seat_number),
            }),
        name: form.name.trim(),
        phone: form.phone,
        is_demo: isOwner && !isPendingMode && form.is_demo,
        admission_mode: isPendingMode ? 'pending' : 'paid',
        payment_status: isPendingMode ? 'pending' : 'paid',
        duration_hours: effectiveDuration,
        start_hour: isSplitActive
          ? Number(form.shift_blocks[0]?.start_hour ?? 0)
          : Number(form.duration_hours) >= 24
          ? 0
          : Number(form.start_hour),
        ...(isSplitActive ? { shift_blocks: form.shift_blocks } : {}),
        plan_months: form.is_demo ? 1 : safeMonths,
        fee_amount: feeNum,
        registration_fee: regFeeApplied,
        offer_label: selectedOffer?.offer?.label || '',
        discount_amount: discountAmount,
        payment_mode: splitCheck.payment_mode,
        ...(splitCheck.payment_splits ? { payment_splits: splitCheck.payment_splits } : {}),
        join_date: form.join_date,
        expiry_date: form.expiry_date,
      };

      const res = await api('/students', {
        method: 'POST',
        body: payload,
      });
      if (res.seat) setSeat(res.seat);
      if (onChanged) onChanged();
      toast.ok(
        isPendingMode
          ? `${form.name} added as Pending approval.`
          : res.receipt_sent
          ? `${form.name} assigned & WhatsApp receipt sent.`
          : `${form.name} assigned successfully.`
      );
      if (nonReservedMode) {
        onClose();
      } else {
        resetForm();
        setShowAddForm(false);
      }
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';
  const labelCls = 'mb-1 block text-[11px] font-medium text-slate-500';
  const hasOccupants = !nonReservedMode && (seat?.students?.length || 0) > 0;

  return createPortal(
    <>
      <div
        data-modal-open="true"
        className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
        onClick={onClose}
      >
        <div
          className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-start gap-2.5">
              {showAddForm && hasOccupants && (
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  aria-label="Back to student list"
                  className="mt-0.5 rounded-lg p-1 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900"
                >
                  <ArrowLeft size={16} />
                </button>
              )}
              <div>
                <h2 className="text-base font-semibold tracking-tight text-slate-900">
                  {nonReservedMode
                    ? `Add Non-Reserved ${labels.member}`
                    : showAddForm && hasOccupants
                    ? `Add ${labels.member} · ${labels.unit} #${seat.seat_number}`
                    : `${labels.unit} #${seat.seat_number}`}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {nonReservedMode
                    ? 'Flexible seating — sits on any available seat'
                    : seat.is_empty
                    ? 'Completely free (24 hours available)'
                    : seat.is_fully_occupied
                    ? 'Fully occupied (24/24 hours booked)'
                    : `${seat.occupied_hours}h booked · ${seat.free_hours}h available`}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            >
              <X size={18} />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-5 pb-8">
            {/* View 1: Clean Clickable Names List */}
            {!showAddForm && !nonReservedMode && (
              <div className="space-y-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {labels.members} ({seat?.students?.length || 0})
                </p>

                {(seat?.students?.length || 0) === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                    No {labels.members.toLowerCase()} currently on this {labels.unit.toLowerCase()}.
                  </div>
                ) : (
                  <div className="space-y-2">
                    {(seat?.students || []).map((st) => {
                      const statusKey =
                        st.status === 'pending' || st.payment_status === 'pending'
                          ? 'pending'
                          : st.is_demo && st.color_status !== 'expired'
                          ? 'demo'
                          : st.color_status || 'active';
                      return (
                        <button
                          key={st._id}
                          type="button"
                          onClick={() => setDetailStudentId(st._id)}
                          className="group flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 text-left transition hover:border-slate-400 hover:bg-slate-50/70 active:scale-[0.99]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white">
                              {getInitials(st.name)}
                            </span>
                            <div className="min-w-0">
                              <span className="block truncate text-sm font-semibold text-slate-900">
                                {st.name}
                              </span>
                              {st.seat_number && String(st.seat_number) !== String(seat?.seat_number) && (
                                <span className="text-[10px] font-medium text-slate-500">
                                  Physical Seat #{st.seat_number}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            {statusKey === 'pending' && (
                              <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                                Pending
                              </span>
                            )}
                            <span className={`h-2 w-2 rounded-full ${DOT_COLOR[statusKey]}`} />
                            <ChevronRight
                              size={16}
                              className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-700"
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {can('can_assign_student') && !seat?.is_fully_occupied && (
                  <button
                    type="button"
                    onClick={() => {
                      resetForm();
                      setShowAddForm(true);
                    }}
                    className="mt-2 flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800"
                  >
                    <UserPlus size={15} />
                    Add a {labels.member}
                  </button>
                )}
              </div>
            )}

            {/* View 2: Full New Admission Form */}
            {(showAddForm || nonReservedMode) &&
              can('can_assign_student') &&
              (nonReservedMode || !seat?.is_fully_occupied) && (
                <form onSubmit={assign} className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <UserPlus size={14} className="text-slate-700" /> New {labels.member} Admission
                    </p>
                    {isOwner && library?.demo_enabled !== false && (
                      <label className="flex cursor-pointer items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-medium text-sky-700 transition hover:bg-sky-100/70">
                        <input
                          type="checkbox"
                          className="accent-sky-600"
                          checked={form.is_demo}
                          onChange={(e) => toggleDemo(e.target.checked)}
                        />
                        <Sparkles size={11} /> {demoDays}-Day Demo
                      </label>
                    )}
                  </div>

                  {/* Admission Mode: Paid vs Pending Approval (Owner Only; Staff always Pending) */}
                  {!isOwner ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
                      Staff Entry: Student will be saved as <strong>Pending</strong> until Owner approves.
                    </div>
                  ) : !form.is_demo && (
                    <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, admission_mode: 'paid' }))}
                        className={`rounded-md py-1.5 text-xs font-medium transition ${
                          form.admission_mode === 'paid'
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Paid Admission
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm((p) => ({ ...p, admission_mode: 'pending' }))}
                        className={`rounded-md py-1.5 text-xs font-medium transition ${
                          form.admission_mode === 'pending'
                            ? 'bg-amber-100 text-amber-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Pending / Trial
                      </button>
                    </div>
                  )}

                  {/* Name & Phone */}
                  <div className="space-y-2.5">
                    <input
                      className={inputCls}
                      placeholder={`${labels.member} full name`}
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                      required
                    />
                    <input
                      className={`${inputCls} tabular-nums`}
                      placeholder="10-digit WhatsApp number"
                      maxLength={10}
                      inputMode="numeric"
                      value={form.phone}
                      onChange={(e) =>
                        setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })
                      }
                      required
                    />
                  </div>

                  {/* Physical Seat Number (Reserved only) */}
                  {!nonReservedMode && (
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Hash size={11} /> Physical {labels.unit} Number (optional override, e.g. 39)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={9999}
                        className={`${inputCls} tabular-nums`}
                        placeholder={String(seat?.seat_number ?? '')}
                        value={form.physical_seat_number}
                        onChange={(e) =>
                          setForm({ ...form, physical_seat_number: e.target.value })
                        }
                      />
                    </div>
                  )}

                  {/* Shift Timing (Split Shift ONLY for Reserved seats) */}
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <Clock size={13} className="text-slate-500" /> Shift Timing
                      </span>
                      {!nonReservedMode && (
                        <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-slate-600">
                          <input
                            type="checkbox"
                            className="accent-slate-900"
                            checked={form.use_split_shift}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                use_split_shift: e.target.checked,
                              }))
                            }
                          />
                          Split Shift
                        </label>
                      )}
                    </div>

                    <div>
                      <label className={labelCls}>Shift Plan (for fee rate)</label>
                      <select
                        className={inputCls}
                        value={form.duration_hours}
                        onChange={(e) => {
                          const d = Number(e.target.value);
                          const nextStarts = nonReservedMode ? Array.from({ length: 24 }, (_, i) => i) : freeStarts(seat.hours, d);
                          setForm((p) => ({
                            ...p,
                            duration_hours: d,
                            start_hour: nextStarts[0] ?? 0,
                          }));
                        }}
                      >
                        {plans.map((p) => (
                          <option key={p.hours} value={p.hours}>
                            {p.hours} hrs — {fmtINR(getPlanFee(p.hours, nonReservedMode))}/mo
                          </option>
                        ))}
                      </select>
                    </div>

                    {isSplitActive ? (
                      <ShiftBlocksEditor
                        blocks={form.shift_blocks}
                        onChange={(nextBlocks) =>
                          setForm((p) => ({ ...p, shift_blocks: nextBlocks }))
                        }
                      />
                    ) : (
                      Number(form.duration_hours) < 24 && (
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
                                setForm({ ...form, start_hour: Number(e.target.value) })
                              }
                            >
                              {starts.map((s) => (
                                <option key={s} value={s}>
                                  {fmtHour(s)} – {fmtHour(s + Number(form.duration_hours))}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      )
                    )}
                  </div>

                  {/* Months Selector */}
                  {!form.is_demo && (
                    <div>
                      <label className={labelCls}>Plan Duration (Months)</label>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {MONTH_PRESETS.map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => selectMonths(m)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition tabular-nums ${
                              safeMonths === m
                                ? 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {m} mo
                          </button>
                        ))}
                        <input
                          type="number"
                          min={1}
                          max={24}
                          aria-label="Custom months"
                          className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-medium text-slate-900 outline-none focus:border-slate-900 tabular-nums"
                          value={form.plan_months}
                          onChange={(e) => selectMonths(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  {/* Apply Offer Dropdown */}
                  {!form.is_demo && evaluatedOffers.length > 0 && (
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                        <Tag size={11} /> Apply Offer (Optional)
                      </label>
                      <select
                        className={inputCls}
                        value={form.offerIdx}
                        onChange={(e) => setForm({ ...form, offerIdx: e.target.value })}
                      >
                        <option value="">No offer — Standard ({fmtINR(baseTotal)})</option>
                        {evaluatedOffers.map(({ idx, offer, eligible, reason, finalPrice }) => (
                          <option key={idx} value={String(idx)} disabled={!eligible}>
                            {offer.label}
                            {offer.new_only ? ' (New)' : ''} —{' '}
                            {eligible ? `${fmtINR(finalPrice)} total` : `Unavailable (${reason})`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Optional Registration Fee Toggle */}
                  {!form.is_demo && configuredRegFee > 0 && (
                    <label className="flex cursor-pointer items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                      <span className="font-medium">
                        Include registration fee ({fmtINR(configuredRegFee)})
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded accent-slate-900"
                        checked={form.include_reg_fee}
                        onChange={(e) =>
                          setForm({ ...form, include_reg_fee: e.target.checked })
                        }
                      />
                    </label>
                  )}

                  {/* Editable Fee + Payment Mode */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>
                        {form.is_demo ? 'Demo Fee (₹)' : 'Plan Fee (₹)'}
                        {discountAmount > 0 && (
                          <span className="ml-1 text-emerald-700">
                            (-{fmtINR(discountAmount)})
                          </span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={0}
                        className={`${inputCls} font-semibold tabular-nums`}
                        value={form.fee_amount}
                        onChange={(e) => setForm({ ...form, fee_amount: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        {isPendingMode ? 'Expected Mode' : 'Payment Mode'}
                      </label>
                      <div className={`grid h-10 gap-0.5 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5 ${isPendingMode ? 'grid-cols-3' : 'grid-cols-4'}`}>
                        {(isPendingMode ? ['Cash', 'UPI', 'Bank'] : ['Cash', 'UPI', 'Bank', 'Split']).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setForm({ ...form, payment_mode: m })}
                            className={`rounded-md text-[11px] font-medium transition ${
                              form.payment_mode === m
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {!isPendingMode && form.payment_mode === 'Split' && (
                    <SplitPaymentInput
                      totalAmount={payableNow}
                      splits={paymentSplits}
                      onChange={setPaymentSplits}
                    />
                  )}

                  {/* Join & Expiry Dates */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className={labelCls}>Join Date</label>
                      <input
                        type="date"
                        className={`${inputCls} text-xs`}
                        value={form.join_date}
                        onChange={(e) => {
                          const val = e.target.value;
                          setForm((p) => ({
                            ...p,
                            join_date: val,
                            expiry_date: !val
                              ? p.expiry_date
                              : p.is_demo
                              ? addDaysInput(val, demoDays)
                              : addMonthsInput(val, safeMonths),
                          }));
                        }}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Expiry Date</label>
                      <input
                        type="date"
                        className={`${inputCls} text-xs`}
                        value={form.expiry_date}
                        onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
                        required
                      />
                    </div>
                  </div>

                  {/* Total Summary */}
                  {!form.is_demo && (
                    <div
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-xs ${
                        isPendingMode
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : 'border-slate-200 bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span>
                        {isPendingMode ? 'Pending approval · ' : ''}
                        {safeMonths} mo · {fmtINR(feeNum)}
                        {regFeeApplied > 0 ? ` + ${fmtINR(regFeeApplied)} reg` : ''} ·{' '}
                        {form.payment_mode}
                      </span>
                      <span className="text-sm font-semibold tabular-nums">
                        {fmtINR(totalPayable)}
                      </span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={
                      busy ||
                      (!nonReservedMode && !isSplitActive && starts.length === 0) ||
                      (!isPendingMode && form.payment_mode === 'Split' && !splitCheck.valid)
                    }
                    className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      isPendingMode
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-slate-900 hover:bg-slate-800'
                    }`}
                  >
                    {busy && <Loader2 size={15} className="animate-spin" />}
                    {form.is_demo
                      ? `Start ${demoDays}-Day Demo`
                      : isPendingMode
                      ? `Save Pending Admission · ${fmtINR(totalPayable)}`
                      : `Confirm Admission · ${fmtINR(totalPayable)}`}
                  </button>
                </form>
              )}
          </div>
        </div>
      </div>

      {detailStudentId && (
        <StudentDetailModal
          studentId={detailStudentId}
          onClose={() => setDetailStudentId(null)}
          onChanged={(res) => {
            if (res?.seat && String(res.seat._id) === String(seat?._id)) {
              setSeat(res.seat);
            } else if (res?.old_seat && String(res.old_seat._id) === String(seat?._id)) {
              setSeat(res.old_seat);
            }
            if (onChanged) onChanged();
          }}
          onVacated={(res) => {
            setDetailStudentId(null);
            if (res?.seat && String(res.seat._id) === String(seat?._id)) {
              setSeat(res.seat);
            }
            if (onChanged) onChanged();
          }}
        />
      )}
    </>,
    document.body
  );
}