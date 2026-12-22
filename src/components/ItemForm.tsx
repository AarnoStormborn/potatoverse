"use client";

import { useEffect, useState, type FormEvent } from "react";
import { api } from "@/lib/api-client";
import { formToPayload, NUMBER_FIELDS, TEXT_FIELDS } from "@/lib/item-form";
import { KIND_LABELS } from "@/lib/labels";
import { ITEM_KINDS, TERM_TYPES, type ItemDetail, type ItemKind, type TermType } from "@/lib/types";

const TERM_LABELS: Record<TermType, string> = {
  publishers: "Publishers",
  designers: "Designers",
  categories: "Categories",
  mechanics: "Mechanics",
};

/** Every base game, however many pages that takes. */
async function baseGames() {
  const all: { id: number; title: string }[] = [];
  for (let page = 1; ; page++) {
    const result = await api.list(`kind=base&pageSize=100&page=${page}`);
    all.push(...result.items);
    if (page >= result.pageCount) return all;
  }
}

export function ItemForm({
  item,
  parentId = null,
  onSubmit,
}: {
  item?: ItemDetail;
  parentId?: number | null;
  onSubmit: (payload: Record<string, unknown>) => Promise<void>;
}) {
  const [kind, setKind] = useState<ItemKind>(item?.kind ?? (parentId ? "expansion" : "base"));
  const [parent, setParent] = useState(String(item?.parentId ?? parentId ?? ""));
  const [parents, setParents] = useState<{ id: number; title: string }[]>(item?.parent ? [item.parent] : []);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    baseGames().then((games) => {
      const list = games.filter((p) => p.id !== item?.id);
      if (item?.parent && !list.some((p) => p.id === item.parent!.id)) list.push(item.parent);
      setParents(list);
    }, (e: Error) => setMessage(e.message));
  }, [item?.id, item?.parent]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    const payload = formToPayload(new FormData(event.currentTarget));
    payload.parentId = kind === "base" || !parent ? null : Number(parent);
    try {
      await onSubmit(payload);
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
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="wide">
          Description
          <textarea name="description" rows={5} defaultValue={item?.description ?? ""} />
        </label>
      </fieldset>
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
      {message && (
        <p className="error" role="alert">
          {message}
        </p>
      )}
      <div className="actions">
        <button className="button" type="submit" disabled={busy}>
          Save details
        </button>
      </div>
    </form>
  );
}
