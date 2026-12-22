import { NextResponse, type NextRequest } from "next/server";
import { isPublicRead } from "@/server/access";
import { isAuthenticated } from "@/server/auth";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicRead(request.method, pathname) || isAuthenticated(request)) return NextResponse.next();
  if (pathname.startsWith("/api/")) return Response.json({ error: "Sign in required" }, { status: 401 });
  const login = new URL("/login", request.url);
  if (pathname !== "/") login.searchParams.set("next", pathname + search);
  return NextResponse.redirect(login);
}

export const config = {
  // Everything except the sign-in page and endpoint, the MCP endpoint (which checks the token
  // itself), OAuth discovery probes (which should 404) and Next's static files.
  matcher: ["/((?!login$|api/login$|api/mcp$|\\.well-known/|_next/static|_next/image|favicon.ico).*)"],
};
