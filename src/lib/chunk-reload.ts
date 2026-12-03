const RELOAD_KEY = "portfolio-chunk-reload";

/** Browser message when a code-split chunk is missing or is not JavaScript. */
export function isStaleChunkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  return (
    message.includes("Failed to fetch dynamically imported module") ||
    message.includes("error loading dynamically imported module") ||
    message.includes("Importing a module script failed")
  );
}

export function markAppReady(): void {
  try {
    sessionStorage.removeItem(RELOAD_KEY);
  } catch {
    /* private mode */
  }
}

function reloadOnce(event: Event): void {
  let already = false;
  try {
    already = sessionStorage.getItem(RELOAD_KEY) === "1";
  } catch {
    return;
  }
  if (already) return;
  try {
    sessionStorage.setItem(RELOAD_KEY, "1");
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
}

if (typeof window !== "undefined") {
  window.addEventListener("vite:preloadError", reloadOnce);
}
