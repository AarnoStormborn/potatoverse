import type { ReactNode } from "react";
import { EditOnly } from "@/components/EditOnly";
import { requireSignIn } from "@/server/require-sign-in";

export default async function Layout({ children }: { children: ReactNode }) {
  await requireSignIn("/items/new");
  return <EditOnly>{children}</EditOnly>;
}
