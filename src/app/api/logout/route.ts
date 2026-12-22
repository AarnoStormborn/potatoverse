import { SESSION_COOKIE } from "@/server/auth";
import { handle, sessionCookie } from "@/server/http";

export const POST = handle(
  async (request) =>
    new Response(null, { status: 204, headers: { "set-cookie": sessionCookie(request, SESSION_COOKIE, "", 0) } }),
);
