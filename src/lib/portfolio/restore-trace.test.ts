import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import { clearRestoreTrace, readRestoreTrace, writeRestoreTrace } from "./restore-trace.ts";

function memoryStorage(): Storage {
  const rows = new Map<string, string>();
  return {
    get length() {
      return rows.size;
    },
    clear: () => rows.clear(),
    getItem: (key) => rows.get(key) ?? null,
    key: (index) => [...rows.keys()][index] ?? null,
    removeItem: (key) => rows.delete(key),
    setItem: (key, value) => rows.set(key, value),
  };
}

describe("restore trace", () => {
  const previous = globalThis.localStorage;
  afterEach(() => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: previous });
  });

  it("keeps stage changes and ignores a repeated stage", () => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, value: memoryStorage() });
    writeRestoreTrace("受信完了", 10, 10);
    writeRestoreTrace("受信完了", 10, 10);
    writeRestoreTrace("Blob完了", 10, 10);
    const trace = readRestoreTrace();
    assert.deepEqual(trace?.steps.map((step) => step.stage), ["受信完了", "Blob完了"]);
    assert.equal(trace?.steps[1]?.received, 10);
    assert.equal(trace?.steps[1]?.total, 10);
    assert.equal(typeof trace?.steps[1]?.at, "string");
    clearRestoreTrace();
    assert.equal(readRestoreTrace(), null);
  });
});
