import { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, Send, UserPlus, Users, LayoutGrid, Clock, Sparkles, Search, MessageCircle } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';
import SeatBox from '../components/SeatBox.jsx';
import SeatModal from '../components/SeatModal.jsx';
import StudentDetailModal from '../components/StudentDetailModal.jsx';
import Pagination from '../components/Pagination.jsx';
import { fmtDate, spaceLabels, waStatusLink } from '../utils.js';

const NR_PAGE_SIZE = 8;

export default function Dashboard() {
  const { library, activeBranchId, can } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);

  const [filter, setFilter] = useState('all');
  const [nrQuery, setNrQuery] = useState('');
  const [nrPage, setNrPage] = useState(1);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [showNonResModal, setShowNonResModal] = useState(false);
  const [detailId, setDetailId] = useState(null);
  const [bulkBusy, setBulkBusy] = useState(false);

  const load = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const res = await api(`/seats?branch_id=${activeBranchId}&filter=${filter}`);
      setData(res);
    } catch (e) {
      toast.err(e.message);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, filter]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => setNrPage(1), [filter, nrQuery, activeBranchId]);

  const sendBulk = async () => {
    if (!window.confirm('Send polite WhatsApp reminders to all Due / Expired students in this branch?')) return;
    setBulkBusy(true);
    try {
      const r = await api('/whatsapp/bulk-remind', {
        method: 'POST',
        body: { branch_id: activeBranchId },
      });
      if (r.skipped) {
  toast.err(`Skipped: ${r.reason}`);
} else {
  toast.ok(
    `Sent: ${r.sent}, Failed: ${r.failed}, Already reminded: ${r.alreadyReminded ?? 0}, Out of range: ${r.outOfRange ?? 0}`
  );
}
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBulkBusy(false);
    }
  };

  const benches = [];
  const seats = data?.seats || [];
  for (let i = 0; i < seats.length; i += 2) benches.push(seats.slice(i, i + 2));

  // Non-reserved search + pagination
  const nrList = useMemo(() => {
    const raw = data?.non_reserved_students || [];
    if (!nrQuery.trim()) return raw;
    const q = nrQuery.trim().toLowerCase();
    return raw.filter((s) => s.name.toLowerCase().includes(q) || String(s.phone).includes(q));
  }, [data, nrQuery]);

  const nrTotalPages = Math.max(1, Math.ceil(nrList.length / NR_PAGE_SIZE));
  const nrPaged = useMemo(
    () => nrList.slice((nrPage - 1) * NR_PAGE_SIZE, nrPage * NR_PAGE_SIZE),
    [nrList, nrPage]
  );

  const showBulkBtn =
    (library?.features?.whatsapp_automation || library?.features?.whatsapp_bulk_only) &&
    can('can_send_bulk_wa');

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <Navbar />
      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5">
        {/* Top KPI Row (Includes Demo + Non-Reserved) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="neu-card p-3.5">
            <LayoutGrid size={16} className="text-slate-700" />
            <p className="mt-2 text-2xl font-extrabold">{data?.summary?.total_seats ?? '-'}</p>
            <p className="text-xs font-semibold text-slate-500">Total {labels.units}</p>
          </div>
          <div className="neu-card p-3.5">
            <Users size={16} className="text-emerald-600" />
            <p className="mt-2 text-2xl font-extrabold">{data?.summary?.active_students ?? '-'}</p>
            <p className="text-xs font-semibold text-slate-500">Active {labels.members}</p>
          </div>
          <div className="neu-card p-3.5">
            <Clock size={16} className="text-amber-600" />
            <p className="mt-2 text-2xl font-extrabold">{data?.summary?.expiring_or_due ?? '-'}</p>
            <p className="text-xs font-semibold text-slate-500">Expiring / Due</p>
          </div>
          <div className="neu-card p-3.5">
            <Sparkles size={16} className="text-sky-600" />
            <p className="mt-2 text-2xl font-extrabold">{data?.summary?.demo_count ?? 0}</p>
            <p className="text-xs font-semibold text-slate-500">Active Demo</p>
          </div>
          {library?.features?.reserve_non_reserve && (
            <div className="neu-card p-3.5">
              <Users size={16} className="text-indigo-600" />
              <p className="mt-2 text-2xl font-extrabold">{data?.summary?.non_reserved_count ?? 0}</p>
              <p className="text-xs font-semibold text-slate-500">Non-Reserved</p>
            </div>
          )}
        </div>

        {/* Action & Filter Bar (Includes Demo filter) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5 overflow-x-auto">
            {['all', 'available', 'expiring', 'expired', 'demo'].map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold capitalize ${
                  filter === f ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-2">
            {library?.features?.reserve_non_reserve && can('can_assign_student') && (
              <button
                onClick={() => setShowNonResModal(true)}
                className="flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm"
              >
                <UserPlus size={14} /> + Non-Reserved
              </button>
            )}
            {showBulkBtn && (
              <button
                onClick={sendBulk}
                disabled={bulkBusy}
                className="flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm disabled:opacity-60"
              >
                {bulkBusy ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                One-Tap Bulk Reminder
              </button>
            )}
          </div>
        </div>

        {/* Seat Map */}
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="animate-spin text-slate-600" />
          </div>
        ) : (
          <section className="rounded-3xl bg-white/85 p-4 shadow-sm">
            <p className="mb-3 text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {labels.hall} (Reserved {labels.units})
            </p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {benches.map((pair, idx) => (
                <div key={idx} className="skeuo-bench grid grid-cols-2 gap-1.5 rounded-2xl p-2">
                  {pair.map((seat) => (
                    <SeatBox key={seat._id} seat={seat} onClick={() => setSelectedSeat(seat)} />
                  ))}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Clean, Filterable & Paginated Non-Reserved Table/List */}
        {library?.features?.reserve_non_reserve && (
          <section className="rounded-3xl bg-white/95 p-4 shadow-sm">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-indigo-700">
                Non-Reserved / Floating {labels.members} ({nrList.length})
                {filter !== 'all' && ` • Filter: ${filter}`}
              </h3>
              <div className="relative w-full sm:w-64">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-3 text-xs outline-none"
                  placeholder="Search non-reserved..."
                  value={nrQuery}
                  onChange={(e) => setNrQuery(e.target.value)}
                />
              </div>
            </div>

            {nrPaged.length === 0 ? (
              <p className="py-6 text-center text-xs font-semibold text-slate-400">
                No non-reserved {labels.members.toLowerCase()} match this filter.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-100">
                {nrPaged.map((st) => (
                  <div
                    key={st._id}
                    onClick={() => setDetailId(st._id)}
                    className="flex cursor-pointer items-center justify-between gap-2 bg-white px-3.5 py-2.5 transition hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-extrabold text-slate-900">
                        {st.name}{' '}
                        {st.is_demo && (
                          <span className="rounded-full bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700">
                            DEMO
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-slate-500">
                        {st.phone} • Exp: <b>{fmtDate(st.expiry_date)}</b>
                      </p>
                    </div>

                    <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                          st.color_status === 'expired'
                            ? 'bg-rose-100 text-rose-700'
                            : st.color_status === 'expiring'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-emerald-100 text-emerald-700'
                        }`}
                      >
                        {st.color_status}
                      </span>
                      <a
                        href={waStatusLink(st, library)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-lg bg-emerald-100 p-1.5 text-emerald-700 hover:bg-emerald-200"
                        title="Send WhatsApp Status"
                      >
                        <MessageCircle size={14} />
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <Pagination
              page={nrPage}
              totalPages={nrTotalPages}
              totalItems={nrList.length}
              pageSize={NR_PAGE_SIZE}
              onPageChange={setNrPage}
            />
          </section>
        )}
      </main>

      {selectedSeat && (
        <SeatModal seat={selectedSeat} onClose={() => setSelectedSeat(null)} onChanged={load} />
      )}
      {showNonResModal && (
        <SeatModal nonReservedMode onClose={() => setShowNonResModal(false)} onChanged={load} />
      )}
      {detailId && <StudentDetailModal studentId={detailId} onClose={() => setDetailId(null)} />}
    </div>
  );
}
