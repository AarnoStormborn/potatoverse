import { createMcpHandler, withMcpAuth } from "mcp-handler";
import { isPassword } from "@/server/auth";
import { registerTools } from "@/server/mcp-tools";

const handler = withMcpAuth(
  createMcpHandler(registerTools, { serverInfo: { name: "potatoverse", version: "0.1.0" } }),
  (_request, token) => (token && isPassword(token) ? { token, clientId: "owner", scopes: [] } : undefined),
  { required: true },
);

export { handler as GET, handler as POST, handler as DELETE };
