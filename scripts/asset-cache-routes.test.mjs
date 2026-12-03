import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { rewriteVercelAssetRoutes } from "./asset-cache-routes.mjs";

function routeErrors(routes) {
  const handling = [];
  const errors = [];
  routes.forEach((route, i) => {
    if (route.handle) {
      if (handling.includes(route.handle)) errors.push(`duplicate handle ${route.handle}`);
      handling.push(route.handle);
      return;
    }
    const phase = handling.at(-1);
    if (phase === "hit") {
      if (route.dest) errors.push(`index ${i} dest after hit`);
      if (route.status) errors.push(`index ${i} status after hit`);
      if (!route.continue) errors.push(`index ${i} must define continue: true after handle: hit`);
    } else if (phase === "miss") {
      if (route.dest && !route.check) errors.push(`index ${i} must define check: true after handle: miss`);
      else if (!route.dest && !route.continue) errors.push(`index ${i} must define continue: true after handle: miss`);
    }
  });
  return errors;
}

describe("asset cache routes", () => {
  it("caches only an existing asset and leaves Nitro routes valid", () => {
    const prefix = Array.from({ length: 8 }, (_, i) => ({ src: `/rule-${i}`, headers: { "x-test": "1" }, continue: true }));
    const config = rewriteVercelAssetRoutes({
      routes: [
        ...prefix,
        { src: "/assets/(.*)", headers: { "cache-control": "public, max-age=31536000, immutable" } },
        { handle: "filesystem" },
        { src: "/(.*)", dest: "/__server" },
      ],
    });
    const routes = config.routes;
    assert.deepEqual(routeErrors(routes), []);
    assert.equal(routes.some((route) => route.handle === "miss"), false);
    const filesystem = routes.findIndex((route) => route.handle === "filesystem");
    const hit = routes.findIndex((route) => route.handle === "hit");
    const rewrite = routes.findIndex((route) => route.handle === "rewrite");
    const cached = routes.find((route) => route.src === "/assets/(.*)");
    const fallback = routes.find((route) => route.dest === "/__server");
    assert.equal(routes.filter((route) => route.src === "/assets/(.*)").length, 1);
    assert.ok(filesystem < hit);
    assert.ok(hit < routes.indexOf(cached));
    assert.ok(routes.indexOf(cached) < rewrite);
    assert.ok(rewrite < routes.indexOf(fallback));
    assert.equal(cached.continue, true);
    assert.match(cached.headers["cache-control"], /immutable/);
    assert.equal(fallback.check, undefined);
  });
});
