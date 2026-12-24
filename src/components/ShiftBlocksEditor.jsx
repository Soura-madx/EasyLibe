import React from 'react';

export default function ShiftBlocksEditor({ blocks, onChange }) {
  const list =
    Array.isArray(blocks) && blocks.length > 0
      ? blocks
      : [{ start_hour: 6, duration_hours: 3 }];
  const totalHours = list.reduce((sum, b) => sum + (Number(b.duration_hours) || 0), 0);

  const updateItem = (idx, field, value) => {
    const next = list.map((b, i) =>
      i === idx
        ? { ...b, [field]: Math.max(0, Math.min(24, Number(value) || 0)) }
        : b
    );
    onChange(next);
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-medium text-slate-700">
          Split Shifts (Total: {totalHours}h)
        </span>
        <button
          type="button"
          onClick={() => onChange([...list, { start_hour: 18, duration_hours: 3 }])}
          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 transition hover:bg-slate-100"
        >
          + Slot
        </button>
      </div>
      <div className="space-y-1.5">
        {list.map((b, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-1.5">
            <input
              type="number"
              min={0}
              max={23}
              value={b.start_hour}
              onChange={(e) => updateItem(idx, 'start_hour', e.target.value)}
              className="col-span-5 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-900"
              placeholder="Start Hr (0-23)"
            />
            <input
              type="number"
              min={1}
              max={24}
              value={b.duration_hours}
              onChange={(e) => updateItem(idx, 'duration_hours', e.target.value)}
              className="col-span-5 h-8 rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-900 outline-none focus:border-slate-900"
              placeholder="Hours"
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
        ))}
      </div>
    </div>
  );
}