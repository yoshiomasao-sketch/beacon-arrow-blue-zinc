import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { layoutPdfSelection } from "./logic.ts";
import { PDF_SHEET_DEFAULTS, sheetPixelScale, trimmedSheetHeight } from "./selection-sheet.ts";

describe("selection sheet", () => {
  it("uses the PDF preview defaults and stays within the pixel cap", () => {
    const items = Array.from({ length: 8 }, (_, index) => ({
      id: `s${index}`,
      width: 400,
      height: 300,
      scale: 1 as const,
    }));
    const layout = layoutPdfSelection(items, { ...PDF_SHEET_DEFAULTS, columns: 3 });
    assert.equal(PDF_SHEET_DEFAULTS.mode, "fit");
    assert.equal(PDF_SHEET_DEFAULTS.orientation, "portrait");
    assert.equal(PDF_SHEET_DEFAULTS.marginMm, 10);
    assert.equal(PDF_SHEET_DEFAULTS.gapMm, 2);
    assert.ok(layout.placements.length === items.length);
    const scale = sheetPixelScale(layout);
    const height = layout.pageHeight * layout.pageCount * scale;
    const width = layout.pageWidth * scale;
    assert.ok(Math.max(width, height) <= 8192 + 0.01);
    const first = layout.placements[0]!;
    assert.ok(first.x >= PDF_SHEET_DEFAULTS.marginMm - 0.01);
    assert.ok(first.y >= PDF_SHEET_DEFAULTS.marginMm - 0.01);
  });

  it("trims the sheet so the bottom margin matches the top", () => {
    const pageHeight = 297;
    const scale = 2;
    const placements = [
      { page: 0, y: 10, h: 40 },
      { page: 0, y: 54, h: 30 },
    ];
    const height = trimmedSheetHeight(placements, pageHeight, scale);
    const contentTop = 10 * scale;
    const contentBottom = (54 + 30) * scale;
    assert.equal(height, Math.ceil(contentBottom + contentTop));
    assert.equal(height - contentBottom, contentTop);
    assert.ok(height < pageHeight * scale);
  });

  it("keeps a short last page from leaving a tall empty tail", () => {
    const pageHeight = 200;
    const scale = 1.5;
    const placements = [
      { page: 0, y: 8, h: 50 },
      { page: 1, y: 8, h: 20 },
    ];
    const contentTop = 8 * scale;
    const contentBottom = (pageHeight + 8 + 20) * scale;
    const height = trimmedSheetHeight(placements, pageHeight, scale);
    assert.equal(height, Math.ceil(contentBottom + contentTop));
    assert.ok(height >= contentBottom);
    assert.ok(Math.abs(height - contentBottom - contentTop) < 1);
  });

  it("rounds the trimmed height up so a fractional bottom is not clipped", () => {
    const height = trimmedSheetHeight([{ page: 0, y: 10.2, h: 20.25 }], 100, 1);
    const contentTop = 10.2;
    const contentBottom = 30.45;
    assert.equal(height, Math.ceil(contentBottom + contentTop));
    assert.ok(height >= contentBottom);
    assert.ok(height - contentBottom >= contentTop);
  });
});
