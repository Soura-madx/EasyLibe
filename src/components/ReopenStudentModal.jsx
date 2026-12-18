import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, RotateCcw, Clock, Calendar, AlertCircle } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import {
  addMonthsInput,
  fmtDate,
  fmtINR,
  freeStarts,
  slotLabel,
  spaceLabels,
  todayInput,
} from '../utils.js';

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

function doesSlotFit(seat, startHour, durationHours) {
  if (!seat?.hours) return true;
  if (durationHours >= 24) return seat.hours.every((h) => !h);
  return freeStarts(seat.hours, durationHours).includes(startHour);
}

export default function ReopenStudentModal({ detail, onClose, onReopened }) {
  const { library, activeBranchId } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const st = detail.student;

  const prevStart = Number(st.start_hour || 0);
  const prevDur = Number(st.duration_hours || 12);

  const [seats, setSeats] = useState([]);
  const [seatsLoading, setSeatsLoading] = useState(true);
  const [seatsError, setSeatsError] = useState('');
  const [seatType, setSeatType] = useState(st.seat_type || 'reserved');
  const [seatId, setSeatId] = useState('');
  const [fee, setFee] = useState(String(st.fee_amount || 900));
  const [mode, setMode] = useState('Cash');
  const [joinDate, setJoinDate] = useState(todayInput());
  const [expiryDate, setExpiryDate] = useState(addMonthsInput(todayInput(), 1));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!activeBranchId) {
      setSeats([]);
      setSeatId('');
      setSeatsLoading(false);
      return undefined;
    }

    let active = true;
    setSeatsLoading(true);
    setSeatsError('');

    api(`/seats?branch_id=${activeBranchId}&filter=available`)
      .then((res) => {
        if (!active) return;
        const list = res.seats || [];
        setSeats(list);
        const compatible = list.find((s) => doesSlotFit(s, prevStart, prevDur));
        setSeatId((compatible || list[0])?._id || '');
      })
      .catch((err) => {
        if (!active) return;
        setSeatsError(err.message || 'Could not load available seats.');
      })
      .finally(() => {
        if (active) setSeatsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeBranchId, prevStart, prevDur]);

  const selectedSeat = seats.find((s) => s._id === seatId);
  const slotFits =
    seatType !== 'reserved' || !selectedSeat || doesSlotFit(selectedSeat, prevStart, prevDur);

  const submit = async (e) => {
    e.preventDefault();
    if (seatType === 'reserved' && !seatId) {
      toast.err(`Please select an available ${labels.unit.toLowerCase()}.`);
      return;
    }

    setBusy(true);
    try {
      const res = await api(`/students/${st._id}/reopen`, {
        method: 'POST',
        body: {
          branch_id: activeBranchId,
          seat_type: seatType,
          seat_id: seatType === 'reserved' ? seatId : null,
          start_hour: st.start_hour,
          duration_hours: st.duration_hours,
          plan_months: 1,
          fee_amount: Number(fee),
          payment_mode: mode,
          join_date: joinDate,
          expiry_date: expiryDate,
        },
      });
      toast.ok(
        res.receipt_sent
          ? `${st.name} reopened & WhatsApp receipt sent.`
          : `${st.name} reopened successfully.`
      );
      onReopened();
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  const inputCls =
    'w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10';
  const labelCls = 'mb-1 block text-[11px] font-medium text-slate-500';
  const cannotSubmit = busy || (seatType === 'reserved' && (seatsLoading || !seatId));

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[10001] flex items-end justify-center bg-slate-950/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-md sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-semibold tracking-tight text-slate-900">
              Reopen {labels.member}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Restore previous record with a new {labels.unit.toLowerCase()} and billing cycle
            </p>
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
        <div className="flex-1 space-y-4 overflow-y-auto p-5 pb-8">
          {/* Student History Summary */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-xs font-semibold text-white">
                  {getInitials(st.name)}
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{st.name}</p>
                  <p className="text-xs text-slate-500 tabular-nums">{st.phone}</p>
                </div>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-[10px] font-medium uppercase tracking-wide text-slate-400">
                  Prev Paid
                </p>
                <p className="text-sm font-semibold text-emerald-700 tabular-nums">
                  {fmtINR(detail.total_paid)}
                </p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-200/70 pt-2.5 text-[11px] text-slate-500">
              <span className="flex items-center gap-1.5">
                <Clock size={12} className="text-slate-400" />
                {slotLabel(st)}
              </span>
              <span className="flex items-center gap-1.5">
                <Calendar size={12} className="text-slate-400" />
                Vacated {fmtDate(st.vacated_at)}
              </span>
            </div>
          </div>

          <form onSubmit={submit} className="space-y-3.5">
            {/* Reserved / Non-Reserved Segmented Switch */}
            {library?.features?.reserve_non_reserve && (
              <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
                <button
                  type="button"
                  onClick={() => setSeatType('reserved')}
                  className={`rounded-md py-1.5 text-xs font-medium transition ${
                    seatType === 'reserved'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Reserved {labels.unit}
                </button>
                <button
                  type="button"
                  onClick={() => setSeatType('non_reserved')}
                  className={`rounded-md py-1.5 text-xs font-medium transition ${
                    seatType === 'non_reserved'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Non-Reserved
                </button>
              </div>
            )}

            {/* Seat Selector */}
            {seatType === 'reserved' && (
              <div>
                <label className={labelCls}>Select Available {labels.unit}</label>
                {seatsLoading ? (
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-500">
                    <Loader2 size={13} className="animate-spin text-slate-400" />
                    Loading available {labels.units.toLowerCase()}...
                  </div>
                ) : seatsError ? (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>{seatsError}</span>
                  </div>
                ) : seats.length === 0 ? (
                  <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    <AlertCircle size={14} className="shrink-0" />
                    <span>
                      No available {labels.units.toLowerCase()} right now
                      {library?.features?.reserve_non_reserve
                        ? ' — switch to Non-Reserved instead.'
                        : '.'}
                    </span>
                  </div>
                ) : (
                  <>
                    <select
                      className={inputCls}
                      value={seatId}
                      onChange={(e) => setSeatId(e.target.value)}
                      required
                    >
                      {seats.map((s) => {
                        const fits = doesSlotFit(s, prevStart, prevDur);
                        return (
                          <option key={s._id} value={s._id}>
                            {labels.unit} #{s.seat_number} ({s.free_hours}h free
                            {fits ? '' : ' · shift overlaps'})
                          </option>
                        );
                      })}
                    </select>
                    {!slotFits && (
                      <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-amber-700">
                        <AlertCircle size={12} className="shrink-0" />
                        Previous shift ({slotLabel(st)}) overlaps on this {labels.unit.toLowerCase()}. Pick another seat.
                      </p>
                    )}
                  </>
                )}
              </div>
            )}

            {/* Fee & Payment Mode */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Fee Amount (₹)</label>
                <input
                  type="number"
                  min={0}
                  className={`${inputCls} font-semibold tabular-nums`}
                  value={fee}
                  onChange={(e) => setFee(e.target.value)}
                  required
                />
              </div>

              <div>
                <label className={labelCls}>Payment Mode</label>
                <div className="grid grid-cols-3 gap-1 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
                  {['Cash', 'UPI', 'Bank'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMode(m)}
                      className={`rounded-md py-1.5 text-xs font-medium transition ${
                        mode === m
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

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Rejoin Date</label>
                <input
                  type="date"
                  className={`${inputCls} text-xs`}
                  value={joinDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setJoinDate(val);
                    if (val) setExpiryDate(addMonthsInput(val, 1));
                  }}
                  required
                />
              </div>
              <div>
                <label className={labelCls}>New Expiry</label>
                <input
                  type="date"
                  className={`${inputCls} text-xs`}
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={cannotSubmit}
              className="mt-1 flex w-full items-center justify-center gap-2 rounded-lg bg-slate-900 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
              Confirm Reopen
            </button>
          </form>
        </div>
      </div>
    </div>,
    document.body
  );
}