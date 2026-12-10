import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Loader2, Phone, Calendar, IndianRupee, RotateCcw, Building2, MessageCircle } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { fmtDate, fmtINR, slotLabel, waStatusLink } from '../utils.js';

export default function StudentDetailModal({ studentId, onClose, onReopenClick }) {
  const { library } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api(`/students/${studentId}/details`)
      .then(setData)
      .finally(() => setLoading(false));
  }, [studentId]);

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[9999] flex items-end justify-center bg-slate-950/60 sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-[#E6ECF5] p-5 pb-10 shadow-2xl sm:max-w-lg sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Student Profile &amp; Payments</h2>
          <button onClick={onClose} className="rounded-xl bg-white p-2 text-slate-600 shadow-xs">
            <X size={18} />
          </button>
        </div>

        {loading || !data ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-slate-600" />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-2xl bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-base font-extrabold text-slate-900">{data.student.name}</p>
                  <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-slate-500">
                    <Phone size={12} /> {data.student.phone}
                  </p>
                  {data.branch && (
                    <p className="mt-0.5 flex items-center gap-1 text-xs font-semibold text-indigo-600">
                      <Building2 size={12} /> {data.branch.name} •{' '}
                      {data.student.seat_type === 'non_reserved'
                        ? 'Non-Reserved'
                        : `Seat #${data.student.seat_number}`}
                    </p>
                  )}
                </div>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                    data.student.status === 'vacated'
                      ? 'bg-slate-200 text-slate-700'
                      : data.student.color_status === 'expired'
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-emerald-100 text-emerald-700'
                  }`}
                >
                  {data.student.status === 'vacated' ? 'Vacated' : data.student.color_status}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-2.5 text-xs">
                <div>
                  <p className="text-[10px] text-slate-400">Shift</p>
                  <p className="font-bold text-slate-800">{slotLabel(data.student)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Expiry</p>
                  <p className="font-bold text-slate-800">{fmtDate(data.student.expiry_date)}</p>
                </div>
                <div>
                  <p className="text-[10px] text-slate-400">Total Paid</p>
                  <p className="font-extrabold text-emerald-700">{fmtINR(data.total_paid)}</p>
                </div>
              </div>

              <div className="mt-3 flex gap-2">
                <a
                  href={waStatusLink(data.student, library)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white"
                >
                  <MessageCircle size={14} /> Send Status on WhatsApp
                </a>
                {data.student.status === 'vacated' && onReopenClick && (
                  <button
                    onClick={() => onReopenClick(data)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 py-2.5 text-xs font-bold text-white"
                  >
                    <RotateCcw size={14} /> Reopen
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-4 shadow-xs">
              <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-500">
                <IndianRupee size={13} /> Payment History ({data.payments.length})
              </h3>
              {data.payments.length === 0 ? (
                <p className="py-4 text-center text-xs text-slate-400">No payments recorded yet.</p>
              ) : (
                <div className="space-y-2">
                  {data.payments.map((p) => (
                    <div
                      key={p._id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2.5 text-xs"
                    >
                      <div>
                        <p className="font-bold capitalize text-slate-800">
                          {p.type} • {p.payment_mode}{' '}
                          {p.receipt_no && <span className="text-[10px] text-indigo-600">({p.receipt_no})</span>}
                        </p>
                        <p className="flex items-center gap-1 text-[11px] text-slate-500">
                          <Calendar size={11} /> {fmtDate(p.paid_at)} • by {p.collected_by}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-extrabold text-emerald-700 tabular-nums">
                          {fmtINR(p.amount)}
                        </span>
                        <a
                          href={waStatusLink(data.student, library, p)}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg bg-emerald-100 p-1.5 text-emerald-700"
                          title="Send receipt on WhatsApp"
                        >
                          <MessageCircle size={13} />
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
