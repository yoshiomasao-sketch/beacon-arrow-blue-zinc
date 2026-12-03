/**
 * Hashed files under /assets are safe to cache forever, but only after they
 * exist. A missing chunk used to fall through to the HTML app while keeping
 * `cache-control: immutable`, so the browser stored that HTML 404 for a year.
 *
 * The immutable header belongs only in the filesystem hit phase. A terminal
 * 404 inside `handle: miss` is rejected by Vercel (`continue` / `check`
 * required), and it would also swallow Nitro's later routes.
 */

function cacheControl(route) {
  const headers = route?.headers;
  if (!headers || typeof headers !== "object") return "";
  return String(headers["cache-control"] ?? headers["Cache-Control"] ?? "");
}

function isBlanketAssetCache(route) {
  if (!route || route.handle || route.dest) return false;
  const src = String(route.src ?? "");
  return src.startsWith("/assets/") && /immutable/i.test(cacheControl(route));
}

export function rewriteVercelAssetRoutes(config) {
  const routes = Array.isArray(config?.routes) ? config.routes.slice() : [];
  const kept = routes.filter((route) => !isBlanketAssetCache(route));
  const filesystemAt = kept.findIndex((route) => route?.handle === "filesystem");
  if (filesystemAt === -1) return { ...config, routes: kept };
  const before = kept.slice(0, filesystemAt + 1);
  const after = kept.slice(filesystemAt + 1);
  return {
    ...config,
    routes: [
      ...before,
      { handle: "hit" },
      {
        src: "/assets/(.*)",
        headers: { "cache-control": "public, max-age=31536000, immutable" },
        continue: true,
      },
      { handle: "rewrite" },
      ...after,
    ],
  };
}
