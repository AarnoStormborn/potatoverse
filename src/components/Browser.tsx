"use client";

// Search, filters, sorting and layout, shared by the collection and the wish list.

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES, Pager } from "@/components/Pager";
import { PotatoLoader } from "@/components/PotatoLoader";
import { store, useStored } from "@/lib/browser-store";
import { KIND_LABELS } from "@/lib/labels";
import { ITEM_KINDS, type FilterOptions, type ItemPage, type ItemSummary, type SortField } from "@/lib/types";

type Sort = [sort: SortField, label: string, first: "asc" | "desc"];

// The sort fields the API takes, and the direction each one starts in.
export const SORTS: Sort[] = [
  ["title", "Title", "asc"],
  ["createdAt", "Date added", "desc"],
  ["updatedAt", "Date changed", "desc"],
  ["year", "Year", "desc"],
  ["players", "Players", "asc"],
  ["playTime", "Play time", "asc"],
  ["complexity", "Complexity", "asc"],
];

// Long enough for a change of results to be seen, short enough not to be in the way.
const LOADER_MS = 400;

const TERM_FILTERS = [
  ["publisher", "publishers", "Publisher"],
  ["designer", "designers", "Designer"],
  ["category", "categories", "Category"],
  ["mechanic", "mechanics", "Mechanic"],
] as const;

type Choice = [value: string, label: string];

const PLAYERS: Choice[] = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12].map((n) => [String(n), String(n)]);
const TIMES: Choice[] = [30, 60, 90, 120, 180].map((n) => [String(n), `Up to ${n} min`]);
const WEIGHTS: Choice[] = [2, 3, 4].map((n) => [String(n), `Up to ${n} of 5`]);
const AGES: Choice[] = [6, 8, 10, 12, 14, 16].map((n) => [String(n), `${n} years`]);

export function Browser<T extends ItemSummary>({
  path,
  queryKey,
  list,
  filters,
  sorts = SORTS,
  variantsShown = false,
  empty,
  children,
}: {
  path: string;
  /** Where the current filters are remembered, for the way back. */
  queryKey: string;
  list: (query: string) => Promise<Omit<ItemPage, "items"> & { items: T[] }>;
  filters: () => Promise<FilterOptions>;
  /** The first one is the default. */
  sorts?: Sort[];
  /** Whether expansions and other variants show until unticked. */
  variantsShown?: boolean;
  /** What to say with no results, given whether a search or filter is in the way. */
  empty: (filtered: boolean) => ReactNode;
  /** The results. `reload` is for actions that change them. */
  children: (items: T[], layout: "list" | "grid", reload: () => void) => ReactNode;
}) {
  const [version, setVersion] = useState(0);
  const reload = () => setVersion((v) => v + 1);
  // The page URL is the filter state, so filtered views can be bookmarked.
  const query = useSearchParams().toString();
  const params = new URLSearchParams(query);
  const [page, setPage] = useState<(Omit<ItemPage, "items"> & { items: T[] }) | null>(null);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);
  const layout = useStored("localStorage", "potatoverse.layout") === "grid" ? "grid" : "list";

  // How many to a page is a habit, not a filter, so both lists remember it.
  const stored = Number(useStored("localStorage", "potatoverse.pageSize"));
  const pageSize = PAGE_SIZES.includes(stored) ? stored : DEFAULT_PAGE_SIZE;
  const top = useRef<HTMLDivElement>(null);

  const urlSearch = params.get("q") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const sent = useRef(urlSearch);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Related items are hidden unless asked for, or a filter only they could match is set.
  const forced = params.getAll("kind").some((k) => k !== "base") || params.has("parent");
  const showRelated = forced || (variantsShown ? params.get("related") !== "0" : params.get("related") === "1");

  useEffect(() => {
    filters().then(setOptions, (e: Error) => setError(e.message));
  }, [filters, version]);

  const request = new URLSearchParams(query);
  request.delete("related");
  if (!showRelated) request.set("parent", "none");
  if (!request.has("sort")) request.set("sort", sorts[0]![0]);
  request.set("pageSize", String(pageSize));
  const wanted = request.toString();
  // The request whose answer is on screen; until it matches, the next one is loading.
  const [loaded, setLoaded] = useState<string | null>(null);
  const loading = loaded !== `${version}:${wanted}`;

  useEffect(() => {
    let stale = false;
    const pause = new Promise((resolve) => setTimeout(resolve, LOADER_MS));
    Promise.all([list(wanted), pause]).then(
      ([result]) => {
        if (stale) return;
        // Deleting can leave you past the end: go to the last page there is.
        if (result.pageCount > 0 && result.page > result.pageCount) return set("page", String(result.pageCount));
        setPage(result);
        setError("");
        setLoaded(`${version}:${wanted}`);
      },
      (e: Error) => {
        if (stale) return;
        setError(e.message);
        setLoaded(`${version}:${wanted}`);
      },
    );
    return () => {
      stale = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- set only reads the live URL
  }, [list, wanted, version]);

  useEffect(() => store("sessionStorage", queryKey, query), [queryKey, query]);

  // Follow back/forward and "Clear filters", without overwriting what is being typed.
  useEffect(() => {
    if (urlSearch === sent.current) return;
    sent.current = urlSearch;
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Nothing here needs the server, and the router's own update lags behind a second quick choice.
  function show(next: URLSearchParams) {
    window.history.replaceState(null, "", `${path}?${next}`);
  }

  function set(name: string, value: string) {
    // Read the live URL: a delayed search must not undo a filter changed meanwhile.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    show(next);
  }

  function turnTo(next: number) {
    set("page", next === 1 ? "" : String(next));
    top.current?.scrollIntoView({ block: "start" });
  }

  function resize(size: number) {
    store("localStorage", "potatoverse.pageSize", String(size));
    set("page", "");
    top.current?.scrollIntoView({ block: "start" });
  }

  function type(value: string) {
    setSearch(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      sent.current = value.trim() ? value : "";
      set("q", sent.current);
    }, 300);
  }

  function clear() {
    clearTimeout(timer.current);
    sent.current = "";
    setSearch("");
    // The order you chose is not a filter, so it stays.
    const kept = new URLSearchParams();
    for (const name of ["sort", "order"]) if (params.has(name)) kept.set(name, params.get(name)!);
    show(kept);
  }

  function sortBy(sort: string, order: string) {
    const next = new URLSearchParams(window.location.search);
    if (sort === sorts[0]![0]) next.delete("sort");
    else next.set("sort", sort);
    if (order === "desc") next.set("order", order);
    else next.delete("order");
    next.delete("page");
    show(next);
  }

  function select(name: string, label: string, choices: Choice[], any = "Any") {
    const value = params.get(name) ?? "";
    // Keep a value that arrived by URL selectable.
    const list = value && !choices.some(([v]) => v === value) ? [...choices, [value, value] as Choice] : choices;
    return (
      <label>
        {label}
        <select value={value} onChange={(e) => set(name, e.target.value)}>
          <option value="">{any}</option>
          {list.map(([v, text]) => (
            <option key={v} value={v}>
              {text}
            </option>
          ))}
        </select>
      </label>
    );
  }

  const advanced = ["age", "publisher", "designer", "category", "mechanic", "parent"];
  const sort = params.get("sort") ?? sorts[0]![0];
  const order = params.get("order") === "desc" ? "desc" : "asc";
  const direction = order === "asc" ? "Ascending" : "Descending";

  const filtering = ["players", "playTimeMax", "complexityMax", "kind", "related", ...advanced].filter((name) => params.has(name)).length;

  return (
    <>
      <form
        className="search"
        role="search"
        onSubmit={(e) => e.preventDefault()}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      >
        <div className="bar">
          <input
            type="search"
            aria-label="Search"
            value={search}
            onChange={(e) => type(e.target.value)}
            placeholder="Search games"
          />
          <button
            type="button"
            className="button secondary"
            aria-expanded={open}
            aria-controls="filters"
            onClick={() => setOpen(!open)}
          >
            Filters{filtering > 0 && ` (${filtering})`}
            <span aria-hidden="true">{open ? " ▴" : " ▾"}</span>
          </button>
        </div>
        <div className="setup" id="filters" hidden={!open}>
          {select("players", "Players", PLAYERS)}
          {select("playTimeMax", "Play time", TIMES)}
          {select("complexityMax", "Complexity", WEIGHTS)}
          {select("kind", "Kind", ITEM_KINDS.map((k) => [k, KIND_LABELS[k]]))}
          {options && (
            <details className="more wide" open={advanced.some((name) => params.has(name)) || undefined}>
              <summary>More filters</summary>
              <div>
                {select("age", "Youngest player", AGES)}
                {TERM_FILTERS.map(([name, list, label]) => (
                  <div key={name}>{select(name, label, options[list].map((o) => [o.value, `${o.value} (${o.count})`]))}</div>
                ))}
                {select("parent", "Belongs to", options.parents.map((p) => [String(p.id), p.title]))}
              </div>
            </details>
          )}
        </div>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {!page ? (
        !error && <PotatoLoader />
      ) : (
        <>
          <div className="count" ref={top}>
            <span aria-live="polite">
              {page.total} {showRelated ? (page.total === 1 ? "item" : "items") : page.total === 1 ? "game" : "games"}
            </span>
            <div className="tools">
              <label className="check">
                <input
                  type="checkbox"
                  checked={showRelated}
                  disabled={forced}
                  onChange={(e) => set("related", e.target.checked === variantsShown ? "" : variantsShown ? "0" : "1")}
                />
                Show variants
              </label>
              <div className="sorting">
                <select
                  aria-label="Sort by"
                  value={sort}
                  onChange={(e) => sortBy(e.target.value, sorts.find(([key]) => key === e.target.value)![2])}
                >
                  {sorts.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-label={`${direction}. Reverse the order`}
                  title={direction}
                  onClick={() => sortBy(sort, order === "asc" ? "desc" : "asc")}
                >
                  <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d={order === "asc" ? "M8 14V3M3 7l5-5 5 5" : "M8 2v11M3 9l5 5 5-5"} />
                  </svg>
                </button>
              </div>
              <div className="views" role="group" aria-label="View as">
                {(["list", "grid"] as const).map((view) => (
                  <button
                    key={view}
                    type="button"
                    aria-label={`View as ${view}`}
                    title={`View as ${view}`}
                    aria-pressed={layout === view}
                    onClick={() => store("localStorage", "potatoverse.layout", view)}
                  >
                    <svg viewBox="0 0 16 16" width="18" height="18" fill="currentColor" aria-hidden="true">
                      {view === "list" ? (
                        <path d="M1 2h3v3H1zM6 2h9v3H6zM1 6.5h3v3H1zM6 6.5h9v3H6zM1 11h3v3H1zM6 11h9v3H6z" />
                      ) : (
                        <path d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z" />
                      )}
                    </svg>
                  </button>
                ))}
              </div>
              <button type="button" className="clear" aria-label="Clear filters" title="Clear filters" onClick={clear}>
                <svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
                  <path d="M1.5 2.5h11L8.5 7.5v6l-3-2v-4zM10.5 10l4 4M14.5 10l-4 4" />
                </svg>
              </button>
            </div>
          </div>
          <div className={loading ? "results loading" : "results"} aria-busy={loading}>
            {loading && <PotatoLoader />}
            {page.total === 0 && empty(filtering > 0 || !!urlSearch)}
            {children(page.items, layout, reload)}
            <Pager
              page={page.page}
              pageCount={page.pageCount}
              pageSize={pageSize}
              total={page.total}
              onPage={turnTo}
              onPageSize={resize}
            />
          </div>
        </>
      )}
    </>
  );
}
