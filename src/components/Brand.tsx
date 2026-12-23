"use client";

import Link from "next/link";
import { useCollectionHref } from "@/lib/collection-link";

export function Brand() {
  return (
    <Link className="brand" href={useCollectionHref()}>
      potatoverse
    </Link>
  );
}
