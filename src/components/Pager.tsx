// The page bar under a list of games: how many to a page, and the way between pages.

export const PAGE_SIZES = [12, 24, 48, 96];
export const DEFAULT_PAGE_SIZE = 24;

/** Up to three page numbers, with the current one in the middle where it can be. */
function nearby(page: number, pageCount: number): number[] {
  const count = Math.min(3, pageCount);
  const first = Math.min(Math.max(page - 1, 1), pageCount - count + 1);
  return Array.from({ length: count }, (_, i) => first + i);
}

const CHEVRONS = {
  first: "M8 3L3 8l5 5M13 3L8 8l5 5",
  previous: "M10 3L5 8l5 5",
  next: "M6 3l5 5-5 5",
  last: "M8 3l5 5-5 5M3 3l5 5-5 5",
};

export function Pager({
  page,
  pageCount,
  pageSize,
  total,
  onPage,
  onPageSize,
}: {
  page: number;
  pageCount: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
  onPageSize: (size: number) => void;
}) {
  // Nothing to choose when everything fits on the smallest page.
  if (total <= PAGE_SIZES[0]!) return null;

  function arrow(icon: keyof typeof CHEVRONS, to: number) {
    const label = `${icon[0]!.toUpperCase()}${icon.slice(1)} page`;
    return (
      <button type="button" aria-label={label} title={label} disabled={to === page || to < 1 || to > pageCount} onClick={() => onPage(to)}>
        <svg viewBox="0 0 16 16" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={CHEVRONS[icon]} />
        </svg>
      </button>
    );
  }

  return (
    <div className="pager">
      <label>
        Per page
        <select value={pageSize} onChange={(e) => onPageSize(Number(e.target.value))}>
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      {pageCount > 1 && (
        <nav aria-label="Pages">
          {arrow("first", 1)}
          {arrow("previous", page - 1)}
          {nearby(page, pageCount).map((n) => (
            <button key={n} type="button" aria-label={`Page ${n}`} aria-current={n === page ? "page" : undefined} onClick={() => onPage(n)}>
              {n}
            </button>
          ))}
          {arrow("next", page + 1)}
          {arrow("last", pageCount)}
        </nav>
      )}
    </div>
  );
}
