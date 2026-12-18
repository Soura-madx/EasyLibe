import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, AlertTriangle, X } from 'lucide-react';

const ToastCtx = createContext(null);

const STYLES = {
  ok: {
    wrap: 'border-slate-200 bg-white text-slate-900',
    icon: CheckCircle2,
    iconCls: 'text-emerald-600',
  },
  err: {
    wrap: 'border-rose-200 bg-rose-50 text-rose-900',
    icon: AlertCircle,
    iconCls: 'text-rose-600',
  },
  warn: {
    wrap: 'border-amber-200 bg-amber-50 text-amber-950',
    icon: AlertTriangle,
    iconCls: 'text-amber-600',
  },
};

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const dismiss = useCallback((id) => {
    setItems((p) => p.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (type, text, duration = 4000) => {
      const id = `${Date.now()}-${Math.random()}`;
      setItems((p) => [...p.slice(-2), { id, type, text }]);
      setTimeout(() => dismiss(id), duration);
    },
    [dismiss]
  );

  return (
    <ToastCtx.Provider
      value={{
        ok: (t) => toast('ok', t, 3800),
        err: (t) => toast('err', t, 4500),
        warn: (t) => toast('warn', t, 5500),
      }}
    >
      {children}
      <div className="pointer-events-none fixed top-4 right-4 left-4 z-[99999] mx-auto flex max-w-sm flex-col gap-2 sm:left-auto sm:mx-0 sm:w-96">
        {items.map((t) => {
          const cfg = STYLES[t.type] || STYLES.ok;
          const Icon = cfg.icon;
          return (
            <div
              key={t.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-[13px] font-medium leading-snug shadow-lg shadow-slate-900/8 ${cfg.wrap}`}
            >
              <Icon size={16} className={`mt-0.5 shrink-0 ${cfg.iconCls}`} />
              <span className="flex-1">{t.text}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="rounded-md p-0.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
