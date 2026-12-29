import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Loader2,
  Phone,
  Calendar,
  IndianRupee,
  RotateCcw,
  Building2,
  MessageCircle,
  RefreshCw,
  Tag,
  Clock,
  AlertCircle,
  Pencil,
  LogOut,
  Save,
  ArrowLeftRight,
  CheckCircle2,
  Trash2,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import SplitPaymentInput, { EMPTY_SPLITS, evaluateSplits } from './SplitPaymentInput.jsx';
import {
  applyOffer,
  fmtDate,
  fmtHour,
  fmtINR,
  freeStarts,
  spaceLabels,
  waStatusLink,
} from '../utils.js';
import { getShiftHoursText, getShiftTimingText } from '../utils/studentFormat.js';

const MONTH_PRESETS = [1, 2, 3, 6, 12];

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function previewExpiry(currentExpiry, months) {
  const now = new Date();
  const base =
    currentExpiry && new Date(currentExpiry) > now ? new Date(currentExpiry) : now;
  const next = new Date(base);
  next.setMonth(next.getMonth() + Math.max(1, Number(months) || 1));
  return next;
}

function buildFallbackWaUrl(payment, student, library) {
  const phone = payment?.student_phone || student?.phone || '';
  const clean = String(phone).replace(/\D/g, '').slice(-10);
  if (clean.length !== 10) return '';
  const name = payment?.student_name || student?.name || 'Student';
  const amount = fmtINR(payment?.amount ?? student?.fee_amount);
  const exp = fmtDate(payment?.expiry_date ?? student?.expiry_date);
  const receipt = payment?.receipt_no ? ` (${payment.receipt_no})` : '';
  const msg = `Namaste ${name}, thank you for your payment of ${amount}${receipt} at ${library?.name || 'Library'}. Your membership is valid till ${exp}.`;
  return `https://wa.me/91${clean}?text=${encodeURIComponent(msg)}`;
}

function getReceiptWaUrl(payment, student, library) {
  try {
    if (typeof waStatusLink === 'function') {
      const merged = {
        ...student,
        ...payment,
        student_name: payment?.student_name || student?.name,
        student_phone: payment?.student_phone || student?.phone,
        seat_number: payment?.seat_number ?? student?.seat_number,
        seat_type: payment?.seat_type ?? student?.seat_type,
        expiry_date: payment?.expiry_date ?? student?.expiry_date,
      };
      const url = waStatusLink(merged, library, merged);
      if (url) return url;
    }
  } catch {
    // Fallback below
  }
  return buildFallbackWaUrl(payment, student, library);
}

function freeStartsForStudent(seat, duration, excludeStudentId) {
  const dur = Number(duration) || 12;
  const rawHours = seat?.hours || Array(24).fill(null);
  const filteredHours = rawHours.map((slot) =>
    slot && excludeStudentId && String(slot.student_id) === String(excludeStudentId)
      ? null
      : slot
  );
  return freeStarts(filteredHours, dur);
}

function formatStudentShift(student) {
  if (!student) return '—';
  const timing = getShiftTimingText(student);
  const hrs = getShiftHoursText(student);
  return timing === '24h Full Day' ? timing : `${timing} (${hrs})`;
}

export default function StudentDetailModal({
  studentId,
  onClose,
  onReopenClick,
  onRenewed,
  onChanged,
  onVacated,
  fallbackPayment = null,
  fallbackPayments = null,
}) {
  const { user, library, activeBranchId, can } = useAuth();
  const isOwner = user?.role === 'owner';
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const hasReserveNonReserve = Boolean(library?.features?.reserve_non_reserve);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadErr, setLoadErr] = useState('');
  const [tab, setTab] = useState('history'); // 'history' | 'renew' | 'shift' | 'edit'
  const [confirmVacate, setConfirmVacate] = useState(false);
  const [vacateBusy, setVacateBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [approveBusy, setApproveBusy] = useState(false);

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

  const getPlanFee = useCallback(
    (hrs, isNonRes) => {
      const found = plans.find((p) => Number(p.hours) === Number(hrs));
      if (!found) { const st = data?.student; const f = Number(st?.fee_amount || 0); const m = Math.max(1, Number(st?.plan_months) || 1); return m > 1 ? Math.round(f / m) : f; }
      return isNonRes && Number(found.non_reserved_fee) > 0
        ? Number(found.non_reserved_fee)
        : Number(found.monthly_fee);
    },
    [plans, data?.student?.fee_amount]
  );

  // Renew state
  const [months, setMonths] = useState(1);
  const [offerIdx, setOfferIdx] = useState('');
  const [feeAmount, setFeeAmount] = useState('');
  const [lateFee, setLateFee] = useState('0');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [renewSplits, setRenewSplits] = useState(EMPTY_SPLITS);
  const [renewBusy, setRenewBusy] = useState(false);

  // Shared Shift/Seat Picker state
  const [changeShiftInRenew, setChangeShiftInRenew] = useState(false);
  const [nextSeatType, setNextSeatType] = useState('reserved');
  const [nextDuration, setNextDuration] = useState(12);
  const [nextSeatId, setNextSeatId] = useState('');
  const [nextStartHour, setNextStartHour] = useState(0);
  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [seatsErr, setSeatsErr] = useState('');

  // Standalone Shift state
  const [shiftExtraFee, setShiftExtraFee] = useState('0');
  const [shiftPayMode, setShiftPayMode] = useState('Cash');
  const [shiftBusy, setShiftBusy] = useState(false);

  // Edit Details state
  const [editForm, setEditForm] = useState({ name: '', phone: '', email: '', notes: '' });
  const [editBusy, setEditBusy] = useState(false);

  const notifyChanged = (res) => {
    if (onChanged) onChanged(res);
    else if (onRenewed) onRenewed(res);
  };

  const loadDetails = useCallback(async () => {
    if (!studentId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadErr('');
    try {
      const res = await api(`/students/${studentId}/details`);
      setData(res);
    } catch (err) {
      setLoadErr(err.message || 'Could not load student details.');
    } finally {
      setLoading(false);
    }
  }, [studentId]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const student = data?.student || null;
  const isPending = Boolean(
    student && (student.payment_status === 'pending' || student.status === 'pending')
  );
  const canRenew = Boolean(student && student.status === 'active' && !isPending && isOwner);
  const canShift = Boolean(student && student.status === 'active' && can('can_assign_student'));
  const canEdit = Boolean(student && can('can_assign_student'));
  const canVacate = Boolean(student && student.status === 'active' && can('can_vacate_student'));

  useEffect(() => {
    if (!student) return;
    const isNonRes = student.seat_type === 'non_reserved';
    const dur = Number(student.duration_hours || plans[0]?.hours || 12);
    setChangeShiftInRenew(false);
    setConfirmVacate(false);
    setMonths(1);
    setOfferIdx('');
    setNextSeatType(isNonRes ? 'non_reserved' : 'reserved');
    setNextDuration(dur);
    setNextSeatId(student.seat_id ? String(student.seat_id._id || student.seat_id) : '');
    setNextStartHour(Number(student.start_hour || 0));
    setShiftExtraFee('0');

    setEditForm({
      name: student.name || '',
      phone: student.phone || '',
      email: student.email || '',
      notes: student.notes || '',
    });

    const grace = Number(library?.late_fee_grace_days ?? 5);
    const defaultLate =
      !student.is_demo && Number(student.days_left) < -grace
        ? Number(library?.late_fee_amount || 0)
        : 0;
    setLateFee(String(defaultLate));

    const rawPerMo = Number(student.plan_months) > 1 ? Math.round(Number(student.fee_amount || 0) / Number(student.plan_months)) : Number(student.fee_amount || 0);
    const monthly = getPlanFee(dur, isNonRes) || rawPerMo;
    setFeeAmount(String(monthly));
  }, [
    student?._id,
    student?.expiry_date,
    student?.duration_hours,
    student?.start_hour,
    student?.seat_id,
    student?.seat_type,
    student?.name,
    student?.phone,
    library?.late_fee_grace_days,
    library?.late_fee_amount,
  ]);

  useEffect(() => {
    setTab('history');
  }, [studentId]);

  const needSeats = Boolean(
    student &&
      nextSeatType === 'reserved' &&
      (tab === 'shift' || (tab === 'renew' && changeShiftInRenew))
  );

  useEffect(() => {
    if (!needSeats || !student) return undefined;
    const branchId = student.branch_id || activeBranchId;
    if (!branchId) return undefined;

    let active = true;
    setSeatsLoading(true);
    setSeatsErr('');
    api(`/seats?branch_id=${branchId}&filter=all`)
      .then((res) => {
        if (!active) return;
        const list = res.seats || [];
        setSeats(list);
        const preferred =
          list.find((s) => String(s._id) === String(nextSeatId)) ||
          list.find((s) => freeStartsForStudent(s, nextDuration, student._id).length > 0) ||
          list[0];
        if (preferred) {
          setNextSeatId(String(preferred._id));
          const starts = freeStartsForStudent(preferred, nextDuration, student._id);
          if (starts.length > 0 && !starts.includes(Number(nextStartHour))) {
            setNextStartHour(starts[0]);
          }
        }
      })
      .catch((err) => {
        if (active) setSeatsErr(err.message || 'Could not load seats.');
      })
      .finally(() => {
        if (active) setSeatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [needSeats, student?._id, activeBranchId]);

  const effectiveSeatType =
    tab === 'shift' || (tab === 'renew' && changeShiftInRenew)
      ? nextSeatType
      : student?.seat_type || 'reserved';
  const effectiveDuration =
    tab === 'shift' || (tab === 'renew' && changeShiftInRenew)
      ? Number(nextDuration)
      : Number(student?.duration_hours || 12);

  const selectedSeatObj = useMemo(
    () => seats.find((s) => String(s._id) === String(nextSeatId)) || null,
    [seats, nextSeatId]
  );

  const availableStarts = useMemo(() => {
    if (nextSeatType === 'non_reserved') return Array.from({ length: 24 }, (_, i) => i);
    if (!needSeats || !selectedSeatObj || !student) return [];
    return freeStartsForStudent(selectedSeatObj, effectiveDuration, student._id);
  }, [nextSeatType, needSeats, selectedSeatObj, effectiveDuration, student]);

  useEffect(() => {
    if (
      needSeats &&
      availableStarts.length > 0 &&
      !availableStarts.includes(Number(nextStartHour))
    ) {
      setNextStartHour(availableStarts[0]);
    }
  }, [availableStarts, needSeats, nextStartHour]);

  const monthlyRate = useMemo(() => {
    if (!student) return 0;
    const isNonRes = effectiveSeatType === 'non_reserved';
    const planRate = getPlanFee(effectiveDuration, isNonRes);
    if (planRate > 0) return planRate;
    return Number(student.fee_amount || 0);
  }, [student, effectiveSeatType, effectiveDuration, getPlanFee]);

  const safeMonths = Math.max(1, Number(months) || 1);
  const baseTotal = monthlyRate * safeMonths;

  const evaluatedOffers = useMemo(
    () =>
      offers.map((o, idx) => {
        const minM = Number(o.min_months || 1);
        const slotHrs = Number(o.hours || 0);
        let reason = '';
        if (o.new_only) reason = 'New admissions only';
        else if (slotHrs > 0 && slotHrs !== effectiveDuration) reason = `Only for ${slotHrs}h plan`;
        else if (safeMonths < minM) reason = `Min ${minM} month${minM > 1 ? 's' : ''}`;
        const calc = applyOffer(baseTotal, o);
        return {
          idx,
          offer: o,
          eligible: !reason,
          reason,
          finalPrice: calc.total,
        };
      }),
    [offers, effectiveDuration, safeMonths, baseTotal]
  );

  const selectedOfferEntry =
    offerIdx !== ''
      ? evaluatedOffers.find((e) => String(e.idx) === String(offerIdx) && e.eligible) || null
      : null;

  useEffect(() => {
    if (!student) return;
    if (offerIdx !== '' && !selectedOfferEntry) {
      setOfferIdx('');
      setFeeAmount(String(baseTotal));
      return;
    }
    const nextPrice = selectedOfferEntry ? selectedOfferEntry.finalPrice : baseTotal;
    setFeeAmount(String(nextPrice));
  }, [baseTotal, selectedOfferEntry?.idx, selectedOfferEntry?.finalPrice]);

  const discountAmount = Math.max(0, baseTotal - (Number(feeAmount) || 0));
  const lateFeeNum = Math.max(0, Number(lateFee) || 0);
  const totalPayable = Math.max(0, Number(feeAmount) || 0) + lateFeeNum;
  const renewSplitCheck = evaluateSplits(paymentMode, renewSplits, totalPayable);

  const handleApprovePayment = async () => {
    if (!student) return;
    setApproveBusy(true);
    try {
      const res = await api(`/students/${student._id}/approve-payment`, {
        method: 'POST',
        body: {
          amount: Number(student.fee_amount || 0),
          payment_mode: student.payment_mode || 'Cash',
        },
      });
      toast.ok(`${student.name} payment approved & marked Active.`);
      await loadDetails();
      notifyChanged(res);
    } catch (err) {
      toast.err(err.message || 'Could not approve payment.');
    } finally {
      setApproveBusy(false);
    }
  };

  const handleRenewSubmit = async (e) => {
    e.preventDefault();
    if (!student) return;
    if (changeShiftInRenew && nextSeatType === 'reserved') {
      if (!nextSeatId) {
        toast.err(`Please select a ${labels.unit.toLowerCase()}.`);
        return;
      }
      if (availableStarts.length === 0) {
        toast.err(`No free ${nextDuration}h slot on this ${labels.unit.toLowerCase()}.`);
        return;
      }
    }

    if (paymentMode === 'Split' && !renewSplitCheck.valid) {
      toast.err(`Split payment must use at least 2 modes and total ${fmtINR(totalPayable)}.`);
      return;
    }
    setRenewBusy(true);
    try {
      const payload = {
        months: safeMonths,
        amount: Math.max(0, Number(feeAmount) || 0),
        late_fee: lateFeeNum,
        payment_mode: renewSplitCheck.payment_mode,
        ...(renewSplitCheck.payment_splits ? { payment_splits: renewSplitCheck.payment_splits } : {}),
        offer_label: selectedOfferEntry?.offer?.label || '',
        discount_amount: discountAmount,
        ...(changeShiftInRenew
          ? {
              seat_type: nextSeatType,
              seat_id: nextSeatType === 'reserved' ? nextSeatId : null,
              start_hour: Number(nextDuration) >= 24 ? 0 : Number(nextStartHour),
              duration_hours: Number(nextDuration),
            }
          : {}),
      };

      const res = await api(`/students/${student._id}/renew`, {
        method: 'POST',
        body: payload,
      });

      toast.ok(
        res.receipt_sent
          ? 'Renewed & WhatsApp receipt sent.'
          : changeShiftInRenew
          ? 'Membership renewed with updated shift.'
          : 'Membership renewed successfully.'
      );
      await loadDetails();
      setChangeShiftInRenew(false);
      setRenewSplits(EMPTY_SPLITS);
      setTab('history');
      notifyChanged(res);
    } catch (err) {
      toast.err(err.message);
    } finally {
      setRenewBusy(false);
    }
  };

  const handleShiftSubmit = async (e) => {
    e.preventDefault();
    if (!student) return;
    if (nextSeatType === 'reserved') {
      if (!nextSeatId) {
        toast.err(`Please select a ${labels.unit.toLowerCase()}.`);
        return;
      }
      if (availableStarts.length === 0) {
        toast.err(`No free ${nextDuration}h slot on this ${labels.unit.toLowerCase()}.`);
        return;
      }
    }

    setShiftBusy(true);
    try {
      const res = await api(`/students/${student._id}/change-shift`, {
        method: 'POST',
        body: {
          seat_type: nextSeatType,
          seat_id: nextSeatType === 'reserved' ? nextSeatId : null,
          start_hour: Number(nextDuration) >= 24 ? 0 : Number(nextStartHour),
          duration_hours: Number(nextDuration),
          extra_amount: Math.max(0, Number(shiftExtraFee) || 0),
          payment_mode: shiftPayMode,
        },
      });
      toast.ok(
        res.receipt_sent
          ? 'Shift updated & WhatsApp receipt sent.'
          : 'Shift updated successfully.'
      );
      await loadDetails();
      setTab('history');
      notifyChanged(res);
    } catch (err) {
      toast.err(err.message);
    } finally {
      setShiftBusy(false);
    }
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (!student) return;
    if (!editForm.name.trim()) {
      toast.err('Name cannot be empty.');
      return;
    }
    if (editForm.phone.replace(/\D/g, '').length !== 10) {
      toast.err('Enter a valid 10-digit WhatsApp number.');
      return;
    }

    setEditBusy(true);
    try {
      const res = await api(`/students/${student._id}`, {
        method: 'PUT',
        body: {
          name: editForm.name.trim(),
          phone: editForm.phone,
          email: editForm.email.trim(),
          notes: editForm.notes.trim(),
        },
      });
      toast.ok(`${labels.member} details updated.`);
      await loadDetails();
      setTab('history');
      notifyChanged(res);
    } catch (err) {
      toast.err(err.message);
    } finally {
      setEditBusy(false);
    }
  };

  const handleVacate = async () => {
    if (!student) return;
    setVacateBusy(true);
    try {
      const res = await api(`/students/${student._id}/vacate`, { method: 'POST' });
      toast.ok(`${student.name} moved to Vacated tab.`);
      setConfirmVacate(false);
      if (onVacated) onVacated(res);
      else {
        notifyChanged(res);
        onClose();
      }
    } catch (err) {
      toast.err(err.message);
    } finally {
      setVacateBusy(false);
    }
  };

  const handlePermanentDelete = async () => {
    if (!student || !isOwner) return;
    setDeleteBusy(true);
    try {
      const res = await api(`/students/${student._id}`, { method: 'DELETE' });
      toast.ok(`${student.name} permanently deleted.`);
      setConfirmDelete(false);
      if (onVacated) onVacated(res);
      else {
        notifyChanged(res);
        onClose();
      }
    } catch (err) {
      toast.err(err.message || 'Could not delete student.');
    } finally {
      setDeleteBusy(false);
    }
  };

  const historyList =
    data?.payments || fallbackPayments || (fallbackPayment ? [fallbackPayment] : []);
  const displayName = student?.name || fallbackPayment?.student_name || 'Student';
  const displayPhone = student?.phone || fallbackPayment?.student_phone || '';
  const totalPaid =
    data?.total_paid ?? historyList.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  const badgeCls = !student
    ? 'border-slate-200 bg-slate-100 text-slate-600'
    : isPending
    ? 'border-amber-200 bg-amber-50 text-amber-800'
    : student.status === 'vacated'
    ? 'border-slate-200 bg-slate-100 text-slate-600'
    : student.color_status === 'expired'
    ? 'border-rose-200 bg-rose-50 text-rose-700'
    : student.color_status === 'expiring'
    ? 'border-amber-200 bg-amber-50 text-amber-700'
    : student.is_demo
    ? 'border-sky-200 bg-sky-50 text-sky-700'
    : 'border-emerald-200 bg-emerald-50 text-emerald-700';

  const inputCls =
    'h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';
  const labelCls = 'mb-1 block text-[11px] font-medium text-slate-500';

  const tabs = [
    { key: 'history', label: 'History', icon: IndianRupee, show: true },
    { key: 'renew', label: 'Renew', icon: RefreshCw, show: canRenew },
    { key: 'shift', label: 'Shift', icon: ArrowLeftRight, show: canShift },
    { key: 'edit', label: 'Edit', icon: Pencil, show: canEdit },
  ].filter((t) => t.show);

  const quickWaUrl = displayPhone
    ? waStatusLink(student || fallbackPayment, library, null)
    : '';

  const renderShiftPicker = () => (
    <div className="space-y-3">
      {hasReserveNonReserve && (
        <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 bg-slate-100 p-0.5">
          <button
            type="button"
            onClick={() => setNextSeatType('reserved')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              nextSeatType === 'reserved'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Reserved {labels.unit}
          </button>
          <button
            type="button"
            onClick={() => setNextSeatType('non_reserved')}
            className={`rounded-md py-1.5 text-xs font-medium transition ${
              nextSeatType === 'non_reserved'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600'
            }`}
          >
            Non-Reserved
          </button>
        </div>
      )}

      <div
        className={`grid grid-cols-1 gap-2.5 ${nextSeatType === 'reserved' ? 'sm:grid-cols-2' : ''}`}
      >
        <div>
          <label className={labelCls}>New Shift Plan</label>
          <select
            className={inputCls}
            value={nextDuration}
            onChange={(e) => setNextDuration(Number(e.target.value))}
          >
            {plans.map((p) => (
              <option key={p.hours} value={p.hours}>
                {p.hours} hrs —{' '}
                {fmtINR(
                  nextSeatType === 'non_reserved' && Number(p.non_reserved_fee) > 0
                    ? p.non_reserved_fee
                    : p.monthly_fee
                )}
                /mo
              </option>
            ))}
          </select>
        </div>

        {nextSeatType === 'reserved' && (
          <div>
            <label className={labelCls}>{labels.unit}</label>
            {seatsLoading ? (
              <div className="flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-400">
                <Loader2 size={13} className="animate-spin" /> Loading...
              </div>
            ) : seatsErr ? (
              <p className="text-[11px] font-medium text-rose-600">{seatsErr}</p>
            ) : (
              <select
                className={inputCls}
                value={nextSeatId}
                onChange={(e) => setNextSeatId(e.target.value)}
                required
              >
                {seats.map((s) => {
                  const ok = freeStartsForStudent(s, nextDuration, student._id).length > 0;
                  const isCurrent =
                    String(s._id) === String(student.seat_id?._id || student.seat_id || '');
                  return (
                    <option key={s._id} value={s._id}>
                      {labels.unit} #{s.seat_number}
                      {isCurrent ? ' (Current)' : ''}
                      {ok ? '' : ' — No free slot'}
                    </option>
                  );
                })}
              </select>
            )}
          </div>
        )}
      </div>

      {Number(nextDuration) < 24 && (
        <div>
          <label className={labelCls}>New Time Slot</label>
          {availableStarts.length === 0 ? (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-800">
              Selected {labels.unit.toLowerCase()} doesn&apos;t have a free {nextDuration}h window.
              Pick another {labels.unit.toLowerCase()}.
            </p>
          ) : (
            <select
              className={inputCls}
              value={nextStartHour}
              onChange={(e) => setNextStartHour(Number(e.target.value))}
            >
              {availableStarts.map((h) => (
                <option key={h} value={h}>
                  {fmtHour(h)} – {fmtHour(h + Number(nextDuration))}
                </option>
              ))}
            </select>
          )}
        </div>
      )}
    </div>
  );

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold tracking-tight text-slate-900">
            {labels.member} Details
          </h2>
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
          {loading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="animate-spin text-slate-400" size={22} />
            </div>
          ) : (
            <div className="space-y-4">
              {loadErr && (
                <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <AlertCircle size={14} className="mt-0.5 shrink-0" />
                  <span>{loadErr} (Showing available payment snapshot.)</span>
                </div>
              )}

              {/* Profile Card */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-semibold text-white">
                      {getInitials(displayName)}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{displayName}</p>
                      {displayPhone && (
                        <a
                          href={`tel:${displayPhone}`}
                          className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-900 tabular-nums"
                        >
                          <Phone size={11} className="text-slate-400" /> {displayPhone}
                        </a>
                      )}
                      {(data?.branch || student || fallbackPayment) && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                          <Building2 size={11} className="text-slate-400" />
                          <span>
                            {data?.branch?.name ? `${data.branch.name} · ` : ''}
                            {(student?.seat_type || fallbackPayment?.seat_type) === 'non_reserved'
                              ? 'Non-Reserved'
                              : `${labels.unit} #${student?.seat_number ?? fallbackPayment?.seat_number ?? '-'}`}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  {student && (
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${badgeCls}`}
                    >
                      {isPending
                        ? 'Pending'
                        : student.status === 'vacated'
                        ? 'Vacated'
                        : student.is_demo && student.color_status !== 'expired'
                        ? 'Demo'
                        : student.color_status}
                    </span>
                  )}
                </div>

                {/* Metadata Strip */}
                <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-lg border border-slate-200/80 bg-white p-3 text-xs">
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      Shift
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800">
                      {formatStudentShift(student)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      Expiry
                    </p>
                    <p className="mt-0.5 font-medium text-slate-800 tabular-nums">
                      {fmtDate(student?.expiry_date || fallbackPayment?.expiry_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                      Total Paid
                    </p>
                    <p className="mt-0.5 font-semibold text-emerald-700 tabular-nums">
                      {fmtINR(totalPaid)}
                    </p>
                  </div>
                </div>

                {/* Approve Payment Button (Pending stage) */}
                {student && isPending && isOwner && (
                  <button
                    type="button"
                    disabled={approveBusy}
                    onClick={handleApprovePayment}
                    className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2.5 text-xs font-medium text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {approveBusy ? (
                      <Loader2 size={14} className="animate-spin" />
                    ) : (
                      <CheckCircle2 size={14} />
                    )}
                    Approve Payment · {fmtINR(student.fee_amount)}
                  </button>
                )}

                {/* Quick Actions Row */}
                {student && student.status === 'active' && (
                  <div className="mt-2.5">
                    {confirmVacate ? (
                      <div className="rounded-lg border border-rose-200 bg-rose-50/80 p-2.5">
                        <p className="text-xs font-medium text-rose-800">
                          Vacate <b>{student.name}</b>? Record stays saved in the Vacated tab for
                          reopening later.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            disabled={vacateBusy}
                            onClick={handleVacate}
                            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-600 py-1.5 text-xs font-medium text-white disabled:opacity-60"
                          >
                            {vacateBusy && <Loader2 size={12} className="animate-spin" />}
                            Yes, Vacate
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmVacate(false)}
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        {quickWaUrl && (
                          <a
                            href={quickWaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-white py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-50"
                          >
                            <MessageCircle size={13} /> WhatsApp Status
                          </a>
                        )}
                        {canVacate && (
                          <button
                            type="button"
                            onClick={() => setConfirmVacate(true)}
                            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white py-2 text-xs font-medium text-rose-600 transition hover:border-rose-200 hover:bg-rose-50"
                          >
                            <LogOut size={13} /> Vacate
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {student?.status === 'vacated' && onReopenClick && (
                  <button
                    type="button"
                    onClick={() => onReopenClick(data)}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 text-xs font-medium text-white transition hover:bg-slate-800"
                  >
                    <RotateCcw size={13} /> Reopen with Previous Data
                  </button>
                )}

                {/* Owner-Only Permanent Delete (Active, Pending, or Vacated) */}
                {student && isOwner && (
                  <div className="mt-2.5">
                    {confirmDelete ? (
                      <div className="rounded-lg border border-rose-300 bg-rose-50 p-2.5">
                        <p className="text-xs font-medium text-rose-900">
                          Permanently DELETE <b>{student.name}</b>? This will erase the student and
                          their payment records forever.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button
                            type="button"
                            disabled={deleteBusy}
                            onClick={handlePermanentDelete}
                            className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-rose-600 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            {deleteBusy ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <Trash2 size={12} />
                            )}
                            Yes, Delete Forever
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(false)}
                            className="rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmVacate(false);
                          setConfirmDelete(true);
                        }}
                        className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-white py-2 text-xs font-medium text-rose-600 transition hover:bg-rose-50"
                      >
                        <Trash2 size={13} /> Delete Permanently (Owner Only)
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Segmented Tabs */}
              {tabs.length > 1 && (
                <div className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-slate-200/80 bg-slate-100/80 p-1">
                  {tabs.map(({ key, label, icon: Icon }) => {
                    const active = tab === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setTab(key)}
                        className={`flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-2 text-xs font-medium transition ${
                          active
                            ? key === 'renew'
                              ? 'bg-slate-900 text-white shadow-xs'
                              : 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        <Icon size={13} />
                        {label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Tab 1: Payment History */}
              {tab === 'history' && (
                <div>
                  <h3 className="mb-2.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <IndianRupee size={12} /> Payment History ({historyList.length})
                  </h3>

                  {historyList.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
                      No payments recorded yet.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                      {historyList.map((p) => {
                        const waUrl = getReceiptWaUrl(p, student, library);
                        return (
                          <div
                            key={p._id}
                            className="flex items-start justify-between gap-3 px-3.5 py-3 text-xs"
                          >
                            <div className="min-w-0 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold capitalize text-slate-900">
                                  {String(p.type || 'payment').replace('_', ' ')}
                                </span>
                                <span className="text-slate-300">·</span>
                                <span className="font-medium text-slate-600">{p.payment_mode}</span>
                                {p.receipt_no && (
                                  <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                                    {p.receipt_no}
                                  </span>
                                )}
                                {p.months > 1 && (
                                  <span className="rounded-md bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700">
                                    {p.months} mo
                                  </span>
                                )}
                              </div>

                              <p className="flex flex-wrap items-center gap-x-1.5 text-[11px] text-slate-500">
                                <span className="inline-flex items-center gap-1">
                                  <Calendar size={10} className="text-slate-400" />
                                  {fmtDate(p.paid_at)}
                                </span>
                                {p.late_fee > 0 && (
                                  <span className="font-medium text-rose-600">
                                    · Fine {fmtINR(p.late_fee)}
                                  </span>
                                )}
                                {p.collected_by && <span>· by {p.collected_by}</span>}
                              </p>

                              {(p.join_date || p.expiry_date) && (
                                <p className="text-[11px] text-slate-400 tabular-nums">
                                  {p.join_date ? `From ${fmtDate(p.join_date)}` : ''}
                                  {p.join_date && p.expiry_date ? ' → ' : ''}
                                  {p.expiry_date ? `Till ${fmtDate(p.expiry_date)}` : ''}
                                </p>
                              )}

                              {p.note && (
                                <p className="text-[11px] italic text-slate-400">{p.note}</p>
                              )}
                            </div>

                            <div className="flex shrink-0 items-center gap-2">
                              <span className="text-[13px] font-semibold text-emerald-700 tabular-nums">
                                {fmtINR(p.amount)}
                              </span>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Send receipt on WhatsApp"
                                  className="flex h-7 w-7 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition hover:bg-emerald-600 hover:text-white"
                                >
                                  <MessageCircle size={13} />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Renew Membership */}
              {tab === 'renew' && canRenew && (
                <form onSubmit={handleRenewSubmit} className="space-y-4">
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-medium text-slate-700">Renewal Duration</label>
                      <span className="text-[11px] font-medium text-slate-500 tabular-nums">
                        New expiry:{' '}
                        <span className="font-semibold text-slate-900">
                          {fmtDate(previewExpiry(student.expiry_date, safeMonths))}
                        </span>
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {MONTH_PRESETS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMonths(m)}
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
                        value={months}
                        onChange={(e) =>
                          setMonths(e.target.value === '' ? '' : Math.max(1, Number(e.target.value)))
                        }
                      />
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5">
                    <label className="flex cursor-pointer items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                        <Clock size={14} className="text-slate-600" />
                        Change shift / {labels.unit.toLowerCase()}
                      </span>
                      <input
                        type="checkbox"
                        className="h-4 w-4 rounded accent-slate-900"
                        checked={changeShiftInRenew}
                        onChange={(e) => setChangeShiftInRenew(e.target.checked)}
                      />
                    </label>
                    {changeShiftInRenew && (
                      <div className="mt-3 border-t border-slate-200/80 pt-3">
                        {renderShiftPicker()}
                      </div>
                    )}
                  </div>

                  {evaluatedOffers.length > 0 && (
                    <div>
                      <label className="mb-1 flex items-center gap-1.5 text-xs font-medium text-slate-700">
                        <Tag size={12} className="text-slate-500" /> Apply Offer (Optional)
                      </label>
                      <select
                        className={inputCls}
                        value={offerIdx}
                        onChange={(e) => setOfferIdx(e.target.value)}
                      >
                        <option value="">No offer — Standard ({fmtINR(baseTotal)})</option>
                        {evaluatedOffers.map(({ idx, offer, eligible, reason, finalPrice }) => (
                          <option key={idx} value={String(idx)} disabled={!eligible}>
                            {offer.label} —{' '}
                            {eligible ? `${fmtINR(finalPrice)} total` : `Unavailable (${reason})`}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>
                        Renewal Fee (₹)
                        {discountAmount > 0 && (
                          <span className="ml-1 text-emerald-700">(-{fmtINR(discountAmount)})</span>
                        )}
                      </label>
                      <input
                        type="number"
                        min={0}
                        className={`${inputCls} font-semibold tabular-nums`}
                        value={feeAmount}
                        onChange={(e) => setFeeAmount(e.target.value)}
                        required
                      />
                    </div>
                    <div>
                      <label className={labelCls}>
                        Late Fine (₹)
                        {!student.is_demo &&
                          Number(student.days_left) < -Number(library?.late_fee_grace_days ?? 5) && (
                            <span className="ml-1 text-rose-600">
                              (Overdue {Math.abs(Number(student.days_left))}d)
                            </span>
                          )}
                      </label>
                      <input
                        type="number"
                        min={0}
                        className={`${inputCls} font-semibold tabular-nums`}
                        value={lateFee}
                        onChange={(e) => setLateFee(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <label className={labelCls}>Payment Mode</label>
                    <div className="grid grid-cols-4 gap-1 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
                      {['Cash', 'UPI', 'Bank', 'Split'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setPaymentMode(m)}
                          className={`rounded-md py-1.5 text-xs font-medium transition ${
                            paymentMode === m
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  </div>

                  {paymentMode === 'Split' && (
                    <SplitPaymentInput
                      totalAmount={totalPayable}
                      splits={renewSplits}
                      onChange={setRenewSplits}
                    />
                  )}

                  <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
                    <span className="text-slate-500">
                      {safeMonths} mo · {fmtINR(feeAmount)}
                      {lateFeeNum > 0 ? ` + ${fmtINR(lateFeeNum)} fine` : ''} · {paymentMode}
                    </span>
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      {fmtINR(totalPayable)}
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      renewBusy ||
                      (changeShiftInRenew && nextSeatType === 'reserved' && availableStarts.length === 0) ||
                      (paymentMode === 'Split' && !renewSplitCheck.valid)
                    }
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {renewBusy ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <RefreshCw size={14} />
                    )}
                    Confirm Renewal · {fmtINR(totalPayable)}
                  </button>
                </form>
              )}

              {/* Tab 3: Standalone Shift Change */}
              {tab === 'shift' && canShift && (
                <form onSubmit={handleShiftSubmit} className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600">
                    Current:{' '}
                    <b className="text-slate-900">
                      {student.seat_type === 'non_reserved'
                        ? 'Non-Reserved'
                        : `${labels.unit} #${student.seat_number}`}
                    </b>{' '}
                    · {formatStudentShift(student)}
                  </div>

                  {renderShiftPicker()}

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Extra Upgrade Fee (₹)</label>
                      <input
                        type="number"
                        min={0}
                        className={`${inputCls} font-semibold tabular-nums`}
                        placeholder="0"
                        value={shiftExtraFee}
                        onChange={(e) => setShiftExtraFee(e.target.value)}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Payment Mode</label>
                      <div className="grid h-10 grid-cols-3 gap-0.5 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
                        {['Cash', 'UPI', 'Bank'].map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setShiftPayMode(m)}
                            className={`rounded-md text-[11px] font-medium transition ${
                              shiftPayMode === m
                                ? 'bg-white text-slate-900 shadow-xs'
                                : 'text-slate-600'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400">
                    Leave extra fee at ₹0 for a free shift/seat switch. Entering an amount creates
                    a Shift Upgrade receipt in payment history.
                  </p>

                  <button
                    type="submit"
                    disabled={
                      shiftBusy ||
                      (nextSeatType === 'reserved' && availableStarts.length === 0)
                    }
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {shiftBusy ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <ArrowLeftRight size={14} />
                    )}
                    Update Shift &amp; {labels.unit}
                  </button>
                </form>
              )}

              {/* Tab 4: Edit Student Details */}
              {tab === 'edit' && canEdit && (
                <form onSubmit={handleEditSubmit} className="space-y-3.5">
                  <div>
                    <label className={labelCls}>Full Name *</label>
                    <input
                      className={inputCls}
                      value={editForm.name}
                      onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>WhatsApp Phone (10 digits) *</label>
                    <input
                      className={`${inputCls} tabular-nums`}
                      maxLength={10}
                      inputMode="numeric"
                      value={editForm.phone}
                      onChange={(e) =>
                        setEditForm({
                          ...editForm,
                          phone: e.target.value.replace(/\D/g, ''),
                        })
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Email (Optional)</label>
                    <input
                      type="email"
                      className={inputCls}
                      placeholder="student@example.com"
                      value={editForm.email}
                      onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Notes (Optional)</label>
                    <textarea
                      rows={3}
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
                      placeholder="Exam prep, ID reference, locker notes..."
                      value={editForm.notes}
                      onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={editBusy}
                    className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60"
                  >
                    {editBusy ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Save size={14} />
                    )}
                    Save Changes
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}