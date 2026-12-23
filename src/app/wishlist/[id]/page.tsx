"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useState } from "react";
import { Cover } from "@/components/Cover";
import { Facts } from "@/components/Facts";
import { Icon, IconButton } from "@/components/IconButton";
import { Gallery, Notes, Rulebooks, Videos } from "@/components/ItemExtras";
import { PotatoLoader } from "@/components/PotatoLoader";
import { api } from "@/lib/api-client";
import { useWishlistHref } from "@/lib/collection-link";
import { KIND_LABELS } from "@/lib/labels";
import type { WishDetail } from "@/lib/types";

/** A game page for something not owned yet. */
export default function WishPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const list = useWishlistHref();
  const [wish, setWish] = useState<WishDetail | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => api.wish(encodeURIComponent(id)).then(setWish), [id]);

  useEffect(() => {
    reload().catch((e: Error) => setError(e.message));
  }, [reload]);

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!wish || String(wish.id) !== id) return <PotatoLoader />;

  async function act(question: string, action: () => Promise<unknown>, then: string) {
    if (!confirm(question)) return;
    setBusy(true);
    try {
      await action();
      router.push(then);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const pathTo = (other: number, wished?: boolean) => (wished ? `/wishlist/${other}` : `/items/${other}`);

  return (
    <article data-section="wishlist" key={wish.id}>
      <Link href={list}>Back to the wish list</Link>
      <div className="heading">
        <div>
          <h1>{wish.title}</h1>
          <p>
            {KIND_LABELS[wish.kind]}
            {wish.parent && (
              <>
                {" for "}
                <Link href={pathTo(wish.parent.id, wish.parent.wished)}>{wish.parent.title}</Link>
              </>
            )}
          </p>
        </div>
        <div className="actions">
          <IconButton
            icon="check"
            label="I got it"
            disabled={busy}
            onClick={() => act(`Move "${wish.title}" to your collection?`, () => api.acquireWish(wish.id), `/items/${wish.id}`)}
          />
          <Link className="icon-button" href={`/wishlist/${wish.id}/edit`} aria-label="Edit details" title="Edit details">
            <Icon name="pencil" />
          </Link>
          <IconButton
            icon="trash"
            label="Delete"
            disabled={busy}
            onClick={() => act(`Delete "${wish.title}" from the wish list?`, () => api.removeWish(wish.id), list)}
          />
        </div>
      </div>

      <div className="spread">
        <Gallery item={wish} reload={reload} />
        <div>
          <Facts item={wish} />
        </div>
      </div>

      <section className="section">
        <header>
          <h2>Where to buy</h2>
        </header>
        {wish.links.length === 0 && <p className="muted">No shop links yet.</p>}
        <div className="shops">
          {wish.links.map((link) => (
            <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer">
              {link.name}
            </a>
          ))}
        </div>
      </section>

      <Notes item={wish} reload={reload} />
      <section className="section">
        <header>
          <h2>Expansions and relatives</h2>
          {!wish.parent && (
            <Link className="icon-button" href={`/wishlist/new?parent=${wish.id}`} aria-label="Add expansion or variant" title="Add expansion or variant">
              <Icon name="add" />
            </Link>
          )}
        </header>
        {wish.children.length === 0 && <p className="muted">Nothing related yet.</p>}
        <ul className="parts">
          {wish.children.map((child) => (
            <li key={child.id}>
              <Link className="part" href={pathTo(child.id, child.wished)}>
                <Cover title={child.title} url={child.coverUrl} />
                <span>
                  <b>{child.title}</b>
                  {KIND_LABELS[child.kind]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <Rulebooks item={wish} reload={reload} />
      <Videos item={wish} reload={reload} />
    </article>
  );
}
