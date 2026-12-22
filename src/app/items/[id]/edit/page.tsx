"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { ItemForm } from "@/components/ItemForm";
import { api } from "@/lib/api-client";
import { useItem } from "@/lib/use-item";

export default function EditItemPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const { item, error } = useItem(id);
  const [failure, setFailure] = useState("");

  if (error) {
    return (
      <p className="error" role="alert">
        {error}
      </p>
    );
  }
  if (!item) return <p>Loading...</p>;

  async function remove() {
    if (!item || !confirm(`Delete "${item.title}" with its photos, links and notes? Related items are kept but unlinked.`)) return;
    try {
      await api.remove(item.id);
      router.push("/");
    } catch (e) {
      setFailure((e as Error).message);
    }
  }

  return (
    <div data-section="item">
      <Link href={`/items/${item.id}`}>Back to {item.title}</Link>
      <div className="heading">
        <h1>Edit details</h1>
        <button type="button" className="button danger" onClick={remove}>
          Delete game
        </button>
      </div>
      {failure && (
        <p className="error" role="alert">
          {failure}
        </p>
      )}
      <ItemForm
        key={item.id}
        item={item}
        onSubmit={async (payload) => {
          await api.update(item.id, payload);
          router.push(`/items/${item.id}`);
        }}
      />
    </div>
  );
}
