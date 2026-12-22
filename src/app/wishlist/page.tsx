"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Cover } from "@/components/Cover";
import { api } from "@/lib/api-client";
import { KIND_LABELS, PRIORITY_LABELS } from "@/lib/labels";
import { ITEM_KINDS, PRIORITIES, type ItemKind, type Wish } from "@/lib/types";

type Game = { id: number; title: string };

async function baseGames(): Promise<Game[]> {
  const all: Game[] = [];
  for (let page = 1; ; page++) {
    const result = await api.list(`kind=base&pageSize=100&page=${page}`);
    all.push(...result.items);
    if (page >= result.pageCount) return all;
  }
}

const load = () => Promise.all([api.wishes(), baseGames()]);

export default function WishListPage() {
  const [wishes, setWishes] = useState<Wish[] | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [editing, setEditing] = useState<number | "new" | null>(null);
  const [error, setError] = useState("");
  const [moved, setMoved] = useState<Game | null>(null);
  const [busy, setBusy] = useState(false);

  const show = useCallback(([list, owned]: [Wish[], Game[]]) => {
    setWishes(list);
    setGames(owned);
  }, []);
  const reload = useCallback(() => load().then(show), [show]);

  useEffect(() => {
    load().then(show, (e: Error) => setError(e.message));
  }, [show]);

  async function run(action: () => Promise<unknown>) {
    setError("");
    setMoved(null);
    setBusy(true);
    try {
      await action();
      await reload();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function save(payload: unknown, id?: number) {
    if (await run(() => (id ? api.updateWish(id, payload) : api.createWish(payload)))) setEditing(null);
  }

  return (
    <div data-section="wishlist">
      <div className="heading">
        <div>
          <h1>Wish list</h1>
          <p>Games you want to add, with shop links.</p>
        </div>
        <button className="button" type="button" onClick={() => setEditing("new")}>
          Add a wish
        </button>
      </div>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {moved && (
        <p role="status">
          <Link href={`/items/${moved.id}`}>{moved.title}</Link> is now in your collection.
        </p>
      )}
      {editing === "new" && <WishForm games={games} busy={busy} onSave={(p) => save(p)} onCancel={() => setEditing(null)} />}
      {!wishes ? (
        !error && <p>Loading...</p>
      ) : (
        <>
          {wishes.length === 0 && editing !== "new" && <p className="muted">Nothing on the list yet.</p>}
          <ul className="list">
            {wishes.map((wish) =>
              editing === wish.id ? (
                <li key={wish.id}>
                  <WishForm wish={wish} games={games} busy={busy} onSave={(p) => save(p, wish.id)} onCancel={() => setEditing(null)} />
                </li>
              ) : (
                <li className="row wish" key={wish.id}>
                  <div className="thumb">
                    <Cover title={wish.title} url={null} />
                  </div>
                  <div className="body">
                    <h3>{wish.title}</h3>
                    <small>
                      {KIND_LABELS[wish.kind]}
                      {wish.parent && ` for ${wish.parent.title}`}. {PRIORITY_LABELS[wish.priority]}.
                    </small>
                    {wish.description && <p className="note">{wish.description}</p>}
                    <div className="shops">
                      {wish.links.map((link) => (
                        <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer">
                          {link.name}
                        </a>
                      ))}
                    </div>
                  </div>
                  <div className="actions">
                    <button
                      className="button small"
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        confirm(`Move "${wish.title}" to your collection?`) &&
                        run(async () => setMoved(await api.acquireWish(wish.id)))
                      }
                    >
                      I got it
                    </button>
                    <button className="button secondary small" type="button" onClick={() => setEditing(wish.id)}>
                      Edit
                    </button>
                    <button
                      className="button danger small"
                      type="button"
                      disabled={busy}
                      onClick={() => confirm(`Delete "${wish.title}" from the wish list?`) && run(() => api.removeWish(wish.id))}
                    >
                      Delete
                    </button>
                  </div>
                </li>
              ),
            )}
          </ul>
        </>
      )}
    </div>
  );
}

function WishForm({
  wish,
  games,
  busy,
  onSave,
  onCancel,
}: {
  wish?: Wish;
  games: Game[];
  busy: boolean;
  onSave: (payload: unknown) => void;
  onCancel: () => void;
}) {
  const [kind, setKind] = useState<ItemKind>(wish?.kind ?? "base");
  const [parent, setParent] = useState(String(wish?.parentId ?? ""));
  // Rows carry their own key so removing one does not shift what was typed in the others.
  const [links, setLinks] = useState(() =>
    wish?.links.length ? wish.links.map((l) => ({ key: l.id, name: l.name, url: l.url })) : [{ key: 0, name: "", url: "" }],
  );

  const change = (key: number, field: "name" | "url", value: string) =>
    setLinks(links.map((l) => (l.key === key ? { ...l, [field]: value } : l)));

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onSave({
      title: String(form.get("title")),
      kind,
      parentId: kind === "base" || !parent ? null : Number(parent),
      description: String(form.get("description")) || null,
      priority: String(form.get("priority")),
      links: links.filter((l) => l.name.trim() || l.url.trim()).map(({ name, url }) => ({ name, url })),
    });
  }

  return (
    <form className="editor" onSubmit={submit}>
      <label className="wide">
        Title
        <input name="title" required maxLength={200} autoFocus defaultValue={wish?.title} />
      </label>
      <label>
        Kind
        <select value={kind} onChange={(e) => setKind(e.target.value as ItemKind)}>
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
            {games.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Priority
        <select name="priority" defaultValue={wish?.priority ?? "wanted"}>
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </label>
      <label className="wide">
        Why you want it
        <textarea name="description" rows={2} maxLength={2000} defaultValue={wish?.description ?? ""} />
      </label>
      {links.map((link, i) => (
        <div className="wide shoplink" key={link.key}>
          <label>
            Shop name
            <input value={link.name} maxLength={100} required={!!link.url} onChange={(e) => change(link.key, "name", e.target.value)} />
          </label>
          <label>
            Web address
            <input type="url" value={link.url} required={!!link.name} onChange={(e) => change(link.key, "url", e.target.value)} />
          </label>
          <button
            className="button secondary small"
            type="button"
            aria-label={`Remove shop link ${i + 1}`}
            onClick={() => setLinks(links.filter((l) => l.key !== link.key))}
          >
            Remove
          </button>
        </div>
      ))}
      <div className="actions wide">
        <button
          className="button secondary small"
          type="button"
          onClick={() => setLinks([...links, { key: Math.max(0, ...links.map((l) => l.key)) + 1, name: "", url: "" }])}
        >
          Add another shop link
        </button>
      </div>
      <div className="actions wide">
        <button className="button" type="submit" disabled={busy}>
          Save wish
        </button>
        <button className="button secondary" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}
