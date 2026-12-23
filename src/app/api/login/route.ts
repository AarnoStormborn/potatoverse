import { createSession, isPassword, password, SESSION_COOKIE, SESSION_SECONDS } from "@/server/auth";
import { ApiError } from "@/server/errors";
import { handle, readJson, sessionCookie } from "@/server/http";

export const POST = handle(
  async (request) => {
    if (!password()) throw new ApiError(503, "Set POTATOVERSE_PASSWORD (at least 8 characters) on the server");
    const body = (await readJson(request)) as { password?: unknown } | null;
    const candidate = typeof body?.password === "string" ? body.password.trim() : "";
    if (!isPassword(candidate)) {
      // Slows down guessing; the real protection is a password that is hard to guess.
      await new Promise((resolve) => setTimeout(resolve, 500));
      throw new ApiError(401, "That password is not right");
    }
    return new Response(null, {
      status: 204,
      headers: { "set-cookie": sessionCookie(request, SESSION_COOKIE, createSession(), SESSION_SECONDS) },
    });
  },
  { public: true },
);
