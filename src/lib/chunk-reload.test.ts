import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isStaleChunkError } from "./chunk-reload.ts";

describe("stale chunk errors", () => {
  it("recognizes a failed dynamic import and ignores other errors", () => {
    assert.equal(isStaleChunkError(new Error("Failed to fetch dynamically imported module: https://example/assets/routes-BKoWl_Xi.js")), true);
    assert.equal(isStaleChunkError(new Error("error loading dynamically imported module")), true);
    assert.equal(isStaleChunkError(new Error("Importing a module script failed")), true);
    assert.equal(isStaleChunkError(new Error("Something else broke")), false);
  });
});
