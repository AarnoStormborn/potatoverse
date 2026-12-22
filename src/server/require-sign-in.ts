import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { isSession, SESSION_COOKIE } from "./auth";

/** For pages that visitors may not open. The data behind them is checked again by the API. */
export async function requireSignIn(next: string): Promise<void> {
  if (!isSession((await cookies()).get(SESSION_COOKIE)?.value ?? "")) {
    redirect(`/login?next=${encodeURIComponent(next)}`);
  }
}
