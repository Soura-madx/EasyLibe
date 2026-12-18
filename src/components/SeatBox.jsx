import React from 'react';

const BAR_COLOR = {
  active: 'bg-emerald-500',
  expiring: 'bg-amber-400',
  expired: 'bg-rose-500',
  demo: 'bg-sky-500',
};

const CARD_THEME = {
  empty: {
    card: 'border-slate-200/90 bg-white hover:border-slate-400',
    dot: 'bg-slate-200',
    badge: 'text-slate-400',
  },
  active: {
    card: 'border-slate-200 bg-white hover:border-emerald-400',
    dot: 'bg-emerald-500',
    badge: 'text-emerald-700',
  },
  expiring: {
    card: 'border-amber-200/90 bg-amber-50/40 hover:border-amber-400',
    dot: 'bg-amber-500',
    badge: 'text-amber-700',
  },
  expired: {
    card: 'border-rose-200/90 bg-rose-50/45 hover:border-rose-400',
    dot: 'bg-rose-500',
    badge: 'text-rose-700',
  },
  demo: {
    card: 'border-sky-200/90 bg-sky-50/45 hover:border-sky-400',
    dot: 'bg-sky-500',
    badge: 'text-sky-700',
  },
};

function SeatBox({ seat, onClick, highlighted = false }) {
  const statuses = seat.students.map((s) =>
    s.is_demo && s.color_status !== 'expired' ? 'demo' : s.color_status
  );

  let stateKey = 'empty';
  if (statuses.includes('expired')) stateKey = 'expired';
  else if (statuses.includes('expiring')) stateKey = 'expiring';
  else if (statuses.includes('demo')) stateKey = 'demo';
  else if (statuses.length > 0) stateKey = 'active';

  const theme = CARD_THEME[stateKey];
  const availabilityText = seat.is_empty
    ? 'Free'
    : seat.is_fully_occupied
    ? 'Full'
    : `${seat.free_hours}h free`;

  const occupantNames = seat.students.map((s) => s.name.split(' ')[0]).join(', ');

  return (
    <button
      type="button"
      onClick={onClick}
      title={occupantNames ? `Seat #${seat.seat_number}: ${occupantNames}` : `Seat #${seat.seat_number}: Available`}
      className={`group flex w-full flex-col gap-1.5 rounded-xl border p-2 text-left transition duration-150 hover:shadow-sm active:scale-[0.98] ${
        theme.card
      } ${highlighted ? 'ring-2 ring-slate-900 ring-offset-1' : ''}`}
    >
      {/* Top row: Seat number + Status indicator dot */}
      <div className="flex w-full items-center justify-between gap-1">
        <span className="text-[13px] font-semibold leading-none text-slate-900 tabular-nums">
          #{seat.seat_number}
        </span>
        <span className={`h-2 w-2 shrink-0 rounded-full ${theme.dot}`} />
      </div>

      {/* Slim 24-hour occupancy timeline */}
      <div className="flex h-1.5 w-full gap-[1px] overflow-hidden rounded-full bg-slate-100">
        {seat.hours.map((h, i) => (
          <span
            key={i}
            className={`flex-1 transition-colors ${
              !h
                ? 'bg-slate-200/70'
                : h.is_demo && h.color_status !== 'expired'
                ? BAR_COLOR.demo
                : BAR_COLOR[h.color_status]
            }`}
          />
        ))}
      </div>

      {/* Bottom row: availability + first name hint */}
      <div className="flex w-full items-center justify-between gap-1">
        <span className={`truncate text-[10px] font-medium ${theme.badge}`}>
          {availabilityText}
        </span>
        {seat.students.length > 0 && (
          <span className="truncate text-[10px] text-slate-400 tabular-nums">
            {seat.students.length === 1 ? seat.students[0].name.split(' ')[0] : `${seat.students.length} shifts`}
          </span>
        )}
      </div>
    </button>
  );
}

export default React.memo(SeatBox);
