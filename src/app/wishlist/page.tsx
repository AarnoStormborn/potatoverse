"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { Browser } from "@/components/Browser";
import { Cover } from "@/components/Cover";
import { Icon, IconButton } from "@/components/IconButton";
import { PotatoLoader } from "@/components/PotatoLoader";
import { api } from "@/lib/api-client";
import { WISHLIST_QUERY } from "@/lib/collection-link";
import { KIND_LABELS } from "@/lib/labels";

export default function WishListPage() {
  const [error, setError] = useState("");
  const [moved, setMoved] = useState<{ id: number; title: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, reload: () => void) {
    setError("");
    setMoved(null);
    setBusy(true);
    try {
      await action();
      reload();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div data-section="wishlist">
      <div className="heading">
        <div>
          <h1 className="page-title">wish list</h1>
          <p>Games you want to add, with shop links.</p>
        </div>
        <Link className="button" href="/wishlist/new">
          Add a wish
        </Link>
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
      <Suspense fallback={<PotatoLoader />}>
        <Browser
          path="/wishlist"
          queryKey={WISHLIST_QUERY}
          list={api.searchWishes}
          filters={api.wishFilters}
          variantsShown
          empty={(filtered) => <p className="muted">{filtered ? "Nothing matches. Clear a filter." : "Nothing on the list yet."}</p>}
        >
          {(wishes, layout, reload) => (
            <ul className={layout === "grid" ? "parts grid" : "list"}>
              {wishes.map((wish) => {
                const details = (
                  <>
                    <small>
                      {KIND_LABELS[wish.kind]}
                      {wish.parent && ` for ${wish.parent.title}`}
                    </small>
                    {wish.description && layout === "list" && <p className="note">{wish.description}</p>}
                    <div className="shops">
                      {wish.links.map((link) => (
                        <a key={link.id} href={link.url} target="_blank" rel="noopener noreferrer">
                          {link.name}
                        </a>
                      ))}
                    </div>
                  </>
                );
                const href = `/wishlist/${wish.id}`;
                const actions = (
                  <div className="actions">
                    <IconButton
                      icon="check"
                      label="I got it"
                      disabled={busy}
                      onClick={() =>
                        confirm(`Move "${wish.title}" to your collection?`) &&
                        run(async () => setMoved(await api.acquireWish(wish.id)), reload)
                      }
                    />
                    <Link className="icon-button" href={`${href}/edit`} aria-label="Edit" title="Edit">
                      <Icon name="pencil" />
                    </Link>
                    <IconButton
                      icon="trash"
                      label="Delete"
                      disabled={busy}
                      onClick={() =>
                        confirm(`Delete "${wish.title}" from the wish list?`) && run(() => api.removeWish(wish.id), reload)
                      }
                    />
                  </div>
                );
                return layout === "grid" ? (
                  <li key={wish.id}>
                    <div className="part">
                      <Link href={href} tabIndex={-1} aria-hidden="true">
                        <Cover title={wish.title} url={wish.coverUrl} />
                      </Link>
                      <div className="body">
                        <h3>
                          <Link href={href}>{wish.title}</Link>
                        </h3>
                        {details}
                        {actions}
                      </div>
                    </div>
                  </li>
                ) : (
                  <li className="row wish" key={wish.id}>
                    <Link className="thumb" href={href} tabIndex={-1} aria-hidden="true">
                      <Cover title={wish.title} url={wish.coverUrl} />
                    </Link>
                    <div className="body">
                      <h3>
                        <Link href={href}>{wish.title}</Link>
                      </h3>
                      {details}
                    </div>
                    {actions}
                  </li>
                );
              })}
            </ul>
          )}
        </Browser>
      </Suspense>
    </div>
  );
}
