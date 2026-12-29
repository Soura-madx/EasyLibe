import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, RotateCcw, Clock, Hash, Tag } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import SplitPaymentInput, { EMPTY_SPLITS, evaluateSplits } from './SplitPaymentInput.jsx';
import ShiftBlocksEditor from './ShiftBlocksEditor.jsx';
import {
  addMonthsInput,
  applyOffer,
  fmtHour,
  fmtINR,
  freeStarts,
  spaceLabels,
  todayInput,
} from '../utils.js';

const MONTH_PRESETS = [1, 2, 3, 6, 12];

export default function ReopenStudentModal({ student: rawStudent, onClose, onReopened }) {
  // Normalize shape in case parent passes { student: {...}, payments: [...] }
  const student = rawStudent?.student || rawStudent || null;
  const studentId = student?._id || student?.id || null;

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

  const offers = library?.offers || [];

  const getPlanFee = (hrs, isNonRes) => {
    const p = plans.find((x) => Number(x.hours) === Number(hrs));
    if (!p) return Number(student?.fee_amount || 0);
    return isNonRes && Number(p.non_reserved_fee) > 0
      ? Number(p.non_reserved_fee)
      : Number(p.monthly_fee);
  };

  const initialSeatType =
    student?.seat_type === 'non_reserved' ? 'non_reserved' : 'reserved';
  const initialDur = Number(student?.duration_hours || plans[0]?.hours || 12);
  const joinToday = todayInput();

  const [form, setForm] = useState({
    admission_mode: isOwner ? 'paid' : 'pending', // 'paid' | 'pending'
    seat_type: initialSeatType,
    seat_id: '',
    physical_seat_number:
      initialSeatType === 'reserved' && student?.seat_number
        ? String(student.seat_number)
        : '',
    use_split_shift: Array.isArray(student?.shift_blocks) && student.shift_blocks.length > 1,
    shift_blocks:
      Array.isArray(student?.shift_blocks) && student.shift_blocks.length > 0
        ? student.shift_blocks.map((b) => ({
            start_hour: Number(b.start_hour ?? 6),
            duration_hours: Number(b.duration_hours ?? 3),
          }))
        : [
            {
              start_hour: Number(student?.start_hour ?? 6),
              duration_hours: Math.min(6, initialDur),
            },
          ],
    duration_hours: initialDur,
    start_hour: Number(student?.start_hour ?? 0),
    plan_months: 1,
    offerIdx: '',
    fee_amount: String(getPlanFee(initialDur, initialSeatType === 'non_reserved')),
    payment_mode: 'Cash',
    join_date: joinToday,
    expiry_date: addMonthsInput(joinToday, 1),
  });

  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [paymentSplits, setPaymentSplits] = useState(EMPTY_SPLITS);

  const nonReservedMode = form.seat_type === 'non_reserved';
  const isSplitActive = !nonReservedMode && form.use_split_shift;
  const isPendingMode = !isOwner || form.admission_mode === 'pending';

  useEffect(() => {
    const branchId = student?.branch_id || activeBranchId;
    if (nonReservedMode || !branchId) return undefined;

    let active = true;
    setSeatsLoading(true);
    api(`/seats?branch_id=${branchId}&filter=all`)
      .then((res) => {
        if (!active) return;
        const list = res.seats || [];
        setSeats(list);
        const preferred =
          list.find((s) => String(s.seat_number) === String(student?.seat_number)) ||
          list.find((s) => freeStarts(s.hours || Array(24).fill(null), form.duration_hours).length > 0) ||
          list[0];
        if (preferred) {
          const starts = freeStarts(preferred.hours || Array(24).fill(null), form.duration_hours);
          setForm((p) => ({
            ...p,
            seat_id: String(preferred._id),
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
  }, [nonReservedMode, student?.branch_id, student?.seat_number, activeBranchId]);

  const selectedSeatObj = useMemo(
    () => seats.find((s) => String(s._id) === String(form.seat_id)) || null,
    [seats, form.seat_id]
  );

  const starts = useMemo(() => {
    if (nonReservedMode) return Array.from({ length: 24 }, (_, i) => i);
    if (!selectedSeatObj) return [];
    return freeStarts(selectedSeatObj.hours || Array(24).fill(null), Number(form.duration_hours));
  }, [nonReservedMode, selectedSeatObj, form.duration_hours]);

  useEffect(() => {
    if (
      !nonReservedMode &&
      !isSplitActive &&
      starts.length > 0 &&
      !starts.includes(Number(form.start_hour))
    ) {
      setForm((p) => ({ ...p, start_hour: starts[0] }));
    }
  }, [starts, nonReservedMode, isSplitActive, form.start_hour]);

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
  const baseTotal = monthlyRate * safeMonths;

  const evaluatedOffers = useMemo(
    () =>
      offers.map((o, idx) => {
        const minM = Number(o.min_months || 1);
        const slotHrs = Number(o.hours || 0);
        let reason = '';
        if (slotHrs > 0 && slotHrs !== Number(form.duration_hours)) {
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
    [offers, form.duration_hours, safeMonths, baseTotal]
  );

  const selectedOffer =
    form.offerIdx !== ''
      ? evaluatedOffers.find((e) => String(e.idx) === String(form.offerIdx) && e.eligible) || null
      : null;

  useEffect(() => {
    if (form.offerIdx !== '' && !selectedOffer) {
      setForm((p) => ({ ...p, offerIdx: '', fee_amount: String(baseTotal) }));
      return;
    }
    const nextFee = selectedOffer ? selectedOffer.finalPrice : baseTotal;
    setForm((p) => ({ ...p, fee_amount: String(nextFee) }));
  }, [baseTotal, selectedOffer?.idx, selectedOffer?.finalPrice]);

  const feeNum = Math.max(0, Number(form.fee_amount) || 0);
  const discountAmount = Math.max(0, baseTotal - feeNum);

  const selectMonths = (m) => {
    const val = m === '' ? '' : Math.max(1, Math.min(24, Number(m)));
    setForm((p) => ({
      ...p,
      plan_months: val,
      expiry_date: !val ? p.expiry_date : addMonthsInput(p.join_date, val),
    }));
  };

  const splitCheck = evaluateSplits(!isPendingMode ? form.payment_mode : 'Cash', paymentSplits, feeNum);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!studentId) {
      toast.err('Student ID missing. Please close and reopen this modal.');
      return;
    }

    if (!nonReservedMode) {
      if (!form.seat_id) {
        toast.err(`Select a ${labels.unit.toLowerCase()}.`);
        return;
      }
      if (!isSplitActive && starts.length === 0) {
        toast.err(`No free ${form.duration_hours}h slot on this ${labels.unit.toLowerCase()}.`);
        return;
      }
      if (isSplitActive && (!form.shift_blocks || form.shift_blocks.length === 0)) {
        toast.err('Add at least one split shift slot.');
        return;
      }
    }

    const physicalNum = form.physical_seat_number.trim();
    if (
      !nonReservedMode &&
      physicalNum !== '' &&
      (!/^\d+$/.test(physicalNum) || Number(physicalNum) <= 0)
    ) {
      toast.err('Enter a valid positive physical seat number.');
      return;
    }

    if (!isPendingMode && form.payment_mode === 'Split' && !splitCheck.valid) {
      toast.err(`Split payment must use at least 2 modes and total ${fmtINR(feeNum)}.`);
      return;
    }
    setBusy(true);
    try {
      const payload = {
        seat_type: form.seat_type,
        seat_id: nonReservedMode ? null : form.seat_id,
        ...(nonReservedMode
          ? {}
          : {
              physical_seat_number: physicalNum
                ? Number(physicalNum)
                : Number(selectedSeatObj?.seat_number || student?.seat_number),
              seat_number: physicalNum
                ? Number(physicalNum)
                : Number(selectedSeatObj?.seat_number || student?.seat_number),
            }),
        admission_mode: isPendingMode ? 'pending' : 'paid',
        payment_status: isPendingMode ? 'pending' : 'paid',
        duration_hours: effectiveDuration,
        start_hour: isSplitActive
          ? Number(form.shift_blocks[0]?.start_hour ?? 0)
          : Number(form.duration_hours) >= 24
          ? 0
          : Number(form.start_hour),
        ...(isSplitActive ? { shift_blocks: form.shift_blocks } : {}),
        plan_months: safeMonths,
        fee_amount: feeNum,
        offer_label: selectedOffer?.offer?.label || '',
        discount_amount: discountAmount,
        payment_mode: splitCheck.payment_mode,
        ...(splitCheck.payment_splits ? { payment_splits: splitCheck.payment_splits } : {}),
        join_date: form.join_date,
        expiry_date: form.expiry_date,
      };

      const res = await api(`/students/${studentId}/reopen`, {
        method: 'POST',
        body: payload,
      });

      toast.ok(
        isPendingMode
          ? `${student?.name || 'Student'} reopened as Pending approval.`
          : `${student?.name || 'Student'} reopened successfully.`
      );
      if (onReopened) onReopened(res);
      onClose();
    } catch (err) {
      toast.err(err.message || 'Could not reopen student.');
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';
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
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
              <RotateCcw size={16} /> Reopen {student?.name || 'Student'}
            </h2>
            {student?.phone && (
              <p className="mt-0.5 text-xs text-slate-500">{student.phone}</p>
            )}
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

        <form onSubmit={handleSubmit} className="flex-1 space-y-3.5 overflow-y-auto p-5 pb-8">
          {/* Reopen Mode: Paid vs Pending Approval (Owner Only; Staff always Pending) */}
          {!isOwner ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              Staff Reopen: Student will go to <strong>Pending</strong> for Owner approval.
            </div>
          ) : (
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
              Paid Reopen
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

          {/* Seat Type Toggle */}
          {hasReserveNonReserve && (
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
              <button
                type="button"
                onClick={() => setForm((p) => ({ ...p, seat_type: 'reserved' }))}
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  !nonReservedMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Reserved {labels.unit}
              </button>
              <button
                type="button"
                onClick={() =>
                  setForm((p) => ({ ...p, seat_type: 'non_reserved', use_split_shift: false }))
                }
                className={`rounded-md py-1.5 text-xs font-medium transition ${
                  nonReservedMode ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                Non-Reserved
              </button>
            </div>
          )}

          {/* Seat Number (Quota Slot auto-selected in background) */}
          {!nonReservedMode && (
            <div>
              <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Hash size={11} /> {labels.unit} Number *
              </label>
              <input
                type="number"
                min={1}
                max={9999}
                required
                className={`${inputCls} tabular-nums`}
                placeholder="e.g. 39"
                value={form.physical_seat_number}
                onChange={(e) => {
                  const val = e.target.value;
                  const match = seats.find((s) => String(s.seat_number) === String(val));
                  setForm((p) => ({
                    ...p,
                    physical_seat_number: val,
                    seat_id: match ? String(match._id) : p.seat_id,
                  }));
                }}
              />
            </div>
          )}

          {/* Shift Timing */}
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
                      setForm((p) => ({ ...p, use_split_shift: e.target.checked }))
                    }
                  />
                  Split Shift
                </label>
              )}
            </div>

            <div>
              <label className={labelCls}>Shift Plan</label>
              <select
                className={inputCls}
                value={form.duration_hours}
                onChange={(e) => setForm((p) => ({ ...p, duration_hours: Number(e.target.value) }))}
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
                onChange={(nextBlocks) => setForm((p) => ({ ...p, shift_blocks: nextBlocks }))}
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
                      onChange={(e) => setForm({ ...form, start_hour: Number(e.target.value) })}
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

          {/* Months */}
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
                className="h-8 w-16 rounded-lg border border-slate-200 bg-white px-2 text-center text-xs font-medium text-slate-900 outline-none focus:border-slate-900 tabular-nums"
                value={form.plan_months}
                onChange={(e) => selectMonths(e.target.value)}
              />
            </div>
          </div>

          {/* Offers */}
          {evaluatedOffers.length > 0 && (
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
                    {offer.label} — {eligible ? `${fmtINR(finalPrice)} total` : `Unavailable (${reason})`}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Fee + Mode */}
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className={labelCls}>
                Fee (₹)
                {discountAmount > 0 && (
                  <span className="ml-1 text-emerald-700">(-{fmtINR(discountAmount)})</span>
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
              totalAmount={feeNum}
              splits={paymentSplits}
              onChange={setPaymentSplits}
            />
          )}

          {/* Dates */}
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
                    expiry_date: val ? addMonthsInput(val, safeMonths) : p.expiry_date,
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

          <button
            type="submit"
            disabled={busy || (!nonReservedMode && !isSplitActive && starts.length === 0) || (!isPendingMode && form.payment_mode === 'Split' && !splitCheck.valid)}
            className={`flex h-10 w-full items-center justify-center gap-2 rounded-lg text-sm font-medium text-white shadow-xs transition disabled:cursor-not-allowed disabled:opacity-50 ${
              isPendingMode
                ? 'bg-amber-600 hover:bg-amber-700'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {busy && <Loader2 size={15} className="animate-spin" />}
            {isPendingMode
              ? `Save Pending Reopen · ${fmtINR(feeNum)}`
              : `Confirm Reopen · ${fmtINR(feeNum)}`}
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}