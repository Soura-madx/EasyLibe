import React from 'react';

export default function ShiftBlocksEditor({ blocks, onChange }) {
  const list = Array.isArray(blocks) && blocks.length > 0 ? blocks : [{ start_hour: 6, duration_hours: 3 }];
  const totalHours = list.reduce((sum, b) => sum + (Number(b.duration_hours) || 0), 0);

  const updateItem = (idx, field, value) => {
    const next = list.map((b, i) => (i === idx ? { ...b, [field]: Math.max(0, Math.min(24, Number(value) || 0)) } : b));
    onChange(next);
  };

  return (
    <div className="border border-slate-300 bg-slate-50 p-2 text-xs">
      <div className="mb-1.5 flex items-center justify-between">
        <span className="font-semibold">Split Shifts (Total: {totalHours}h)</span>
        <button
          type="button"
          onClick={() => onChange([...list, { start_hour: 18, duration_hours: 3 }])}
          className="border border-slate-400 bg-white px-2 py-0.5"
        >
          + Slot
        </button>
      </div>
      <div className="space-y-1">
        {list.map((b, idx) => (
          <div key={idx} className="grid grid-cols-12 gap-1.5">
            <input type="number" min={0} max={23} value={b.start_hour} onChange={(e) => updateItem(idx, 'start_hour', e.target.value)} className="col-span-5 border border-slate-300 bg-white px-2 py-1" placeholder="Start Hr (0-23)" />
            <input type="number" min={1} max={24} value={b.duration_hours} onChange={(e) => updateItem(idx, 'duration_hours', e.target.value)} className="col-span-5 border border-slate-300 bg-white px-2 py-1" placeholder="Hours" />
            <button type="button" disabled={list.length <= 1} onClick={() => onChange(list.filter((_, i) => i !== idx))} className="col-span-2 border border-slate-300 bg-white disabled:opacity-40">
              X
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
