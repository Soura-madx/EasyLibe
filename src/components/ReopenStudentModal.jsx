import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, RotateCcw } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import { addMonthsInput, fmtDate, fmtINR, todayInput } from '../utils.js';

export default function ReopenStudentModal({ detail, onClose, onReopened }) {
  const { library, activeBranchId } = useAuth();
  const toast = useToast();
  const st = detail.student;

  const [seats, setSeats] = useState([]);
  const [seatType, setSeatType] = useState(st.seat_type || 'reserved');
  const [seatId, setSeatId] = useState('');
  const [fee, setFee] = useState(String(st.fee_amount || 900));
  const [mode, setMode] = useState('Cash');
  const [joinDate, setJoinDate] = useState(todayInput());
  const [expiryDate, setExpiryDate] = useState(addMonthsInput(todayInput(), 1));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api(`/seats?branch_id=${activeBranchId}&filter=available`).then((res) => {
      setSeats(res.seats || []);
      if (res.seats?.length) setSeatId(res.seats[0]._id);
    });
  }, [activeBranchId]);

  const submit = async (e) => {
    e.preventDefault();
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
          ? `${st.name} reopened & WhatsApp receipt sent!`
          : `${st.name} reopened successfully!`
      );
      onReopened();
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/65 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full rounded-t-3xl bg-[#E6ECF5] p-5 pb-10 shadow-2xl sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">Reopen {st.name}</h2>
            <p className="text-xs text-slate-500">
              Prev total paid: {fmtINR(detail.total_paid)} • Vacated: {fmtDate(st.vacated_at)}
            </p>
          </div>
          <button onClick={onClose} className="rounded-xl bg-white p-2 text-slate-600">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-3 rounded-2xl bg-white p-4 shadow-xs">
          {library?.features?.reserve_non_reserve && (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSeatType('reserved')}
                className={`rounded-xl py-2 text-xs font-bold ${
                  seatType === 'reserved' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Reserved Seat
              </button>
              <button
                type="button"
                onClick={() => setSeatType('non_reserved')}
                className={`rounded-xl py-2 text-xs font-bold ${
                  seatType === 'non_reserved' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                Non-Reserved
              </button>
            </div>
          )}

          {seatType === 'reserved' && (
            <div>
              <label className="text-xs font-bold text-slate-600">Select Available Seat</label>
              <select
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={seatId}
                onChange={(e) => setSeatId(e.target.value)}
                required
              >
                {seats.map((s) => (
                  <option key={s._id} value={s._id}>
                    Seat #{s.seat_number} ({s.free_hours}h free)
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Fee (₹)</label>
              <input
                type="number"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm font-bold"
                value={fee}
                onChange={(e) => setFee(e.target.value)}
                required
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">Mode</label>
              <select
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
              >
                <option value="Cash">Cash</option>
                <option value="UPI">UPI</option>
                <option value="Bank">Bank</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600">Rejoin Date</label>
              <input
                type="date"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                value={joinDate}
                onChange={(e) => {
                  setJoinDate(e.target.value);
                  setExpiryDate(addMonthsInput(e.target.value, 1));
                }}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600">New Expiry</label>
              <input
                type="date"
                className="mt-1 w-full rounded-xl border border-slate-200 px-2.5 py-2 text-xs"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md disabled:opacity-60"
          >
            {busy ? <Loader2 size={15} className="animate-spin" /> : <RotateCcw size={15} />}
            Confirm Reopen
          </button>
        </form>
      </div>
    </div>,
    document.body
  );
}
