import React, { useEffect, useState } from 'react';
import api from '../api';
import { useAuth } from '../context/AuthContext';

export default function Enquiries() {
  const { branchId } = useAuth();
  const [list, setList] = useState([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [form, setForm] = useState({ name: '', phone: '', preferred_slot: '', source: 'walk_in', notes: '' });
  const [loading, setLoading] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/enquiries', {
        params: { branch_id: branchId, status: statusFilter === 'all' ? undefined : statusFilter },
      });
      setList(data.enquiries || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, [branchId, statusFilter]);

  const add = async (e) => {
    e.preventDefault();
    await api.post('/enquiries', { ...form, branch_id: branchId });
    setForm({ name: '', phone: '', preferred_slot: '', source: 'walk_in', notes: '' });
    await load();
  };

  const updateStatus = async (id, status) => {
    await api.put(`/enquiries/${id}`, { status });
    await load();
  };

  return (
    <div className="p-3 text-xs">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <form onSubmit={add} className="flex flex-wrap gap-1.5">
          <input required placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-slate-300 px-2 py-1" />
          <input required placeholder="Phone (10 digits)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-slate-300 px-2 py-1" />
          <input placeholder="Preferred slot" value={form.preferred_slot} onChange={(e) => setForm({ ...form, preferred_slot: e.target.value })} className="border border-slate-300 px-2 py-1" />
          <input placeholder="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} className="border border-slate-300 px-2 py-1" />
          <button className="border border-slate-900 bg-slate-900 px-3 py-1 text-white">+ Enquiry</button>
        </form>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="border border-slate-300 bg-white px-2 py-1">
          <option value="all">All Status</option>
          <option value="open">Open</option>
          <option value="converted">Converted</option>
          <option value="closed">Closed</option>
        </select>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse border border-slate-300 text-left">
          <thead className="bg-slate-100">
            <tr>
              <th className="border border-slate-300 px-2 py-1">Name</th>
              <th className="border border-slate-300 px-2 py-1">Phone</th>
              <th className="border border-slate-300 px-2 py-1">Slot</th>
              <th className="border border-slate-300 px-2 py-1">Source</th>
              <th className="border border-slate-300 px-2 py-1">Notes</th>
              <th className="border border-slate-300 px-2 py-1">Status</th>
              <th className="border border-slate-300 px-2 py-1">Action</th>
            </tr>
          </thead>
          <tbody>
            {list.map((e) => (
              <tr key={e.id}>
                <td className="border border-slate-300 px-2 py-1">{e.name}</td>
                <td className="border border-slate-300 px-2 py-1">{e.phone}</td>
                <td className="border border-slate-300 px-2 py-1">{e.preferred_slot || '-'}</td>
                <td className="border border-slate-300 px-2 py-1">{e.source || 'walk_in'}</td>
                <td className="border border-slate-300 px-2 py-1">{e.notes || '-'}</td>
                <td className="border border-slate-300 px-2 py-1">{e.status}</td>
                <td className="border border-slate-300 px-2 py-1">
                  <div className="flex gap-1">
                    {e.status !== 'converted' && <button type="button" onClick={() => updateStatus(e.id, 'converted')} className="border border-slate-300 px-1.5 py-0.5">Converted</button>}
                    {e.status !== 'closed' && <button type="button" onClick={() => updateStatus(e.id, 'closed')} className="border border-slate-300 px-1.5 py-0.5">Close</button>}
                  </div>
                </td>
              </tr>
            ))}
            {!loading && list.length === 0 && (
              <tr><td colSpan={7} className="border border-slate-300 px-2 py-2 text-center text-slate-500">No enquiries</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
