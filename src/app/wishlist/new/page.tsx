"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { PotatoLoader } from "@/components/PotatoLoader";
import { WishEditor } from "@/components/WishEditor";

function NewWish() {
  const parent = Number(useSearchParams().get("parent")) || null;
  return <WishEditor key={parent ?? "new"} parentId={parent} />;
}

export default function NewWishPage() {
  return (
    <Suspense fallback={<PotatoLoader />}>
      <NewWish />
    </Suspense>
  );
}
