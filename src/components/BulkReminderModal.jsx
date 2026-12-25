import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, MessageCircle, Check, Users } from 'lucide-react';
import { fmtDate, fmtINR, waStatusLink } from '../utils.js';

const STAGE_OPTIONS = [
  { key: 'all', label: 'All Due', color: 'bg-slate-900 text-white border-slate-900' },
  { key: 'pending', label: 'Pending', color: 'bg-amber-500 text-white border-amber-500' },
  { key: 'expired', label: 'Expired', color: 'bg-rose-600 text-white border-rose-600' },
  { key: 'expiring', label: 'Expiring', color: 'bg-orange-500 text-white border-orange-500' },
  { key: 'demo', label: 'Demo', color: 'bg-sky-600 text-white border-sky-600' },
];

function getStudentStage(st) {
  if (st?.payment_status === 'pending' || st?.status === 'pending') return 'pending';
  if (st?.is_demo && st?.color_status !== 'expired') return 'demo';
  if (st?.color_status === 'expired') return 'expired';
  if (st?.color_status === 'expiring') return 'expiring';
  return 'active';
}

export default function BulkReminderModal({ students = [], library, onClose }) {
  const [selectedStages, setSelectedStages] = useState([
    'pending',
    'expired',
    'expiring',
    'demo',
  ]);
  const [sentIds, setSentIds] = useState(() => new Set());

  const counts = useMemo(() => {
    const c = { all: 0, pending: 0, expired: 0, expiring: 0, demo: 0 };
    students.forEach((st) => {
      const stage = getStudentStage(st);
      if (stage === 'pending' || stage === 'expired' || stage === 'expiring' || stage === 'demo') {
        c[stage] += 1;
        c.all += 1;
      }
    });
    return c;
  }, [students]);

  const toggleStage = (key) => {
    if (key === 'all') {
      setSelectedStages((prev) =>
        prev.length === 4 ? [] : ['pending', 'expired', 'expiring', 'demo']
      );
      return;
    }
    setSelectedStages((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const filteredList = useMemo(() => {
    return students.filter((st) => {
      const stage = getStudentStage(st);
      return selectedStages.includes(stage);
    });
  }, [students, selectedStages]);

  const markSent = (id) => {
    setSentIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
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
              Bulk WhatsApp Reminders
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Select stages to filter recipients ({filteredList.length} selected)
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

        {/* Stage Selector Chips */}
        <div className="border-b border-slate-100 bg-slate-50/70 px-5 py-3">
          <div className="flex flex-wrap gap-1.5">
            {STAGE_OPTIONS.map((opt) => {
              const isAll = opt.key === 'all';
              const active = isAll
                ? selectedStages.length === 4
                : selectedStages.includes(opt.key);
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleStage(opt.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                    active
                      ? opt.color
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <span>{opt.label}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                      active ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {counts[opt.key]}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Recipient List */}
        <div className="flex-1 overflow-y-auto p-4">
          {filteredList.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-12 text-center">
              <Users size={24} className="mb-2 text-slate-300" />
              <p className="text-xs font-medium text-slate-500">
                No students in the selected stages.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {filteredList.map((st) => {
                const stage = getStudentStage(st);
                const id = st._id || st.id;
                const url = waStatusLink(st, library, null);
                const isSent = sentIds.has(id);

                return (
                  <div
                    key={id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition ${
                      isSent
                        ? 'border-emerald-200 bg-emerald-50/40'
                        : 'border-slate-200 bg-white'
                    }`}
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

                    {url ? (
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => markSent(id)}
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                          isSent
                            ? 'border border-emerald-200 bg-emerald-100 text-emerald-800'
                            : 'bg-emerald-600 text-white hover:bg-emerald-700'
                        }`}
                      >
                        {isSent ? <Check size={13} /> : <MessageCircle size={13} />}
                        {isSent ? 'Sent' : 'Send'}
                      </a>
                    ) : (
                      <span className="shrink-0 text-[11px] text-slate-400">No phone</span>
                    )}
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