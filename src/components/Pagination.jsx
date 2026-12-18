import { ChevronLeft, ChevronRight } from 'lucide-react';

function getPageNumbers(current, total) {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, '...', total];
  }
  if (current >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
}

export default function Pagination({ page, totalPages, totalItems, pageSize, onPageChange }) {
  if (!totalItems || totalPages <= 1) return null;

  const safePage = Math.min(Math.max(1, Number(page) || 1), totalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  const pages = getPageNumbers(safePage, totalPages);

  const navBtnCls =
    'flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/10 disabled:cursor-not-allowed disabled:border-slate-100 disabled:bg-slate-50 disabled:text-slate-300 disabled:hover:bg-slate-50';

  return (
    <nav
      aria-label="Pagination"
      className="mt-4 flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row"
    >
      <p className="text-xs text-slate-500 tabular-nums">
        Showing <span className="font-semibold text-slate-900">{start}</span>–
        <span className="font-semibold text-slate-900">{end}</span> of{' '}
        <span className="font-semibold text-slate-900">{totalItems}</span>
      </p>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          aria-label="Previous page"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          className={navBtnCls}
        >
          <ChevronLeft size={15} />
        </button>

        {/* Desktop: clickable page numbers */}
        <div className="hidden items-center gap-1 sm:flex">
          {pages.map((item, idx) =>
            item === '...' ? (
              <span
                key={`ellipsis-${idx}`}
                className="flex h-8 w-6 select-none items-center justify-center text-xs text-slate-400"
              >
                …
              </span>
            ) : (
              <button
                key={item}
                type="button"
                aria-current={item === safePage ? 'page' : undefined}
                onClick={() => item !== safePage && onPageChange(item)}
                className={`flex h-8 min-w-8 items-center justify-center rounded-lg border px-2 text-xs font-medium transition tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/10 ${
                  item === safePage
                    ? 'border-slate-900 bg-slate-900 text-white shadow-xs'
                    : 'border-transparent bg-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                {item}
              </button>
            )
          )}
        </div>

        {/* Mobile: compact indicator */}
        <span className="px-2.5 text-xs font-medium text-slate-700 tabular-nums sm:hidden">
          {safePage} / {totalPages}
        </span>

        <button
          type="button"
          aria-label="Next page"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
          className={navBtnCls}
        >
          <ChevronRight size={15} />
        </button>
      </div>
    </nav>
  );
}