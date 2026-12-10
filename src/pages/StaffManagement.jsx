import { useEffect, useState } from 'react';
import { UserPlus, Trash2, Shield, Loader2 } from 'lucide-react';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useToast } from '../components/Toast.jsx';
import Navbar from '../components/Navbar.jsx';

const PERM_LABELS = [
  ['can_assign_student', 'Assign New Student'],
  ['can_renew_fee', 'Collect / Renew Fees'],
  ['can_vacate_student', 'Vacate Student'],
  ['can_reopen_student', 'Reopen Vacated Student'],
  ['can_view_payments', 'View Payments Report'],
  ['can_manage_seats', 'Add / Manage Seats'],
  ['can_send_bulk_wa', 'Send Bulk WhatsApp'],
  ['can_edit_settings', 'Edit Settings & WA QR'],
];

export default function StaffManagement() {
  const { branches } = useAuth();
  const toast = useToast();
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    password: '',
    is_full_access: false,
    branch_ids: [],
    permissions: {
      can_assign_student: true,
      can_renew_fee: true,
      can_vacate_student: false,
      can_reopen_student: true,
      can_view_payments: false,
      can_manage_seats: false,
      can_send_bulk_wa: false,
      can_edit_settings: false,
    },
  });

  const load = () => {
    api('/staff')
      .then((r) => setStaff(r.staff || []))
      .catch((e) => toast.err(e.message))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const createStaff = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await api('/staff', { method: 'POST', body: form });
      toast.ok(`Staff account created for ${form.name}`);
      setForm((p) => ({ ...p, name: '', phone: '', password: '' }));
      load();
    } catch (err) {
      toast.err(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleFull = async (m) => {
    await api(`/staff/${m._id}`, {
      method: 'PUT',
      body: { is_full_access: !m.is_full_access },
    });
    toast.ok('Access updated');
    load();
  };

  const remove = async (m) => {
    if (!window.confirm(`Remove staff ${m.name}?`)) return;
    await api(`/staff/${m._id}`, { method: 'DELETE' });
    toast.ok('Staff removed');
    load();
  };

  return (
    <div className="min-h-screen pb-24 md:pb-10">
      <Navbar />
      <main className="mx-auto max-w-4xl space-y-5 px-4 pt-5">
        <form onSubmit={createStaff} className="neu-card space-y-4 p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold">
            <UserPlus size={18} /> Add Staff / Manager
          </h2>

          <div className="grid gap-3 sm:grid-cols-3">
            <input
              className="rounded-xl bg-white px-3 py-2 text-sm"
              placeholder="Staff Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
            <input
              className="rounded-xl bg-white px-3 py-2 text-sm"
              placeholder="10-digit Phone (Login ID)"
              maxLength={10}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value.replace(/\D/g, '') })}
              required
            />
            <input
              type="password"
              className="rounded-xl bg-white px-3 py-2 text-sm"
              placeholder="Password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              required
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-50 p-3 text-xs font-extrabold text-indigo-800">
            <input
              type="checkbox"
              checked={form.is_full_access}
              onChange={(e) => setForm({ ...form, is_full_access: e.target.checked })}
            />
            <Shield size={14} /> Grant Full Manager Access (All Permissions)
          </label>

          {!form.is_full_access && (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PERM_LABELS.map(([k, lbl]) => (
                <label key={k} className="flex items-center gap-2 rounded-xl bg-white p-2.5 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={form.permissions[k]}
                    onChange={(e) =>
                      setForm({ ...form, permissions: { ...form.permissions, [k]: e.target.checked } })
                    }
                  />
                  <span>{lbl}</span>
                </label>
              ))}
            </div>
          )}

          {branches.length > 1 && (
            <div>
              <p className="mb-1 text-xs font-bold text-slate-600">
                Assign Branches (leave unchecked for All Branches):
              </p>
              <div className="flex flex-wrap gap-2">
                {branches.map((b) => {
                  const checked = form.branch_ids.includes(b._id);
                  return (
                    <label key={b._id} className="flex items-center gap-1.5 rounded-xl bg-white px-3 py-1.5 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setForm({
                            ...form,
                            branch_ids: checked
                              ? form.branch_ids.filter((id) => id !== b._id)
                              : [...form.branch_ids, b._id],
                          })
                        }
                      />
                      {b.name}
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="flex items-center gap-2 rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-bold text-white"
          >
            {busy && <Loader2 size={14} className="animate-spin" />}
            Create Staff Account
          </button>
        </form>

        <div className="space-y-2.5">
          {loading ? (
            <Loader2 className="animate-spin" />
          ) : (
            staff.map((m) => (
              <div key={m._id} className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-xs">
                <div>
                  <p className="font-extrabold text-slate-900">
                    {m.name}{' '}
                    <span
                      className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m.is_full_access ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {m.is_full_access ? 'Full Access' : 'Limited Staff'}
                    </span>
                  </p>
                  <p className="text-xs text-slate-500">{m.phone}</p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => toggleFull(m)}
                    className="rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-bold text-slate-700"
                  >
                    {m.is_full_access ? 'Make Limited' : 'Give Full Access'}
                  </button>
                  <button onClick={() => remove(m)} className="rounded-xl bg-rose-50 p-2 text-rose-600">
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </main>
    </div>
  );
}
