import { useEffect, useMemo, useState } from 'react';
import { Loader2, IndianRupee, UserPlus, RefreshCw, AlertTriangle, MessageCircle } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import Navbar from '../components/Navbar.jsx';
import Pagination from '../components/Pagination.jsx';
import { fmtDate, fmtINR, todayInput, waStatusLink } from '../utils.js';

const PAGE_SIZE = 12;

export default function Payments() {
  const { library, activeBranchId } = useAuth();
  const [month, setMonth] = useState(todayInput().slice(0, 7));
  const [report, setReport] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!activeBranchId) return;
    setLoading(true);
    setPage(1);
    api(`/payments/report?month=${month}&branch_id=${activeBranchId}`)
      .then(setReport)
      .finally(() => setLoading(false));
  }, [month, activeBranchId]);

  const list = report?.payments || [];
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const paged = useMemo(() => list.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE), [list, page]);

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-4 px-4 pt-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-slate-900">Payments &amp; Revenue</h2>
          <input
            type="month"
            className="rounded-xl bg-white px-3 py-2 text-xs font-bold shadow-xs"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-14">
            <Loader2 className="animate-spin text-slate-600" />
          </div>
        ) : (
          <>
            {/* 4 KPI Cards: Total Revenue, New Admissions, Renewals, Late Fines */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="neu-card p-3.5">
                <IndianRupee size={15} className="text-emerald-600" />
                <p className="mt-2 text-xl font-extrabold">{fmtINR(report?.total_revenue)}</p>
                <p className="text-xs font-semibold text-slate-500">Total Revenue</p>
              </div>
              <div className="neu-card p-3.5">
                <UserPlus size={15} className="text-indigo-600" />
                <p className="mt-2 text-xl font-extrabold">{fmtINR(report?.new_admissions)}</p>
                <p className="text-xs font-semibold text-slate-500">New Admissions</p>
              </div>
              <div className="neu-card p-3.5">
                <RefreshCw size={15} className="text-sky-600" />
                <p className="mt-2 text-xl font-extrabold">{fmtINR(report?.renewals)}</p>
                <p className="text-xs font-semibold text-slate-500">Renewals</p>
              </div>
              <div className="neu-card p-3.5">
                <AlertTriangle size={15} className="text-rose-600" />
                <p className="mt-2 text-xl font-extrabold">{fmtINR(report?.late_fines)}</p>
                <p className="text-xs font-semibold text-slate-500">Late Fines</p>
              </div>
            </div>

            <div className="space-y-2.5">
              {paged.map((p) => (
                <div
                  key={p._id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3.5 shadow-xs"
                >
                  <div>
                    <p className="text-sm font-extrabold text-slate-900">
                      {p.student_name}{' '}
                      <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                        {p.seat_type === 'non_reserved' ? 'Non-Reserved' : `Seat #${p.seat_number || '-'}`}
                      </span>
                      {p.receipt_no && (
                        <span className="ml-1 rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                          {p.receipt_no}
                        </span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {p.type.toUpperCase()} • {p.payment_mode} • Paid: {fmtDate(p.paid_at)}
                      {p.late_fee > 0 && <span className="ml-1 font-bold text-rose-600">(Fine ₹{p.late_fee})</span>}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500">
                      Join: {fmtDate(p.join_date)} • Expiry: <b>{fmtDate(p.expiry_date)}</b> • by {p.collected_by}
                    </p>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <p className="text-base font-extrabold text-emerald-700 tabular-nums">{fmtINR(p.amount)}</p>
                    {p.student_phone && (
                      <a
                        href={waStatusLink(p, library, p)}
                        target="_blank"
                        rel="noreferrer"
                        className="rounded-xl bg-emerald-600 p-2 text-white shadow-xs"
                        title="Send Receipt on WhatsApp"
                      >
                        <MessageCircle size={14} />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <Pagination
              page={page}
              totalPages={totalPages}
              totalItems={list.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </main>
    </div>
  );
}
