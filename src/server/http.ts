import { isPublicRead } from "./access";
import { isAuthenticated } from "./auth";
import { ApiError, notFound } from "./errors";

const MAX_JSON_BYTES = 256 * 1024;

/**
 * The session is a cookie, so refuse writes that another website asks the browser to make.
 * Non-browser clients (curl) send neither header and are allowed.
 */
export function assertSameOrigin(request: Request): void {
  if (request.method === "GET" || request.method === "HEAD") return;
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  let foreign = site === "cross-site" || site === "same-site";
  if (origin && !site) {
    foreign = URL.parse(origin)?.host !== request.headers.get("host");
  }
  if (foreign) throw new ApiError(403, "Cross-origin requests are not allowed");
}

export async function readBody(request: Request, limit: number): Promise<Uint8Array<ArrayBuffer>> {
  const tooLarge = () => new ApiError(413, "Request body is too large");
  if (Number(request.headers.get("content-length") ?? 0) > limit) throw tooLarge();
  // Count while reading too: the header can be absent on chunked requests.
  const chunks: Uint8Array[] = [];
  let size = 0;
  if (request.body) {
    for await (const chunk of request.body as unknown as AsyncIterable<Uint8Array>) {
      size += chunk.length;
      if (size > limit) throw tooLarge();
      chunks.push(chunk);
    }
  }
  return new Uint8Array(Buffer.concat(chunks));
}

export async function readJson(request: Request): Promise<unknown> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new ApiError(415, "Content-Type must be application/json");
  }
  const bytes = await readBody(request, MAX_JSON_BYTES);
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new ApiError(400, "Body is not valid JSON");
  }
}

export function parseId(value: string, what = "Item"): number {
  if (!/^[1-9]\d{0,14}$/.test(value)) throw notFound(what);
  return Number(value);
}

export function sessionCookie(request: Request, name: string, value: string, maxAge: number): string {
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.replace(":", "");
  const secure = protocol === "https" ? "; Secure" : "";
  return `${name}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

export function handle<C>(
  fn: (request: Request, context: C) => Response | Promise<Response>,
  options: { public?: boolean } = {},
) {
  return async (request: Request, context: C): Promise<Response> => {
    try {
      assertSameOrigin(request);
      // The only access check for API routes. tests/routes.test.ts makes sure every route uses it.
      const open = options.public || isPublicRead(request.method, new URL(request.url).pathname);
      if (!open && !isAuthenticated(request)) throw new ApiError(401, "Sign in required");
      return await fn(request, context);
    } catch (error) {
      if (error instanceof ApiError) {
        return Response.json({ error: error.message, details: error.details }, { status: error.status });
      }
      console.error(error);
      return Response.json({ error: "Internal server error" }, { status: 500 });
    }
  };
}

export const noContent = () => new Response(null, { status: 204 });
