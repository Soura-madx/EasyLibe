import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, Loader2, Phone, Calendar, RotateCcw } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';
import Pagination from '../components/Pagination.jsx';
import StudentDetailModal from '../components/StudentDetailModal.jsx';
import ReopenStudentModal from '../components/ReopenStudentModal.jsx';
import { fmtDate, fmtINR, spaceLabels } from '../utils.js';

const PAGE_SIZE = 10;

export default function Students() {
  const { library, activeBranchId, can } = useAuth();
  const toast = useToast();
  const labels = spaceLabels(library?.business_type);

  const [students, setStudents] = useState([]);
  const [tab, setTab] = useState('active');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [detailId, setDetailId] = useState(null);
  const [reopenDetail, setReopenDetail] = useState(null);

  const load = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const res = await api(
        `/students?branch_id=${activeBranchId}&status=${tab}&q=${encodeURIComponent(q)}`
      );
      setStudents(res.students || []);
    } catch (e) {
      toast.err(e.message);
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, tab, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  useEffect(() => setPage(1), [tab, q, activeBranchId]);

  const totalPages = Math.max(1, Math.ceil(students.length / PAGE_SIZE));
  const paged = useMemo(
    () => students.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [students, page]
  );

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-4 px-4 pt-5">
        <div className="neu-card flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              className="w-full rounded-xl bg-white py-2 pl-9 pr-3 text-sm outline-none"
              placeholder={`Search ${labels.members.toLowerCase()} by name, phone, or seat...`}
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <div className="flex gap-1.5">
            {['active', 'vacated', 'all'].map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize ${
                  tab === t ? 'bg-slate-900 text-white' : 'bg-white text-slate-600'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>

        <p className="text-xs font-semibold text-slate-500">
          Tip: Click any card to view full details, payment history, or reopen vacated records.
        </p>

        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="animate-spin text-slate-600" />
          </div>
        ) : paged.length === 0 ? (
          <div className="neu-card py-14 text-center text-sm font-bold text-slate-500">
            No {labels.members.toLowerCase()} found.
          </div>
        ) : (
          <div className="space-y-2.5">
            {paged.map((s) => (
              <div
                key={s._id}
                onClick={() => setDetailId(s._id)}
                className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md"
              >
                <div>
                  <p className="text-sm font-extrabold text-slate-900">
                    {s.name}{' '}
                    <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                      {s.seat_type === 'non_reserved' ? 'Non-Reserved' : `${labels.unit} #${s.seat_number}`}
                    </span>
                  </p>
                  <div className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <Phone size={12} /> {s.phone}
                    </span>
                    <span className="flex items-center gap-1">
                      <Calendar size={12} /> Exp: {fmtDate(s.expiry_date)}
                    </span>
                    <span className="font-bold text-slate-800">{fmtINR(s.fee_amount)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {s.status === 'vacated' && can('can_reopen_student') && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-1 text-[11px] font-bold text-indigo-700">
                      <RotateCcw size={11} /> Reopen
                    </span>
                  )}
                  <span
                    className={`rounded-full px-2.5 py-1 text-[11px] font-bold uppercase ${
                      s.status === 'vacated'
                        ? 'bg-slate-200 text-slate-600'
                        : s.color_status === 'expired'
                        ? 'bg-rose-100 text-rose-700'
                        : s.color_status === 'expiring'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {s.status === 'vacated' ? 'Vacated' : s.color_status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}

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
          onReopenClick={
            can('can_reopen_student')
              ? (detail) => {
                  setDetailId(null);
                  setReopenDetail(detail);
                }
              : null
          }
        />
      )}

      {reopenDetail && (
        <ReopenStudentModal
          detail={reopenDetail}
          onClose={() => setReopenDetail(null)}
          onReopened={() => {
            setReopenDetail(null);
            load();
          }}
        />
      )}
    </div>
  );
}
