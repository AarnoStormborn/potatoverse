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
          <p>You can add the cover, notes, rulebooks and videos after saving.</p>
        </div>
      </div>
      <ItemForm
        key={parent ?? "new"}
        parentId={parent}
        onSubmit={async (payload) => {
          const item = await api.create(payload);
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
