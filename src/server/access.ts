// What visitors without signing in may do: look at the collection, nothing else.
// An allowlist, so anything new is private until it is added here.
const PUBLIC_READS = [
  /^\/$/,
  /^\/items\/\d+$/,
  /^\/api\/items$/,
  /^\/api\/items\/\d+(\/(photos|rulebooks|videos|notes))?$/,
  /^\/api\/filters$/,
  /^\/api\/uploads\/[\w-]+\.(jpg|png|webp|gif)$/,
];

export function isPublicRead(method: string, pathname: string): boolean {
  return (method === "GET" || method === "HEAD") && PUBLIC_READS.some((pattern) => pattern.test(pathname));
}
