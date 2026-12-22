"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useSignedIn } from "@/components/Auth";
import { Cover } from "@/components/Cover";
import { api } from "@/lib/api-client";
import { KIND_LABELS, playersLabel, timeLabel } from "@/lib/labels";
import { ITEM_KINDS, SORT_FIELDS, type FilterOptions, type ItemPage, type SortField } from "@/lib/types";

const SORT_LABELS: Record<SortField, string> = {
  title: "Title",
  year: "Year",
  complexity: "Complexity",
  playTime: "Play time",
  players: "Player count",
  createdAt: "Date added",
  updatedAt: "Last changed",
};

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

export function Collection() {
  const router = useRouter();
  const signedIn = useSignedIn();
  // The page URL is the filter state, so filtered views can be bookmarked.
  const query = useSearchParams().toString();
  const params = new URLSearchParams(query);
  const [page, setPage] = useState<ItemPage | null>(null);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(false);

  const urlSearch = params.get("q") ?? "";
  const [search, setSearch] = useState(urlSearch);
  const sent = useRef(urlSearch);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Related items are hidden unless asked for, or a filter only they could match is set.
  const forced = params.getAll("kind").some((k) => k !== "base") || params.has("parent");
  const showRelated = forced || params.get("related") === "1";

  useEffect(() => {
    api.filters().then(setOptions, (e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    let stale = false;
    const request = new URLSearchParams(query);
    request.delete("related");
    if (!showRelated) request.set("parent", "none");
    api.list(request.toString()).then(
      (result) => {
        if (stale) return;
        setPage(result);
        setError("");
      },
      (e: Error) => !stale && setError(e.message),
    );
    return () => {
      stale = true;
    };
  }, [query, showRelated]);

  // Follow back/forward and "Clear filters", without overwriting what is being typed.
  useEffect(() => {
    if (urlSearch === sent.current) return;
    sent.current = urlSearch;
    setSearch(urlSearch);
  }, [urlSearch]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function set(name: string, value: string) {
    // Read the live URL: a delayed search must not undo a filter changed meanwhile.
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    router.replace(`/?${next}`, { scroll: false });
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
    router.replace("/", { scroll: false });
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

  const advanced = ["age", "publisher", "designer", "category", "mechanic", "parent", "sort", "order"];

  const filtering = ["players", "playTimeMax", "complexityMax", "kind", "related", ...advanced].filter(
    (name) => name !== "sort" && name !== "order" && params.has(name),
  ).length;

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
            placeholder="Search title, designer, note"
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
          <label className="check wide">
            <input
              type="checkbox"
              checked={showRelated}
              disabled={forced}
              onChange={(e) => set("related", e.target.checked ? "1" : "")}
            />
            Show expansions, variants and other related items
          </label>
          {options && (
            <details className="more wide" open={advanced.some((name) => params.has(name)) || undefined}>
              <summary>More filters and sorting</summary>
              <div>
                {select("age", "Youngest player", AGES)}
                {TERM_FILTERS.map(([name, list, label]) => (
                  <div key={name}>{select(name, label, options[list].map((o) => [o.value, `${o.value} (${o.count})`]))}</div>
                ))}
                {select("parent", "Belongs to", options.parents.map((p) => [String(p.id), p.title]))}
                {select("sort", "Sort by", SORT_FIELDS.map((s) => [s, SORT_LABELS[s]]), "Title")}
                {select("order", "Order", [["desc", "Descending"]], "Ascending")}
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
        <p>Loading...</p>
      ) : (
        <>
          <div className="count">
            <span aria-live="polite">
              {page.total} {showRelated ? (page.total === 1 ? "item" : "items") : page.total === 1 ? "game" : "games"}
            </span>
            <button type="button" className="button secondary small" onClick={clear}>
              Clear filters
            </button>
          </div>
          {page.total === 0 && (
            <p>
              Nothing matches. Clear a filter{signedIn && <>, or <Link href="/items/new">add a game</Link></>}.
            </p>
          )}
          <ul className="parts">
            {page.items.map((item) => (
              <li key={item.id}>
                <Link className="part" href={`/items/${item.id}`}>
                  <Cover title={item.title} url={item.coverUrl} />
                  <span>
                    <b>{item.title}</b>
                    {KIND_LABELS[item.kind]}
                    {item.parent && ` for ${item.parent.title}`}
                    <span className="chips">
                      {playersLabel(item) && <span>{playersLabel(item)}</span>}
                      {timeLabel(item) && <span>{timeLabel(item)}</span>}
                      {item.complexity !== null && <span>Weight {item.complexity}/5</span>}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {page.pageCount > 1 && (
            <div className="pages">
              <button className="button secondary" disabled={page.page <= 1} onClick={() => set("page", String(page.page - 1))}>
                Previous
              </button>
              <span>
                Page {page.page} of {page.pageCount}
              </span>
              <button
                className="button secondary"
                disabled={page.page >= page.pageCount}
                onClick={() => set("page", String(page.page + 1))}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </>
  );
}
