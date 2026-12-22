import { authToken, createSession, isToken, SESSION_COOKIE, SESSION_SECONDS } from "@/server/auth";
import { ApiError } from "@/server/errors";
import { handle, readJson, sessionCookie } from "@/server/http";

export const POST = handle(
  async (request) => {
    if (!authToken()) throw new ApiError(503, "Set POTATOVERSE_AUTH_TOKEN (at least 16 characters) on the server");
    const body = (await readJson(request)) as { token?: unknown } | null;
    const token = typeof body?.token === "string" ? body.token.trim() : "";
    if (!isToken(token)) {
      // Slows down guessing; the real protection is a long random token.
      await new Promise((resolve) => setTimeout(resolve, 500));
      throw new ApiError(401, "That token is not right");
    }
    return new Response(null, {
      status: 204,
      headers: { "set-cookie": sessionCookie(request, SESSION_COOKIE, createSession(), SESSION_SECONDS) },
    });
  },
  { public: true },
);
