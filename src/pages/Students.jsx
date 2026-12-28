import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  X,
  Phone,
  Calendar,
  RotateCcw,
  RefreshCw,
  UserX,
  ChevronRight,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';
import Pagination from '../components/Pagination.jsx';
import StudentDetailModal from '../components/StudentDetailModal.jsx';
import ReopenStudentModal from '../components/ReopenStudentModal.jsx';
import { fmtDate, fmtINR, spaceLabels } from '../utils.js';

const PAGE_SIZE = 16;

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function Students() {
  const { library, activeBranchId, can } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);

  const [students, setStudents] = useState([]);
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [reopenTarget, setReopenTarget] = useState(null);

  const load = useCallback(
    async (silent = false) => {
      if (!activeBranchId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await api(
          `/students?branch_id=${activeBranchId}&status=vacated&q=${encodeURIComponent(q)}`
        );
        setStudents(res.students || []);
      } catch (e) {
        toast.err(e.message);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeBranchId, q]
  );

  useEffect(() => {
    const t = setTimeout(() => load(false), 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => setPage(1), [q, activeBranchId]);

  const totalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const paged = useMemo(
    () => students.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [students, page]
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Page Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Vacated {labels.members}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {students.length} past record{students.length === 1 ? '' : 's'} saved — click any
              card to review history, edit contact, or reopen
            </p>
          </div>

          <button
            type="button"
            onClick={() => load(true)}
            disabled={refreshing || loading}
            className="flex h-9 w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Search + Records Card */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col gap-2 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={`Search vacated ${labels.members.toLowerCase()} by name, phone or ${labels.unit.toLowerCase()}...`}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:bg-white"
              />
              {q && (
                <button
                  type="button"
                  onClick={() => setQ('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X size={13} />
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-400">
              {can('can_reopen_student')
                ? 'Tap a card to reopen with previous history'
                : 'View-only archive'}
            </p>
          </div>

          <div className="p-4">
            {loading ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-24 animate-pulse rounded-xl border border-slate-200/70 bg-slate-100/70"
                  />
                ))}
              </div>
            ) : paged.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 py-14 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-400">
                  <UserX size={18} />
                </span>
                <p className="mt-3 text-sm font-medium text-slate-700">
                  No vacated {labels.members.toLowerCase()}
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  {q
                    ? 'No vacated record matched your search.'
                    : `Vacated ${labels.members.toLowerCase()} will appear here with full history so you can reopen them anytime.`}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {paged.map((s) => (
                  <button
                    key={s._id}
                    type="button"
                    onClick={() => setDetailId(s._id)}
                    className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-200/90 bg-white p-4 text-left transition hover:border-slate-400 hover:bg-slate-50/60 hover:shadow-xs active:scale-[0.99]"
                  >
                    <div className="flex w-full items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-xs font-semibold text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white">
                          {getInitials(s.name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">{s.name}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-500 tabular-nums">
                            <Phone size={11} className="text-slate-400" /> {s.phone}
                          </p>
                        </div>
                      </div>

                      <span className="shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                        {s.seat_type === 'non_reserved'
                          ? 'Non-Res'
                          : `${labels.unit} #${s.seat_number || '-'}`}
                      </span>
                    </div>

                    <div className="flex w-full items-center justify-between border-t border-slate-100 pt-2.5 text-[11px] text-slate-500">
                      <span className="flex items-center gap-1 tabular-nums">
                        <Calendar size={11} className="text-slate-400" />
                        Vacated {fmtDate(s.vacated_at || s.updatedAt)}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {fmtINR(Number(s.plan_months) > 1 ? Math.round(Number(s.fee_amount || 0) / Number(s.plan_months)) : Number(s.fee_amount || 0))}
                        </span>
                        {can('can_reopen_student') ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-white">
                            <RotateCcw size={10} /> Reopen
                          </span>
                        ) : (
                          <ChevronRight size={14} className="text-slate-300" />
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        <Pagination
          page={page}
          totalPages={totalPages}
          totalItems={students.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </main>

      {detailId && (
        <StudentDetailModal
          studentId={detailId}
          onClose={() => setDetailId(null)}
          onChanged={() => load(true)}
          onReopenClick={
            can('can_reopen_student')
              ? (detail) => {
                  setDetailId(null);
                  setReopenTarget(detail);
                }
              : null
          }
        />
      )}

      {reopenTarget && (
        <ReopenStudentModal
          student={reopenTarget?.student || reopenTarget}
          onClose={() => setReopenTarget(null)}
          onReopened={() => {
            setReopenTarget(null);
            load(true);
          }}
        />
      )}
    </div>
  );
}