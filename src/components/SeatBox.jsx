import React from 'react';

const SEG = {
  active: 'bg-emerald-500',
  expiring: 'bg-amber-400',
  expired: 'bg-rose-500',
  demo: 'bg-sky-500',
};

function SeatBox({ seat, onClick }) {
  const statuses = seat.students.map((s) => (s.is_demo && s.color_status !== 'expired' ? 'demo' : s.color_status));
  let chair = 'bg-slate-300';
  if (statuses.includes('expired')) chair = SEG.expired;
  else if (statuses.includes('expiring')) chair = SEG.expiring;
  else if (statuses.includes('demo')) chair = SEG.demo;
  else if (statuses.length) chair = SEG.active;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex w-full flex-col items-center rounded-xl p-1 transition hover:-translate-y-0.5 active:scale-95"
    >
      <div className="w-full rounded-xl border border-slate-200 bg-white px-1.5 py-1 shadow-xs group-hover:border-indigo-400">
        <p className="text-center text-xs font-extrabold text-slate-900 tabular-nums">{seat.seat_number}</p>
        <div className="mt-1 flex h-1.5 gap-px overflow-hidden rounded-full bg-slate-200">
          {seat.hours.map((h, i) => (
            <span
              key={i}
              className={`flex-1 ${
                !h ? 'bg-slate-200' : h.is_demo && h.color_status !== 'expired' ? SEG.demo : SEG[h.color_status]
              }`}
            />
          ))}
        </div>
      </div>
      <div className={`h-3 w-3/5 rounded-b-lg ${chair}`} />
      <span className="mt-0.5 text-[10px] font-bold text-slate-600">
        {seat.is_empty ? 'Free' : seat.is_fully_occupied ? 'Full' : `${seat.free_hours}h`}
      </span>
    </button>
  );
}

export default React.memo(SeatBox);
