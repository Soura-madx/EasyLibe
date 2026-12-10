import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ page, totalPages, totalItems, pageSize, onPageChange }) {
  if (totalPages <= 1) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalItems);

  return (
    <div className="neu-card mt-4 flex flex-col items-center justify-between gap-2 px-4 py-3 sm:flex-row">
      <p className="text-xs font-semibold text-slate-600 tabular-nums">
        Showing <b>{start}</b>–<b>{end}</b> of <b>{totalItems}</b>
      </p>
      <div className="flex items-center gap-1.5">
        <button
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs disabled:opacity-40"
        >
          <ChevronLeft size={15} />
        </button>
        <span className="px-2 text-xs font-bold text-slate-700 tabular-nums">
          {page} / {totalPages}
        </span>
        <button
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-slate-700 shadow-xs disabled:opacity-40"
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </div>
  );
}
