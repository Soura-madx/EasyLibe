import React from 'react';

function fmtHour(h) {
  const hr = ((Number(h) % 24) + 24) % 24;
  if (hr === 0) return '12 AM';
  if (hr === 12) return '12 PM';
  return hr < 12 ? `${hr} AM` : `${hr - 12} PM`;
}

export default function ShiftBlocksEditor({ blocks, onChange }) {
  const list =
    Array.isArray(blocks) && blocks.length > 0
      ? blocks
      : [{ start_hour: 6, duration_hours: 3 }];

  const totalHours = list.reduce(
    (sum, b) => sum + (Number(b.duration_hours) || 0),
    0
  );

  const updateItem = (idx, field, value) => {
    const num = Math.max(0, Math.min(24, Number(value) || 0));
    const next = list.map((b, i) => (i === idx ? { ...b, [field]: num } : b));
    onChange(next);
  };

  return (
    <div className="space-y-2 rounded-lg border border-slate-200 bg-white p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-800">
          Split Shifts (Total: {totalHours}h)
        </span>
        <button
          type="button"
          onClick={() => onChange([...list, { start_hour: 18, duration_hours: 3 }])}
          className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
        >
          + Add Slot
        </button>
      </div>

      {/* Column Labels */}
      <div className="grid grid-cols-12 gap-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        <span className="col-span-5">Start Time (0–23)</span>
        <span className="col-span-5">Duration (Hours)</span>
        <span className="col-span-2 text-center">Del</span>
      </div>

      <div className="space-y-2">
        {list.map((b, idx) => {
          const endHour = Number(b.start_hour) + Number(b.duration_hours);
          return (
            <div key={idx} className="space-y-1">
              <div className="grid grid-cols-12 gap-1.5">
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={b.start_hour}
                  onChange={(e) => updateItem(idx, 'start_hour', e.target.value)}
                  className="col-span-5 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-900 tabular-nums"
                  placeholder="e.g. 6"
                />
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={b.duration_hours}
                  onChange={(e) => updateItem(idx, 'duration_hours', e.target.value)}
                  className="col-span-5 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-900 tabular-nums"
                  placeholder="e.g. 3"
                />
                <button
                  type="button"
                  disabled={list.length <= 1}
                  onClick={() => onChange(list.filter((_, i) => i !== idx))}
                  className="col-span-2 h-8 rounded-md border border-slate-200 bg-slate-50 text-xs font-medium text-slate-600 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40"
                >
                  X
                </button>
              </div>
              <p className="text-[11px] font-medium text-emerald-700">
                Slot {idx + 1}: {fmtHour(b.start_hour)} – {fmtHour(endHour)} ({b.duration_hours}h)
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}