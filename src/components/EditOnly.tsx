"use client";

import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { useAuth } from "@/components/Auth";
import { useCollectionHref } from "@/lib/collection-link";

/** Pages for changing things are left in view-only mode, also when reached with Back. */
export function EditOnly({ children }: { children: ReactNode }) {
  const { viewOnly } = useAuth();
  const router = useRouter();
  const collection = useCollectionHref();

  useEffect(() => {
    if (viewOnly) router.replace(collection);
  }, [viewOnly, collection, router]);

  return viewOnly ? null : children;
}
