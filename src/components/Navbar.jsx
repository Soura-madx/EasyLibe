import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutGrid,
  UserX,
  IndianRupee,
  Settings,
  UserCheck,
  LogOut,
  Building2,
  BookOpen,
  ChevronDown,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { spaceLabels } from '../utils.js';

function getInitials(name) {
  return String(name || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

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
    { to: '/', label: `${labels.unit} Map`, shortLabel: 'Map', icon: LayoutGrid, show: true },
    { to: '/enquiries', label: 'Enquiries', shortLabel: 'Enquiries', icon: ClipboardList, show: true },
    { to: '/vacated', label: 'Vacated', shortLabel: 'Vacated', icon: UserX, show: true },
    { to: '/payments', label: 'Payments', shortLabel: 'Payments', icon: IndianRupee, show: can('can_view_payments') },
    {
      to: '/staff',
      label: 'Staff',
      shortLabel: 'Staff',
      icon: UserCheck,
      show: user?.role === 'owner' && library?.features?.staff_enabled,
    },
    { to: '/settings', label: 'Settings', shortLabel: 'Settings', icon: Settings, show: can('can_edit_settings') },
  ].filter((i) => i.show);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      <header
        className={`sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md transition-opacity ${
          modalOpen ? 'pointer-events-none opacity-0' : 'opacity-100'
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
          {/* Brand + Branch Switcher */}
          <div className="flex min-w-0 items-center gap-3">
            <Link
              to="/"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white shadow-xs transition hover:bg-slate-800"
              aria-label="Home"
            >
              <BookOpen size={17} strokeWidth={2.2} />
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="truncate text-[15px] font-semibold tracking-tight text-slate-900">
                  {library?.name || 'ReadFlix Pro'}
                </h1>
                <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600 sm:inline-flex">
                  {labels.org}
                </span>
              </div>

              {library?.features?.multi_branch && branches.length > 0 ? (
                <div className="relative mt-0.5 inline-flex items-center">
                  <Building2 size={11} className="pointer-events-none text-slate-400" />
                  <select
                    value={activeBranchId}
                    onChange={(e) => selectBranch(e.target.value)}
                    aria-label="Select branch"
                    className="cursor-pointer appearance-none bg-transparent py-0 pl-1.5 pr-4 text-[11px] font-medium text-slate-600 outline-none transition hover:text-slate-900"
                  >
                    {branches.map((b) => (
                      <option key={b._id} value={b._id} className="text-slate-900">
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={11} className="pointer-events-none -ml-3.5 text-slate-400" />
                </div>
              ) : (
                <p className="truncate text-[11px] font-medium text-slate-500">
                  {user?.role === 'staff' ? 'Staff workspace' : 'Owner workspace'}
                </p>
              )}
            </div>
          </div>

          {/* Center Segmented Nav (Desktop) */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-xl border border-slate-200/80 bg-slate-100/80 p-1 md:flex"
          >
            {navItems.map(({ to, label, icon: Icon }) => {
              const active = pathname === to || (to === '/vacated' && pathname === '/students');
              return (
                <Link
                  key={to}
                  to={to}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs ring-1 ring-slate-200/70'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon size={14} className={active ? 'text-slate-900' : 'text-slate-500'} />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Right User Profile + Logout */}
          <div className="flex shrink-0 items-center gap-2">
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200/70 bg-slate-50/80 py-1 pl-1.5 pr-2.5 lg:flex">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-slate-200 text-[10px] font-semibold text-slate-700">
                {getInitials(user?.name)}
              </span>
              <div className="leading-tight">
                <p className="max-w-[110px] truncate text-xs font-medium text-slate-800">
                  {user?.name || 'User'}
                </p>
                {user?.role === 'staff' && (
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-amber-700">
                    Staff
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:px-3"
              aria-label="Logout"
            >
              <LogOut size={14} />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Dock */}
      {!modalOpen && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/90 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
        >
          <div className="flex h-16 items-stretch justify-around px-1">
            {navItems.map(({ to, shortLabel, icon: Icon }) => {
              const active = pathname === to || (to === '/vacated' && pathname === '/students');
              return (
                <Link
                  key={to}
                  to={to}
                  className={`relative flex flex-1 flex-col items-center justify-center gap-1 text-[10px] font-medium transition ${
                    active ? 'text-slate-900' : 'text-slate-500 active:text-slate-900'
                  }`}
                >
                  {active && (
                    <span className="absolute top-0 h-0.5 w-8 rounded-full bg-slate-900" />
                  )}
                  <Icon size={18} strokeWidth={active ? 2.2 : 1.8} />
                  <span className="max-w-[64px] truncate">{shortLabel}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}