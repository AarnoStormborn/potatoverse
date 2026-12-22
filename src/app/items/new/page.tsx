"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { ItemForm } from "@/components/ItemForm";
import { api } from "@/lib/api-client";

function NewItem() {
  const router = useRouter();
  const parent = Number(useSearchParams().get("parent")) || null;
  return (
    <>
      <div className="heading">
        <div>
          <h1>Add a game</h1>
          <p>You can add notes, rulebooks, videos and more photos after saving.</p>
        </div>
      </div>
      <ItemForm
        key={parent ?? "new"}
        parentId={parent}
        onSubmit={async (payload, cover) => {
          const item = await api.create(payload);
          try {
            if (cover && "file" in cover) {
              const upload = new FormData();
              upload.set("file", cover.file);
              upload.set("isCover", "true");
              await api.uploadPhoto(item.id, upload);
            } else if (cover) {
              await api.addPhotoUrl(item.id, { url: cover.url, isCover: true });
            }
          } catch (e) {
            // The game exists now, so staying here would invite saving it twice.
            alert(`The game was saved, but its cover was not: ${(e as Error).message}`);
          }
          router.push(`/items/${item.id}`);
        }}
      />
    </>
  );
}

export default function NewItemPage() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <NewItem />
    </Suspense>
  );
}
