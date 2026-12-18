import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  IndianRupee,
  UserPlus,
  RefreshCw,
  AlertTriangle,
  Search,
  X,
  ChevronRight,
  AlertCircle,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Navbar from '../components/Navbar.jsx';
import Pagination from '../components/Pagination.jsx';
import StudentDetailModal from '../components/StudentDetailModal.jsx';
import { fmtINR, spaceLabels, todayInput } from '../utils.js';

const PAGE_SIZE = 20;

const TYPE_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'join', label: 'Join' },
  { key: 'renew', label: 'Renew' },
  { key: 'reopen', label: 'Reopen' },
  { key: 'late_fine', label: 'Fine' },
];

function getInitials(name) {
  return String(name || 'S')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

export default function Payments() {
  const { library, activeBranchId } = useAuth();
  const labels = spaceLabels(library?.business_type);

  const [month, setMonth] = useState(todayInput().slice(0, 7));
  const [report, setReport] = useState(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(null); // { studentId, fallbackPayment }

  const load = useCallback(
    async (silent = false) => {
      if (!activeBranchId) return;
      if (silent) setRefreshing(true);
      else setLoading(true);
      setError('');
      try {
        const res = await api(`/payments/report?month=${month}&branch_id=${activeBranchId}`);
        setReport(res);
      } catch (err) {
        setError(err.message || 'Could not load payments report.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [month, activeBranchId]
  );

  useEffect(() => {
    setPage(1);
    load(false);
  }, [load]);

  const rawPayments = report?.payments || [];

  // Fallback KPI math if an older backend returns only total/cash/upi/bank
  const kpis = useMemo(() => {
    const totalRevenue =
      report?.total_revenue ??
      report?.total ??
      rawPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const newAdmissions =
      report?.new_admissions ??
      rawPayments
        .filter((p) => p.type === 'join')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const renewals =
      report?.renewals ??
      rawPayments
        .filter((p) => p.type === 'renew' || p.type === 'reopen')
        .reduce((sum, p) => sum + Number(p.amount || 0), 0);
    const lateFines =
      report?.late_fines ??
      rawPayments.reduce(
        (sum, p) =>
          sum + (p.type === 'late_fine' ? Number(p.amount || 0) : Number(p.late_fee || 0)),
        0
      );
    return { totalRevenue, newAdmissions, renewals, lateFines };
  }, [report, rawPayments]);

  // Filter by payment type and search, then group uniquely by student for a clean name grid
  const studentEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = rawPayments.filter((p) => {
      if (typeFilter === 'late_fine') {
        if (p.type !== 'late_fine' && !(Number(p.late_fee || 0) > 0)) return false;
      } else if (typeFilter !== 'all' && p.type !== typeFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(p.student_name || '').toLowerCase().includes(q) ||
        String(p.student_phone || '').toLowerCase().includes(q) ||
        String(p.seat_number || '').includes(q) ||
        String(p.receipt_no || '').toLowerCase().includes(q)
      );
    });

    const map = new Map();
    for (const p of filtered) {
      const key = p.student_id
        ? String(p.student_id)
        : `legacy-${String(p.student_name || '').toLowerCase()}-${String(p.student_phone || '')}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          student_id: p.student_id || null,
          student_name: p.student_name || 'Unknown',
          count: 1,
          latest: p,
          payments: [p],
        });
      } else {
        const existing = map.get(key);
        existing.count += 1;
        existing.payments.push(p);
      }
    }
    return Array.from(map.values());
  }, [rawPayments, search, typeFilter]);

  useEffect(() => {
    setPage(1);
  }, [search, typeFilter]);

  const totalPages = Math.max(1, Math.ceil(studentEntries.length / PAGE_SIZE));
  const paged = useMemo(
    () => studentEntries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [studentEntries, page]
  );

  const cardCls =
    'rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Header */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              Payments &amp; Revenue
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {studentEntries.length} {labels.members.toLowerCase()} · {rawPayments.length}{' '}
              transaction{rawPayments.length === 1 ? '' : 's'} — click any name for full history &amp; renewal
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => load(true)}
              disabled={refreshing || loading}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={13} className={refreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>
            <input
              type="month"
              aria-label="Select month"
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-800 outline-none transition focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10"
              value={month}
              onChange={(e) => setMonth(e.target.value)}
            />
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className={cardCls}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Total Revenue</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
                <IndianRupee size={15} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? '—' : fmtINR(kpis.totalRevenue)}
            </p>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">New Admissions</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
                <UserPlus size={15} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? '—' : fmtINR(kpis.newAdmissions)}
            </p>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Renewals</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
                <RefreshCw size={15} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? '—' : fmtINR(kpis.renewals)}
            </p>
          </div>

          <div className={cardCls}>
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-slate-500">Late Fines</p>
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                <AlertTriangle size={15} />
              </span>
            </div>
            <p className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {loading ? '—' : fmtINR(kpis.lateFines)}
            </p>
          </div>
        </div>

        {/* Name Grid Section */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="no-scrollbar flex items-center gap-0.5 overflow-x-auto rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
              {TYPE_FILTERS.map(({ key, label }) => {
                const active = typeFilter === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setTypeFilter(key)}
                    className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition ${
                      active
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                size={14}
                className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={`Search ${labels.member.toLowerCase()}, phone or receipt...`}
                className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900 focus:bg-white"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>

          {/* Grid Body */}
          <div className="p-4">
            {loading ? (
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {Array.from({ length: 8 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-14 animate-pulse rounded-xl border border-slate-200/70 bg-slate-100/70"
                  />
                ))}
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center rounded-xl border border-rose-200 bg-rose-50/60 py-10 text-center">
                <AlertCircle size={20} className="text-rose-600" />
                <p className="mt-2 text-xs font-medium text-rose-700">{error}</p>
                <button
                  type="button"
                  onClick={() => load(false)}
                  className="mt-3 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50"
                >
                  Retry
                </button>
              </div>
            ) : paged.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-14 text-center">
                <p className="text-sm font-medium text-slate-700">No payments found</p>
                <p className="mt-1 text-xs text-slate-400">
                  {search || typeFilter !== 'all'
                    ? 'Try clearing your search or switching the filter.'
                    : 'Payments recorded this month will appear here.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                {paged.map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() =>
                      setSelected({
                        studentId: entry.student_id,
                        fallbackPayment: entry.latest,
                        fallbackPayments: entry.payments,
                      })
                    }
                    className="group flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-white px-3.5 py-3 text-left transition hover:border-slate-400 hover:bg-slate-50/60 hover:shadow-xs active:scale-[0.99]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-[11px] font-semibold text-slate-700 transition group-hover:bg-slate-900 group-hover:text-white">
                        {getInitials(entry.student_name)}
                      </span>
                      <span className="truncate text-sm font-semibold text-slate-900">
                        {entry.student_name}
                      </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {entry.count > 1 && (
                        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 tabular-nums">
                          {entry.count}
                        </span>
                      )}
                      <ChevronRight
                        size={15}
                        className="text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-slate-700"
                      />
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
          totalItems={studentEntries.length}
          pageSize={PAGE_SIZE}
          onPageChange={setPage}
        />
      </main>

      {selected && (
        <StudentDetailModal
          studentId={selected.studentId}
          fallbackPayment={selected.fallbackPayment}
          fallbackPayments={selected.fallbackPayments}
          onClose={() => setSelected(null)}
          onRenewed={() => load(true)}
        />
      )}
    </div>
  );
}
