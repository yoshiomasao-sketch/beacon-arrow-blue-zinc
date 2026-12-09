import { chromium } from "playwright";

const pngB64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const browser = await chromium.launch({ headless: true, args: ["--no-sandbox"] });
const page = await browser.newPage();
await page.setContent(`<!doctype html><body style="margin:0"><img id="pic" width="80" height="80"><div id="zone" style="margin-top:80px;width:220px;height:140px">drop</div></body>`);
await page.evaluate(async (b64) => {
  const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const blob = new Blob([bytes], { type: "image/png" });
  const img = document.querySelector("#pic");
  img.src = URL.createObjectURL(blob);
  await img.decode();
  window.__drag = null;
  window.__drop = null;
  img.addEventListener("dragstart", (event) => {
    const dt = event.dataTransfer;
    const file = dt.files[0];
    window.__drag = {
      types: Array.from(dt.types),
      uri: dt.getData("text/uri-list").slice(0, 20),
      files: file ? { name: file.name, type: file.type, size: file.size } : null,
    };
  });
  const zone = document.querySelector("#zone");
  zone.addEventListener("dragover", (event) => {
    event.preventDefault();
    event.dataTransfer.dropEffect = "copy";
  });
  zone.addEventListener("drop", (event) => {
    event.preventDefault();
    const dt = event.dataTransfer;
    const file = dt.files[0];
    window.__drop = {
      types: Array.from(dt.types),
      uri: dt.getData("text/uri-list").slice(0, 30),
      files: file ? { name: file.name, type: file.type, size: file.size } : null,
    };
  });
}, pngB64);
await page.locator("#pic").dragTo(page.locator("#zone"));
console.log(JSON.stringify(await page.evaluate(() => ({ drag: window.__drag, drop: window.__drop })), null, 2));
await browser.close();
