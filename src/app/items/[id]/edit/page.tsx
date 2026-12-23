"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { use, useState } from "react";
import { IconButton } from "@/components/IconButton";
import { ItemForm } from "@/components/ItemForm";
import { PotatoLoader } from "@/components/PotatoLoader";
import { SendBack } from "@/components/SendBack";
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
  if (!item) return <PotatoLoader />;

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
      <div className="heading beside-form">
        <h1 className="page-title">edit details</h1>
        <div className="actions">
          <SendBack item={item} />
          <IconButton icon="trash" label="Delete game" onClick={remove} />
        </div>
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
