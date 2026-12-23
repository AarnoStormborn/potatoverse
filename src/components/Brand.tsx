"use client";

import Link from "next/link";
import { PotatoMascot } from "@/components/PotatoMascot";
import { useCollectionHref } from "@/lib/collection-link";

export function Brand() {
  return (
    <div className="masthead">
      <Link className="brand" href={useCollectionHref()}>
        potatoverse
      </Link>
      <PotatoMascot />
    </div>
  );
}
