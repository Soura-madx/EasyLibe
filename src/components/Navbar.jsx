import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  Users,
  IndianRupee,
  Settings,
  UserCheck,
  LogOut,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { spaceLabels } from '../utils.js';

export default function Navbar() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { user, library, branches, activeBranchId, selectBranch, logout, can } = useAuth();
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const check = () => setModalOpen(Boolean(document.querySelector('[data-modal-open="true"]')));
    check();
    const obs = new MutationObserver(check);
    obs.observe(document.body, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, []);

  const labels = spaceLabels(library?.business_type);
  const navItems = [
    { to: '/', label: `${labels.unit} Map`, icon: LayoutGrid, show: true },
    { to: '/students', label: labels.members, icon: Users, show: true },
    { to: '/payments', label: 'Payments', icon: IndianRupee, show: can('can_view_payments') },
    {
      to: '/staff',
      label: 'Staff',
      icon: UserCheck,
      show: user?.role === 'owner' && library?.features?.staff_enabled,
    },
    { to: '/settings', label: 'Settings', icon: Settings, show: can('can_edit_settings') },
  ].filter((i) => i.show);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header
        className={`liquid-glass sticky top-0 z-30 border-b border-white/10 text-white transition-opacity ${
          modalOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-base font-extrabold tracking-tight">
                {library?.name || 'ReadFlix Pro'}
              </h1>
              <span className="rounded-full bg-indigo-500/25 px-2 py-0.5 text-[10px] font-bold uppercase text-indigo-200">
                {labels.org}
              </span>
              {user?.role === 'staff' && (
                <span className="rounded-full bg-amber-500/25 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                  Staff
                </span>
              )}
            </div>

            {library?.features?.multi_branch && branches.length > 0 && (
              <div className="mt-1 flex items-center gap-1.5">
                <Building2 size={12} className="text-slate-400" />
                <select
                  value={activeBranchId}
                  onChange={(e) => selectBranch(e.target.value)}
                  className="rounded-lg border border-white/15 bg-white/10 px-2 py-0.5 text-xs font-bold text-white outline-none"
                >
                  {branches.map((b) => (
                    <option key={b._id} value={b._id} className="text-slate-900">
                      {b.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <nav className="hidden items-center gap-1.5 md:flex">
            {navItems.map(({ to, label, icon: Icon }) => (
              <Link
                key={to}
                to={to}
                className={`flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition ${
                  pathname === to
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                <Icon size={15} />
                {label}
              </Link>
            ))}
          </nav>

          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/20 px-3 py-2 text-xs font-bold text-rose-100 hover:bg-rose-500"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      {/* Mobile Bottom Navbar — auto-hides whenever a modal is open */}
      {!modalOpen && (
        <nav className="liquid-glass fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-2xl p-1.5 text-white md:hidden">
          {navItems.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                  active ? 'bg-white text-slate-900' : 'text-slate-300'
                }`}
              >
                <Icon size={17} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      )}
    </>
  );
}
