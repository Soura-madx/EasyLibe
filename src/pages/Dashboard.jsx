import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';
import SeatModal from '../components/SeatModal.jsx';
import StudentDetailModal from '../components/StudentDetailModal.jsx';
import BulkReminderModal from '../components/BulkReminderModal.jsx';
import { fmtDate, fmtINR, spaceLabels } from '../utils.js';
import { getShiftTimingText } from '../utils/studentFormat.js';

const FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'empty', label: 'Empty' },
  { key: 'occupied', label: 'Occupied' },
  { key: 'pending', label: 'Pending' },
  { key: 'expiring', label: 'Expiring' },
  { key: 'expired', label: 'Expired' },
  { key: 'demo', label: 'Demo' },
];

const DOT_COLOR = {
  active: 'bg-emerald-500',
  expiring: 'bg-amber-400',
  expired: 'bg-rose-500',
  demo: 'bg-sky-500',
  pending: 'bg-amber-500',
};

function getStudentStatusKey(st) {
  if (st?.payment_status === 'pending' || st?.status === 'pending') return 'pending';
  if (st?.is_demo && st?.color_status !== 'expired') return 'demo';
  return st?.color_status || 'active';
}

export default function Dashboard() {
  const { library, activeBranchId, can } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);
  const hasNonReserved = Boolean(library?.features?.reserve_non_reserve);

  const [seats, setSeats] = useState([]);
  const [nonReserved, setNonReserved] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');

  // Modals
  const [activeSeat, setActiveSeat] = useState(null);
  const [showNonResAdd, setShowNonResAdd] = useState(false);
  const [detailStudentId, setDetailStudentId] = useState(null);
  const [showBulkReminder, setShowBulkReminder] = useState(false);

  const loadData = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const [seatRes, nrRes] = await Promise.all([
        api(`/seats?branch_id=${activeBranchId}&filter=all`),
        hasNonReserved
          ? api(`/students?branch_id=${activeBranchId}&seat_type=non_reserved&status=active`).catch(
              () => ({ students: [] })
            )
          : Promise.resolve({ students: [] }),
      ]);
      setSeats(seatRes.seats || []);
      setNonReserved(nrRes.students || []);
    } catch (err) {
      toast.err(err.message || 'Could not load dashboard.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, hasNonReserved]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Combine all active students (Reserved + Non-Reserved) for Bulk Reminders & Counts
  const allActiveStudents = useMemo(() => {
    const reservedStudents = seats.flatMap((seat) =>
      (seat.students || []).map((st) => ({
        ...st,
        seat_number: st.seat_number ?? seat.seat_number,
        seat_type: 'reserved',
      }))
    );
    const nrStudents = (nonReserved || []).map((st) => ({
      ...st,
      seat_type: 'non_reserved',
    }));
    return [...reservedStudents, ...nrStudents];
  }, [seats, nonReserved]);

  const stats = useMemo(() => {
    let pending = 0;
    let expiring = 0;
    let expired = 0;
    let demo = 0;
    allActiveStudents.forEach((st) => {
      const k = getStudentStatusKey(st);
      if (k === 'pending') pending += 1;
      else if (k === 'expiring') expiring += 1;
      else if (k === 'expired') expired += 1;
      else if (k === 'demo') demo += 1;
    });
    const dueCount = pending + expiring + expired + demo;
    return {
      totalSeats: seats.length,
      emptySeats: seats.filter((s) => s.is_empty).length,
      occupiedSeats: seats.filter((s) => !s.is_empty).length,
      activeStudents: allActiveStudents.length,
      pending,
      expiring,
      expired,
      demo,
      dueCount,
    };
  }, [seats, allActiveStudents]);

  const q = search.trim().toLowerCase();

  const filteredSeats = useMemo(() => {
    return seats.filter((seat) => {
      const students = seat.students || [];
      const matchesFilter =
        filter === 'all'
          ? true
          : filter === 'empty'
          ? seat.is_empty
          : filter === 'occupied'
          ? !seat.is_empty
          : students.some((st) => getStudentStatusKey(st) === filter);

      if (!matchesFilter) return false;
      if (!q) return true;

      if (String(seat.seat_number).includes(q)) return true;
      return students.some(
        (st) =>
          String(st.name || '').toLowerCase().includes(q) ||
          String(st.phone || '').includes(q) ||
          String(st.seat_number || '').includes(q)
      );
    });
  }, [seats, filter, q]);

  const filteredNonReserved = useMemo(() => {
    return nonReserved.filter((st) => {
      const k = getStudentStatusKey(st);
      const matchesFilter =
        filter === 'all' || filter === 'occupied' ? true : filter === 'empty' ? false : k === filter;
      if (!matchesFilter) return false;
      if (!q) return true;
      return (
        String(st.name || '').toLowerCase().includes(q) ||
        String(st.phone || '').includes(q)
      );
    });
  }, [nonReserved, filter, q]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        {/* Top Header + Quick Actions */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">
              {labels.unit} Map
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {stats.occupiedSeats}/{stats.totalSeats} {labels.units.toLowerCase()} occupied ·{' '}
              {stats.activeStudents} active {labels.members.toLowerCase()}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowBulkReminder(true)}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
            >
              <MessageCircle size={14} />
              Reminders
              {stats.dueCount > 0 && (
                <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                  {stats.dueCount}
                </span>
              )}
            </button>

            {hasNonReserved && can('can_assign_student') && (
              <button
                type="button"
                onClick={() => setShowNonResAdd(true)}
                className="flex h-9 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-medium text-white transition hover:bg-slate-800"
              >
                <UserPlus size={14} />
                Add Non-Reserved
              </button>
            )}

            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* Stat Strip */}
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: `Total ${labels.units}`, val: stats.totalSeats, key: 'all' },
            { label: 'Empty', val: stats.emptySeats, key: 'empty' },
            { label: 'Pending', val: stats.pending, key: 'pending', cls: 'text-amber-700' },
            { label: 'Expiring', val: stats.expiring, key: 'expiring', cls: 'text-orange-700' },
            { label: 'Expired', val: stats.expired, key: 'expired', cls: 'text-rose-700' },
            { label: 'Demo', val: stats.demo, key: 'demo', cls: 'text-sky-700' },
          ].map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => setFilter(s.key)}
              className={`rounded-xl border p-3 text-left transition ${
                filter === s.key
                  ? 'border-slate-900 bg-white ring-1 ring-slate-900/10'
                  : 'border-slate-200/80 bg-white hover:border-slate-300'
              }`}
            >
              <p className="text-[11px] font-medium text-slate-500">{s.label}</p>
              <p className={`mt-1 text-lg font-semibold tabular-nums ${s.cls || 'text-slate-900'}`}>
                {s.val}
              </p>
            </button>
          ))}
        </div>

        {/* Filter Chips & Search */}
        <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="no-scrollbar flex items-center gap-1 overflow-x-auto">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  filter === f.key
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/70'
                }`}
              >
                {f.label}
              </button>
            ))}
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
              placeholder={`Search ${labels.unit.toLowerCase()} #, name or phone...`}
              className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50/70 pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 outline-none focus:border-slate-900 focus:bg-white"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              >
                <X size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Reserved Seats Grid */}
        {loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="animate-spin text-slate-400" size={24} />
          </div>
        ) : filteredSeats.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white py-12 text-center text-xs text-slate-400">
            No {labels.units.toLowerCase()} match your current filter.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
            {filteredSeats.map((seat) => {
              const students = seat.students || [];
              const hasPending = students.some((st) => getStudentStatusKey(st) === 'pending');

              return (
                <button
                  key={seat._id}
                  type="button"
                  onClick={() => setActiveSeat(seat)}
                  className={`flex flex-col rounded-xl border p-3 text-left transition hover:shadow-sm ${
                    seat.is_empty
                      ? 'border-slate-200/80 bg-white hover:border-slate-400'
                      : hasPending
                      ? 'border-amber-300 bg-amber-50/30 hover:border-amber-400'
                      : 'border-slate-200 bg-white hover:border-slate-400'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900 tabular-nums">
                      #{seat.seat_number}
                    </span>
                    <span className="text-[10px] font-medium text-slate-500 tabular-nums">
                      {seat.is_empty ? 'Free' : `${seat.occupied_hours || 0}/24h`}
                    </span>
                  </div>

                  {/* 24h mini bar */}
                  <div className="mt-2 flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    {(seat.hours || Array(24).fill(null)).map((slot, idx) => {
                      let bg = 'bg-transparent';
                      if (slot) {
                        const match = students.find(
                          (st) => String(st._id) === String(slot.student_id)
                        );
                        const k = getStudentStatusKey(match);
                        bg = DOT_COLOR[k] || 'bg-emerald-500';
                      }
                      return <span key={idx} className={`h-full flex-1 ${bg}`} />;
                    })}
                  </div>

                  {/* Student Names + Split Shift Timing */}
                  <div className="mt-2.5 space-y-1.5">
                    {students.length === 0 ? (
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                        <Plus size={11} /> Assign
                      </span>
                    ) : (
                      students.slice(0, 3).map((st) => {
                        const k = getStudentStatusKey(st);
                        return (
                          <div key={st._id} className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOT_COLOR[k]}`}
                              />
                              <span className="truncate text-xs font-medium text-slate-800">
                                {st.name}
                              </span>
                              {k === 'pending' && (
                                <span className="shrink-0 rounded bg-amber-100 px-1 py-0.5 text-[9px] font-semibold uppercase text-amber-800">
                                  P
                                </span>
                              )}
                            </div>
                            <p className="truncate pl-3 text-[10px] text-slate-500">
                              {getShiftTimingText(st)}
                            </p>
                          </div>
                        );
                      })
                    )}
                    {students.length > 3 && (
                      <p className="pl-3 text-[10px] font-medium text-slate-400">
                        +{students.length - 3} more
                      </p>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Non-Reserved Students Section */}
        {hasNonReserved && (
          <section className="space-y-3 pt-2">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                <Users size={15} className="text-slate-500" />
                Non-Reserved ({filteredNonReserved.length})
              </h3>
            </div>

            {filteredNonReserved.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-white py-8 text-center text-xs text-slate-400">
                No non-reserved {labels.members.toLowerCase()} found.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredNonReserved.map((st) => {
                  const k = getStudentStatusKey(st);
                  return (
                    <button
                      key={st._id}
                      type="button"
                      onClick={() => setDetailStudentId(st._id)}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left transition hover:border-slate-400"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-semibold text-slate-900">
                            {st.name}
                          </span>
                          {k === 'pending' && (
                            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-amber-800">
                              Pending
                            </span>
                          )}
                        </div>
                        <span className="block truncate text-[11px] text-slate-500">
                          {getShiftTimingText(st)}
                        </span>
                        <span className="block text-[10px] text-slate-400 tabular-nums">
                          {fmtINR(st.fee_amount)} · Exp {fmtDate(st.expiry_date)}
                        </span>
                      </div>
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT_COLOR[k]}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Seat Modal */}
      {activeSeat && (
        <SeatModal
          seat={activeSeat}
          onClose={() => setActiveSeat(null)}
          onChanged={loadData}
        />
      )}

      {/* Non-Reserved Add Modal */}
      {showNonResAdd && (
        <SeatModal
          nonReservedMode
          onClose={() => setShowNonResAdd(false)}
          onChanged={loadData}
        />
      )}

      {/* Student Detail Modal */}
      {detailStudentId && (
        <StudentDetailModal
          studentId={detailStudentId}
          onClose={() => setDetailStudentId(null)}
          onChanged={loadData}
          onVacated={() => {
            setDetailStudentId(null);
            loadData();
          }}
        />
      )}

      {/* Bulk WhatsApp Reminder Modal */}
      {showBulkReminder && (
        <BulkReminderModal
          students={allActiveStudents}
          library={library}
          onClose={() => setShowBulkReminder(false)}
        />
      )}
    </div>
  );
}