"use client";

import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useCanEdit } from "@/components/Auth";
import { Cover } from "@/components/Cover";
import { Icon } from "@/components/IconButton";
import { Gallery, Notes, Rulebooks, Videos } from "@/components/ItemExtras";
import { PotatoLoader } from "@/components/PotatoLoader";
import { SendBack } from "@/components/SendBack";
import { api } from "@/lib/api-client";
import { useCollectionHref } from "@/lib/collection-link";
import { KIND_LABELS, playersLabel, timeLabel } from "@/lib/labels";
import type { ItemDetail } from "@/lib/types";
import { useItem } from "@/lib/use-item";

export default function ItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { item, error, reload } = useItem(id);
  const canEdit = useCanEdit();
  const collection = useCollectionHref();

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!item) return <PotatoLoader />;

  const facts: [string, string | number | null][] = [
    ["Players", playersLabel(item)],
    ["Play time", timeLabel(item)],
    ["Age", item.minAge === null ? null : `${item.minAge} and up`],
    ["Complexity", item.complexity === null ? null : `${item.complexity} of 5`],
    ["Year", item.year],
    ["Publishers", item.publishers.join(", ")],
    ["Designers", item.designers.join(", ")],
    ["Categories", item.categories.join(", ")],
    ["Mechanics", item.mechanics.join(", ")],
    ["Condition", item.condition],
    ["Shelf location", item.shelfLocation],
  ];
  const known = facts.filter(([, value]) => value !== null && value !== "");

  return (
    <article data-section="item" key={item.id}>
      <Link href={collection}>Back to the collection</Link>
      <div className="heading">
        <div>
          <h1>{item.title}</h1>
          <p>
            {KIND_LABELS[item.kind]}
            {item.parent && (
              <>
                {" for "}
                <Link href={`/items/${item.parent.id}`}>{item.parent.title}</Link>
              </>
            )}
          </p>
        </div>
        {canEdit && (
          <div className="actions">
            <Link className="icon-button" href={`/items/${item.id}/edit`} aria-label="Edit details" title="Edit details">
              <Icon name="pencil" />
            </Link>
            <SendBack id={item.id} title={item.title} />
          </div>
        )}
      </div>

      <div className="spread">
        <Gallery item={item} reload={reload} />
        <div>
          {item.description && <p className="description">{item.description}</p>}
          {known.length > 0 ? (
            <dl className="facts">
              {known.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p className="muted">No details yet.</p>
          )}
        </div>
      </div>

      <Notes item={item} reload={reload} />
      <Relatives item={item} />
      <Rulebooks item={item} reload={reload} />
      <Videos item={item} reload={reload} />
    </article>
  );
}

/** The parent, its other additions, and this item's own additions. */
function Relatives({ item }: { item: ItemDetail }) {
  const [family, setFamily] = useState<ItemDetail["children"]>([]);
  const [error, setError] = useState("");
  const canEdit = useCanEdit();
  const parentId = item.parent?.id;

  useEffect(() => {
    if (parentId === undefined) return;
    api.get(parentId).then(
      (p) => setFamily([{ id: p.id, title: p.title, kind: p.kind, coverUrl: p.coverUrl }, ...p.children]),
      (e: Error) => setError(e.message),
    );
  }, [parentId]);

  const relatives = [...family, ...item.children].filter((r) => r.id !== item.id);

  if (!canEdit && relatives.length === 0 && !error) return null;

  return (
    <section className="section">
      <header>
        <h2>Expansions and relatives</h2>
        {canEdit && !item.parent && (
          <Link className="icon-button" href={`/items/new?parent=${item.id}`} aria-label="Add expansion or variant" title="Add expansion or variant">
            <Icon name="add" />
          </Link>
        )}
      </header>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {relatives.length === 0 && <p className="muted">Nothing related yet.</p>}
      <ul className="parts">
        {relatives.map((r) => (
          <li key={r.id}>
            <Link className="part" href={`/items/${r.id}`}>
              <Cover title={r.title} url={r.coverUrl} />
              <span>
                <b>{r.title}</b>
                {KIND_LABELS[r.kind]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
