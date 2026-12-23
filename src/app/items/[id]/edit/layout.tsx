import type { ReactNode } from "react";
import { EditOnly } from "@/components/EditOnly";
import { requireSignIn } from "@/server/require-sign-in";

export default async function Layout({ children, params }: { children: ReactNode; params: Promise<{ id: string }> }) {
  await requireSignIn(`/items/${encodeURIComponent((await params).id)}/edit`);
  return <EditOnly>{children}</EditOnly>;
}
