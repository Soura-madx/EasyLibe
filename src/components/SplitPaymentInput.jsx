import { fmtINR } from '../utils.js';

export const EMPTY_SPLITS = { Cash: '', UPI: '', Bank: '' };

export function evaluateSplits(paymentMode, splits, totalAmount) {
  const expected = Math.max(0, Math.round(Number(totalAmount) || 0));
  if (paymentMode !== 'Split') {
    return {
      isSplit: false,
      valid: true,
      sum: expected,
      diff: 0,
      payment_mode: paymentMode,
      payment_splits: null,
    };
  }

  const entries = ['Cash', 'UPI', 'Bank']
    .map((mode) => ({ mode, amount: Math.max(0, Math.round(Number(splits?.[mode]) || 0)) }))
    .filter((e) => e.amount > 0);

  const sum = entries.reduce((s, e) => s + e.amount, 0);
  const diff = expected - sum;

  if (expected === 0) {
    return {
      isSplit: true,
      valid: true,
      sum: 0,
      diff: 0,
      payment_mode: 'Cash',
      payment_splits: null,
    };
  }

  const valid = entries.length >= 2 && diff === 0;
  return {
    isSplit: true,
    valid,
    sum,
    diff,
    entries,
    payment_mode: entries[0]?.mode || 'Cash',
    payment_splits: entries,
  };
}

export default function SplitPaymentInput({ totalAmount, splits, onChange }) {
  const expected = Math.max(0, Math.round(Number(totalAmount) || 0));
  const check = evaluateSplits('Split', splits, expected);

  const setVal = (mode, raw) => {
    const clean = raw === '' ? '' : String(Math.max(0, Number(raw) || 0));
    onChange({ ...(splits || EMPTY_SPLITS), [mode]: clean });
  };

  return (
    <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-semibold text-slate-700">Split Payment Breakdown</span>
        <span className="font-semibold text-slate-700 tabular-nums">
          Total: {fmtINR(expected)}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {['Cash', 'UPI', 'Bank'].map((m) => (
          <div key={m}>
            <label className="mb-0.5 block text-[10px] font-medium text-slate-600">{m} (₹)</label>
            <input
              type="number"
              min={0}
              placeholder="0"
              value={splits?.[m] ?? ''}
              onChange={(e) => setVal(m, e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-900 outline-none focus:border-slate-900 tabular-nums"
            />
          </div>
        ))}
      </div>

      <div className="flex items-center justify-between text-[11px] font-medium">
        <span className="text-slate-500 tabular-nums">Entered: {fmtINR(check.sum)}</span>
        {expected === 0 ? (
          <span className="text-slate-500">Zero fee</span>
        ) : check.diff > 0 ? (
          <span className="text-amber-700 tabular-nums">{fmtINR(check.diff)} remaining</span>
        ) : check.diff < 0 ? (
          <span className="text-rose-600 tabular-nums">{fmtINR(Math.abs(check.diff))} extra</span>
        ) : (check.entries?.length || 0) < 2 ? (
          <span className="text-amber-700">Enter at least 2 modes</span>
        ) : (
          <span className="text-emerald-700">✓ Exact match</span>
        )}
      </div>
    </div>
  );
}
