"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ItemForm } from "@/components/ItemForm";
import { api } from "@/lib/api-client";
import { saveCover } from "@/lib/save-cover";

function NewItem() {
  const router = useRouter();
  const parent = Number(useSearchParams().get("parent")) || null;
  return (
    <div data-section="add">
      <div className="heading">
        <div>
          <h1 className="page-title">add a game</h1>
          <p>You can add notes, rulebooks, videos and more photos after saving.</p>
        </div>
      </div>
      <ItemForm
        key={parent ?? "new"}
        parentId={parent}
        onSubmit={async (payload, cover) => {
          const item = await api.create(payload);
          try {
            await saveCover(item.id, cover);
          } catch (e) {
            // The game exists now, so staying here would invite saving it twice.
            alert(`The game was saved, but its cover was not: ${(e as Error).message}`);
          }
          router.push(`/items/${item.id}`);
        }}
      />
    </div>
  );
}

export default function NewItemPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <NewItem />
    </Suspense>
  );
}
