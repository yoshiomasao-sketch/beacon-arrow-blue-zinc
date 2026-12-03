/**
 * A request only reaches the server when the hashed file is not on disk.
 * Never answer that with the app HTML, and never let it be cached.
 */

interface AssetMissEvent {
  url: URL;
  req: { method: string };
}

export function assetMissResponse(): Response {
  return new Response("Not found", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export default function assetMiss(event: AssetMissEvent, next: () => unknown): unknown {
  const path = event.url.pathname;
  if ((event.req.method ?? "GET").toUpperCase() !== "GET" && (event.req.method ?? "GET").toUpperCase() !== "HEAD") {
    return next();
  }
  if (!path.startsWith("/assets/")) return next();
  return assetMissResponse();
}
