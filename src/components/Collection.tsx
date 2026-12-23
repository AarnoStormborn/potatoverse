"use client";

import Link from "next/link";
import { useCanEdit } from "@/components/Auth";
import { Browser } from "@/components/Browser";
import { Cover } from "@/components/Cover";
import { api } from "@/lib/api-client";
import { COLLECTION_QUERY } from "@/lib/collection-link";
import { KIND_LABELS, playersLabel, timeLabel } from "@/lib/labels";

export function Collection() {
  const canEdit = useCanEdit();
  return (
    <Browser
      path="/"
      queryKey={COLLECTION_QUERY}
      list={api.list}
      filters={api.filters}
      empty={() => (
        <p>
          Nothing matches. Clear a filter{canEdit && <>, or <Link href="/items/new">add a game</Link></>}.
        </p>
      )}
    >
      {(items, layout) => (
        <ul className={layout === "grid" ? "parts grid" : "parts"}>
          {items.map((item) => (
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
      )}
    </Browser>
  );
}
