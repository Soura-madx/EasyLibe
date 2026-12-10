import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, AlertCircle, X } from 'lucide-react';

const ToastCtx = createContext(null);

export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);

  const dismiss = useCallback((id) => {
    setItems((p) => p.filter((x) => x.id !== id));
  }, []);

  const toast = useCallback(
    (type, text) => {
      const id = `${Date.now()}-${Math.random()}`;
      setItems((p) => [...p.slice(-3), { id, type, text }]);
      setTimeout(() => dismiss(id), 3500);
    },
    [dismiss]
  );

  return (
    <ToastCtx.Provider value={{ ok: (t) => toast('ok', t), err: (t) => toast('err', t) }}>
      {children}
      <div className="pointer-events-none fixed top-4 right-4 left-4 z-[99999] mx-auto flex max-w-sm flex-col gap-2 sm:left-auto sm:w-96">
        {items.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-bold shadow-xl ${
              t.type === 'ok'
                ? 'border-emerald-200 bg-white text-slate-900'
                : 'border-rose-200 bg-rose-50 text-rose-900'
            }`}
          >
            {t.type === 'ok' ? (
              <CheckCircle2 size={16} className="shrink-0 text-emerald-600" />
            ) : (
              <AlertCircle size={16} className="shrink-0 text-rose-600" />
            )}
            <span className="flex-1">{t.text}</span>
            <button onClick={() => dismiss(t.id)} className="text-slate-400 hover:text-slate-700">
              <X size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}

export const useToast = () => useContext(ToastCtx);
