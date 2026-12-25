import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageCircle, Send, Loader2, CheckCircle2, Users } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from './Toast.jsx';
import { fmtDate, fmtINR } from '../utils.js';

function getStudentStage(st) {
  if (st?.payment_status === 'pending' || st?.status === 'pending') return 'pending';
  if (st?.is_demo && st?.color_status !== 'expired') return 'demo';
  if (st?.color_status === 'expired') return 'expired';
  if (st?.color_status === 'expiring') return 'expiring';
  return 'active';
}

export default function BulkReminderModal({ students = [], library, onClose }) {
  const { activeBranchId } = useAuth();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [force, setForce] = useState(false);
  const [result, setResult] = useState(null);

  const dueList = useMemo(() => {
    return students.filter((st) => {
      const stage = getStudentStage(st);
      return (
        stage === 'pending' ||
        stage === 'expired' ||
        stage === 'expiring' ||
        stage === 'demo'
      );
    });
  }, [students]);

  const handleOneTapSend = async () => {
    if (dueList.length === 0 || busy) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await api('/whatsapp/bulk-remind', {
        method: 'POST',
        body: {
          branch_id: activeBranchId || null,
          force,
        },
      });
      setResult(res);
      toast.ok(
        `Sent: ${res.sent ?? 0}${res.failed ? ` · Failed: ${res.failed}` : ''}`
      );
    } catch (err) {
      toast.err(
        err.message || 'WhatsApp is not connected. Please scan QR in Settings first.'
      );
    } finally {
      setBusy(false);
    }
  };

  const stageBadge = (stage) => {
    switch (stage) {
      case 'pending':
        return 'border-amber-200 bg-amber-50 text-amber-800';
      case 'expired':
        return 'border-rose-200 bg-rose-50 text-rose-700';
      case 'expiring':
        return 'border-orange-200 bg-orange-50 text-orange-700';
      case 'demo':
        return 'border-sky-200 bg-sky-50 text-sky-700';
      default:
        return 'border-slate-200 bg-slate-50 text-slate-600';
    }
  };

  return createPortal(
    <div
      data-modal-open="true"
      className="fixed inset-0 z-[10000] flex items-end justify-center bg-slate-950/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-2xl border border-slate-200 bg-white shadow-2xl sm:max-w-lg sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold tracking-tight text-slate-900">
              <MessageCircle size={17} className="text-emerald-600" />
              One-Tap Bulk Reminders
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Pending, Expired, Expiring &amp; Demo ({dueList.length} students)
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

        {/* One-Tap Send Action */}
        <div className="space-y-2.5 border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          {result ? (
            <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-800">
              <span className="flex items-center gap-1.5 font-medium">
                <CheckCircle2 size={15} />
                Done! Sent: {result.sent ?? 0}
                {result.skipped ? ` · Skipped: ${result.skipped}` : ''}
                {result.failed ? ` · Failed: ${result.failed}` : ''}
              </span>
              <button
                type="button"
                onClick={onClose}
                className="font-semibold underline"
              >
                Close
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                disabled={busy || dueList.length === 0}
                onClick={handleOneTapSend}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 text-sm font-medium text-white shadow-xs transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {busy ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    Sending via connected WhatsApp...
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    Send All Reminders ({dueList.length})
                  </>
                )}
              </button>
              <label className="flex cursor-pointer items-center justify-center gap-1.5 text-[11px] text-slate-500">
                <input
                  type="checkbox"
                  className="accent-emerald-600"
                  checked={force}
                  onChange={(e) => setForce(e.target.checked)}
                />
                Force resend (even if already reminded today)
              </label>
            </>
          )}
        </div>

        {/* Preview List */}
        <div className="flex-1 overflow-y-auto p-4">
          {dueList.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <Users size={24} className="mb-2 text-slate-300" />
              <p className="text-xs font-medium text-slate-500">
                No due reminders right now.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {dueList.map((st) => {
                const stage = getStudentStage(st);
                const id = st._id || st.id;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {st.name}
                        </p>
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${stageBadge(
                            stage
                          )}`}
                        >
                          {stage}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-500 tabular-nums">
                        {st.seat_type === 'non_reserved'
                          ? 'Non-Reserved'
                          : `Seat #${st.seat_number ?? '-'}`}{' '}
                        · {fmtINR(st.fee_amount)} · Exp {fmtDate(st.expiry_date)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}