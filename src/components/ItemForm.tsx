"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "@/lib/api-client";
import { formToPayload, NUMBER_FIELDS, TEXT_FIELDS } from "@/lib/item-form";
import { KIND_LABELS } from "@/lib/labels";
import { ITEM_KINDS, TERM_TYPES, type ItemKind, type ItemSummary, type TermType } from "@/lib/types";

const TERM_LABELS: Record<TermType, string> = {
  publishers: "Publishers",
  designers: "Designers",
  categories: "Categories",
  mechanics: "Mechanics",
};

type Game = { id: number; title: string };

/** Every base game in a list, however many pages that takes. */
async function baseGames(list: typeof api.list | typeof api.searchWishes) {
  const all: Game[] = [];
  for (let page = 1; ; page++) {
    const result = await list(`kind=base&pageSize=100&page=${page}`);
    all.push(...result.items);
    if (page >= result.pageCount) return all;
  }
}

const options = (games: Game[]) =>
  games.map((g) => (
    <option key={g.id} value={g.id}>
      {g.title}
    </option>
  ));

export type NewCover = { file: File } | { url: string } | null;

// The server enforces the same limit; checking here avoids saving a game whose cover is then refused.
const MAX_COVER_BYTES = 4 * 1024 * 1024;

export function ItemForm({
  item,
  parentId = null,
  onSubmit,
  withCover = !item,
  submitLabel = "Save details",
  wishes = false,
  children,
}: {
  item?: ItemSummary;
  /** Offer the cover fields; a saved game manages its photos on its own page instead. */
  withCover?: boolean;
  submitLabel?: string;
  /** Also offer wished-for games to belong to. */
  wishes?: boolean;
  /** Extra fieldsets, such as a wish's shop links. */
  children?: ReactNode;
  parentId?: number | null;
  onSubmit: (payload: Record<string, unknown>, cover: NewCover) => Promise<void>;
}) {
  const [kind, setKind] = useState<ItemKind>(item?.kind ?? (parentId ? "expansion" : "base"));
  const [parent, setParent] = useState(String(item?.parentId ?? parentId ?? ""));
  const [parents, setParents] = useState<Game[]>(item?.parent && !item.parent.wished ? [item.parent] : []);
  const [wished, setWished] = useState<Game[]>([]);
  // An owned game whose base is only wished for: the server leaves the name out, so it is fetched here.
  const [hidden, setHidden] = useState<Game | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const current = item?.parent;
    if (!wishes && item?.parentId && !current) {
      api.wish(item.parentId).then(
        (w) => setHidden({ id: w.id, title: `${w.title} (wish list)` }),
        (e: Error) => setMessage(e.message),
      );
    }
    // The parent may be something other than a base game, so it is added if missing.
    const offer = (games: Game[], isCurrent: boolean) => {
      const list = games.filter((p) => p.id !== item?.id);
      if (isCurrent && current && !list.some((p) => p.id === current.id)) list.push(current);
      return list;
    };
    baseGames(api.list).then(
      (games) => setParents(offer(games, !current?.wished)),
      (e: Error) => setMessage(e.message),
    );
    if (wishes) {
      baseGames(api.searchWishes).then(
        (games) => setWished(offer(games, !!current?.wished)),
        (e: Error) => setMessage(e.message),
      );
    }
  }, [item?.id, item?.parent, item?.parentId, wishes]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const form = new FormData(event.currentTarget);
    const payload = formToPayload(form);
    payload.parentId = kind === "base" || !parent ? null : Number(parent);
    try {
      const file = form.get("coverFile") as File | null;
      const url = String(form.get("coverUrl") ?? "").trim();
      if (file && file.size > MAX_COVER_BYTES) throw new Error("The cover image is larger than 4 MB.");
      await onSubmit(payload, file?.size ? { file } : url ? { url } : null);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="form" onSubmit={submit}>
      <fieldset>
        <legend>The game</legend>
        <label className="wide">
          Title
          <input name="title" required maxLength={200} defaultValue={item?.title} />
        </label>
        <label>
          Kind
          <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
            {ITEM_KINDS.map((k) => (
              <option key={k} value={k}>
                {KIND_LABELS[k]}
              </option>
            ))}
          </select>
        </label>
        {kind !== "base" && (
          <label>
            Belongs to
            <select value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">None</option>
              {wishes ? (
                <>
                  <optgroup label="Collection">{options(parents)}</optgroup>
                  <optgroup label="Wish list">{options(wished)}</optgroup>
                </>
              ) : (
                options(hidden ? [...parents, hidden] : parents)
              )}
            </select>
          </label>
        )}
        <label className="wide">
          Description
          <textarea name="description" rows={5} defaultValue={item?.description ?? ""} />
        </label>
      </fieldset>
      {withCover && (
        <fieldset>
          <legend>Cover image</legend>
          <label>
            Image file (up to 4 MB)
            <input name="coverFile" type="file" accept="image/jpeg,image/png,image/webp,image/gif" />
          </label>
          <label>
            Or image link
            <input name="coverUrl" type="url" />
          </label>
        </fieldset>
      )}
      <fieldset>
        <legend>At the table</legend>
        {NUMBER_FIELDS.map(([name, label]) => (
          <label key={name}>
            {label}
            <input name={name} type="number" step={name === "complexity" ? "any" : 1} defaultValue={item?.[name] ?? ""} />
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Credits and tags</legend>
        {TERM_TYPES.map((type) => (
          <label key={type}>
            {TERM_LABELS[type]}, one per line
            <textarea name={type} rows={3} defaultValue={item?.[type].join("\n")} />
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Your copy</legend>
        {TEXT_FIELDS.map(([name, label]) => (
          <label key={name}>
            {label}
            <input name={name} maxLength={100} defaultValue={item?.[name] ?? ""} />
          </label>
        ))}
      </fieldset>
      {children}
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
