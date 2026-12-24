import { useCallback, useEffect, useState } from 'react';
import { Loader2, Plus, RefreshCw, Search, X } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';

export default function Enquiries() {
  const { activeBranchId } = useAuth();
  const toast = useToast();

  const [list, setList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    preferred_slot: '',
    source: 'walk_in',
    notes: '',
  });

  const load = useCallback(async () => {
    if (!activeBranchId) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({ branch_id: activeBranchId });
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      const res = await api(`/enquiries?${qs.toString()}`);
      setList(res.enquiries || []);
    } catch (err) {
      toast.err(err.message || 'Could not load enquiries.');
    } finally {
      setLoading(false);
    }
  }, [activeBranchId, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const addEnquiry = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api('/enquiries', {
        method: 'POST',
        body: { ...form, branch_id: activeBranchId },
      });
      toast.ok('Enquiry added.');
      setForm({ name: '', phone: '', preferred_slot: '', source: 'walk_in', notes: '' });
      await load();
    } catch (err) {
      toast.err(err.message || 'Failed to add enquiry.');
    } finally {
      setSaving(false);
    }
  };

  const updateStatus = async (id, status) => {
    try {
      await api(`/enquiries/${id}`, {
        method: 'PUT',
        body: { status },
      });
      toast.ok(`Marked as ${status}.`);
      await load();
    } catch (err) {
      toast.err(err.message || 'Status update failed.');
    }
  };

  const q = search.trim().toLowerCase();
  const filtered = q
    ? list.filter(
        (e) =>
          String(e.name || '').toLowerCase().includes(q) ||
          String(e.phone || '').toLowerCase().includes(q) ||
          String(e.preferred_slot || '').toLowerCase().includes(q) ||
          String(e.notes || '').toLowerCase().includes(q)
      )
    : list;

  const inputCls =
    'h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 placeholder:text-slate-400 outline-none transition focus:border-slate-900';

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      <Navbar />

      <main className="mx-auto max-w-6xl space-y-5 px-4 pt-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Enquiries</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Track walk-in leads, preferred slots, and follow-up status
            </p>
          </div>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="flex h-9 w-fit items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>

        {/* Add Enquiry Form */}
        <form
          onSubmit={addEnquiry}
          className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
        >
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              required
              placeholder="Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={inputCls}
            />
            <input
              required
              maxLength={10}
              inputMode="numeric"
              placeholder="Phone (10 digits)"
              value={form.phone}
              onChange={(e) =>
                setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })
              }
              className={`${inputCls} tabular-nums`}
            />
            <input
              placeholder="Preferred slot (e.g. 6 AM - 12 PM)"
              value={form.preferred_slot}
              onChange={(e) => setForm({ ...form, preferred_slot: e.target.value })}
              className={inputCls}
            />
            <input
              placeholder="Notes"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className={inputCls}
            />
            <button
              type="submit"
              disabled={saving}
              className="flex h-9 items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-4 text-xs font-medium text-white transition hover:bg-slate-800 disabled:opacity-60"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Plus size={14} />}
              Add Enquiry
            </button>
          </div>
        </form>

        {/* Filters & Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-0.5 rounded-lg border border-slate-200/80 bg-slate-100/80 p-0.5">
              {[
                ['all', 'All'],
                ['open', 'Open'],
                ['converted', 'Converted'],
                ['closed', 'Closed'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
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
                placeholder="Search name, phone or slot..."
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

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Name</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3">Slot</th>
                  <th className="px-4 py-3">Notes</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      <Loader2 className="mx-auto animate-spin" size={18} />
                    </td>
                  </tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                      No enquiries found.
                    </td>
                  </tr>
                ) : (
                  filtered.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3 font-medium text-slate-900">{e.name}</td>
                      <td className="px-4 py-3 tabular-nums text-slate-600">{e.phone}</td>
                      <td className="px-4 py-3 text-slate-600">{e.preferred_slot || '-'}</td>
                      <td className="px-4 py-3 text-slate-500">{e.notes || '-'}</td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex rounded-md border px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            e.status === 'converted'
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                              : e.status === 'closed'
                              ? 'border-slate-200 bg-slate-100 text-slate-600'
                              : 'border-amber-200 bg-amber-50 text-amber-700'
                          }`}
                        >
                          {e.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex gap-1.5">
                          {e.status !== 'converted' && (
                            <button
                              type="button"
                              onClick={() => updateStatus(e.id, 'converted')}
                              className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                              Converted
                            </button>
                          )}
                          {e.status !== 'closed' && (
                            <button
                              type="button"
                              onClick={() => updateStatus(e.id, 'closed')}
                              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-100"
                            >
                              Close
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}