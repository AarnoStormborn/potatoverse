"use client";

// Adding or changing a wish: the same form as a game, plus shop links.
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ItemForm } from "@/components/ItemForm";
import { api } from "@/lib/api-client";
import { useWishlistHref } from "@/lib/collection-link";
import { saveCover } from "@/lib/save-cover";
import { type Wish } from "@/lib/types";

export function WishEditor({ wish, parentId }: { wish?: Wish; parentId?: number | null }) {
  const router = useRouter();
  const list = useWishlistHref();
  // Rows carry their own key so removing one does not shift what was typed in the others.
  const [links, setLinks] = useState(() =>
    wish?.links.length ? wish.links.map((l) => ({ key: l.id, name: l.name, url: l.url })) : [{ key: 0, name: "", url: "" }],
  );
  const change = (key: number, field: "name" | "url", value: string) =>
    setLinks(links.map((l) => (l.key === key ? { ...l, [field]: value } : l)));

  return (
    <div data-section="wishlist">
      <Link href={list}>Back to the wish list</Link>
      <div className="heading">
        <h1 className="page-title">{wish ? "edit wish" : "add a wish"}</h1>
      </div>
      <ItemForm
        item={wish}
        parentId={parentId}
        wishes
        withCover
        submitLabel="Save wish"
        onSubmit={async (payload, cover) => {
          const body = {
            ...payload,
            links: links.filter((l) => l.name.trim() || l.url.trim()).map(({ name, url }) => ({ name, url })),
          };
          const saved = wish ? await api.updateWish(wish.id, body) : await api.createWish(body);
          try {
            await saveCover(saved.id, cover);
          } catch (e) {
            // The wish exists now, so staying here would invite saving it twice.
            alert(`The wish was saved, but its cover was not: ${(e as Error).message}`);
          }
          router.push(wish ? `/wishlist/${wish.id}` : list);
        }}
      >
        <fieldset>
          <legend>Shop links</legend>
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
        </fieldset>
      </ItemForm>
    </div>
  );
}
