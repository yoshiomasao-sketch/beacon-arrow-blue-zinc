import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  PALETTE_PRESETS,
  PRESET_COUNTS,
  intermediateGrays,
  presetPalette,
  webSafeColors,
} from "./pixel-presets.ts";

const LOSPEC_HEX: Record<number, string> = {
  16: "140c1c,442434,30346d,4e4a4e,854c30,346524,d04648,757161,597dce,d27d2c,8595a1,6daa2c,d2aa99,6dc2ca,dad45e,deeed6",
  32: "000000,222034,45283c,663931,8f563b,df7126,d9a066,eec39a,fbf236,99e550,6abe30,37946e,4b692f,524b24,323c39,3f3f74,306082,5b6ee1,639bff,5fcde4,cbdbfc,ffffff,9badb7,847e87,696a6a,595652,76428a,ac3232,d95763,d77bba,8f974a,8a6f30",
  64: "000000,1d2b53,7e2553,008751,ab5236,5f574f,c2c3c7,fff1e8,ff004d,ffa300,ffec27,00e436,29adff,83769c,ff77a8,ffccaa,111d35,422136,125359,742f29,49333b,a28879,f3ef7d,be1250,ff6c24,a8e72e,00b543,065ab5,754665,ff6e7d,ff9d81,222034,45283c,663931,8f563b,df7126,d9a066,eec39a,fbf236,99e550,6abe30,37946e,4b692f,524b24,323c39,3f3f74,306082,5b6ee1,639bff,5fcde4,cbdbfc,ffffff,9badb7,847e87,696a6a,595652,76428a,ac3232,d95763,d77bba,8f974a,8a6f30,2b2a29,e6e8e6",
  128: "050403,0e0c0c,2d1b1e,4b2b2c,6e3e39,945549,bd725e,e0947a,f5ba9b,ffe0c2,fff5eb,ffffff,141013,241b29,392842,52395c,704e78,916794,b584b0,d9a5ce,f2c9e6,ffe8f7,1a1c2c,29366f,3b5dc9,41a6f6,73eff7,94b0c2,566c86,333c57,1b2632,0d151c,1d2b53,254e70,2e7a8c,38a89d,5ad4b4,9af0c7,d7fce2,18291e,244229,326133,44823b,5ca342,7dc448,a8e052,d4f56e,f2ff9e,382e1e,594629,7d6034,a37d40,c99d4e,ebc05e,ffe273,fff39e,4a2511,783918,a85020,d66b29,f58c36,ffb24d,ffd470,fff09e,4a121d,781d2b,a82a3b,d63b4d,f55362,ff7a85,ffa6ac,ffd1d4,36122b,5c1d47,872b66,b33c87,de52aa,ff73c8,ffa3de,ffd1ee,212126,34343b,494952,60606b,797987,9494a3,b0b0bf,cecedb,eaeaf2,2b1d16,472f22,66432f,87593e,a8724f,c98d63,e8ac7a,ffcb96,ffe4bd,262b38,3d4559,57627d,7482a3,94a4c9,b8c8eb,dce8ff,1f2e2e,334a4a,4b6b6b,678f8f,87b3b0,acd4cf,d4f2ee,423324,664f37,8c6c4c,b38b64,d6ab7e,f2ca9c,ffe6bd,3b1e26,61303d,8a4556,b35d71,d9798e,f59ab0,ffbfd0,f7feff,000000",
  256: "000000,0a080c,141018,1f1824,292030,34283d,3e304a,493857,544064,5e4870,69507d,73588a,7e6096,8868a3,9370b0,9d78bd,120b0e,24161c,36212a,482c38,5a3746,6c4254,7e4d62,905870,a2637e,b46e8c,c6799a,d884a8,ea8fb6,fc9ac4,ffa8ce,ffb8d8,1a0f0a,331e14,4d2d1e,663c28,804b32,995a3c,b36946,cc7850,e6875a,ff9664,ffa678,ffb68c,ffc6a0,ffd6b4,ffe6c8,fff5dc,1c1508,382a10,543f18,705420,8c6928,a87e30,c49338,e0a840,fcbd48,ffca60,ffd678,ffe290,ffeea8,fffac0,fffcd8,ffffff,101a0c,203418,304e24,406830,50823c,609c48,70b654,80d060,90ea6c,a0ff78,b2ff8e,c4ffa4,d6ffba,e8ffd0,faffe6,e5f5dc,0c181a,183034,24484e,306068,3c7882,48909c,54a8b6,60c0d0,6cd8ea,78f0ff,8cf3ff,a0f6ff,b4f9ff,c8fcff,dcfeff,eeffff,0c1224,182448,24366c,304890,3c5ab4,486cd8,547efc,6090ff,6ca2ff,78b4ff,8cc2ff,a0d0ff,b4deff,c8ecff,dce8ff,ecf4ff,160e24,2c1c48,422a6c,583890,6e46b4,8454d8,9a62fc,b074ff,c288ff,d49cff,e6b0ff,f8c4ff,ffd8ff,ffe8ff,fff4ff,fdf8ff,240c14,481828,6c243c,903050,b43c64,d84878,fc548c,ff6ca0,ff84b4,ff9cc8,ffb4dc,ffccf0,ffe0f6,fff0fa,fff8fd,fffdfe,080808,151515,222222,2f2f2f,3c3c3c,494949,565656,636363,707070,7d7d7d,8a8a8a,979797,a4a4a4,b1b1b1,bebebe,cbcbcb,d8d8d8,e5e5e5,f2f2f2,f8f8f8,2b1b12,442b1d,5d3b28,764b33,8f5b3e,a86b49,c17b54,da8b5f,f39b6a,ffae7f,ffc096,ffd2ad,ffe4c4,fff2db,fff9ec,fffcf5,18221a,263629,344a38,425e47,507256,5e8665,6c9a74,7aae83,88c292,96d6a1,a4eab0,b2febf,c6ffcf,daffdf,eeffef,f8fff8,141c2b,1e2a40,283855,32466a,3c547f,466294,5070a9,5a7ebe,648cd3,6e9ae8,78a8fd,88b6ff,9cc4ff,b0d2ff,c4e0ff,d8eeff,2a1618,442326,5e3034,783d42,924a50,ac575e,c6646c,e0717a,fa7e88,ff949d,ffabb2,ffc2c7,ffd9dc,ffecee,fff5f6,fffafb,ff0000,00ff00,0000ff,ffff00,00ffff,ff00ff,ff6600,23291e,38422e,4f5c41,687856,83946e,a0b089,c0cca8,1c1e26,2d313d,414657,575e73,707891,8c95b0,abb4cf,261e1b,3d302b,57443d,735a51,917368,b08e82,d1ada0",
};

function hex(color: { r: number; g: number; b: number }): string {
  return [color.r, color.g, color.b].map((channel) => channel.toString(16).padStart(2, "0")).join("");
}

describe("pixel palette presets", () => {
  it("keeps the official Lospec colors and order", () => {
    for (const count of [16, 32, 64, 128] as const) {
      const colors = presetPalette(count);
      assert.equal(colors.length, count);
      assert.equal(new Set(colors.map(hex)).size, count);
      assert.equal(colors.map(hex).join(","), LOSPEC_HEX[count]);
      assert.equal(PALETTE_PRESETS[count].count, count);
      assert.ok(colors.every((color) => color.a === 255));
    }
    assert.equal(PALETTE_PRESETS[16].name, "AAP-16");
    assert.equal(PALETTE_PRESETS[32].name, "Endesga 32");
    assert.equal(PALETTE_PRESETS[64].name, "Endesga 64");
    assert.equal(PALETTE_PRESETS[128].name, "AAP-Splendor128");
    assert.equal(PALETTE_PRESETS[128].name.includes("AAP-128"), false);
  });

  it("builds 216 web-safe colors plus 40 unique grays and shows them as ramps", () => {
    const safe = webSafeColors();
    assert.equal(safe.length, 216);
    const steps = [0x00, 0x33, 0x66, 0x99, 0xcc, 0xff];
    assert.equal(safe.every((color) => steps.includes(color.r) && steps.includes(color.g) && steps.includes(color.b)), true);
    const grays = intermediateGrays();
    assert.equal(grays.length, 40);
    const safeKeys = new Set(safe.map(hex));
    assert.equal(grays.every((color) => color.r === color.g && color.g === color.b), true);
    assert.equal(grays.some((color) => safeKeys.has(hex(color))), false);
    assert.equal(new Set(grays.map(hex)).size, 40);
    const manual = [];
    for (let i = 1; i <= 44; i += 1) {
      if (i % 9 === 0) continue;
      manual.push(Math.round((i * 255) / 45));
    }
    assert.deepEqual(grays.map((color) => color.r), manual);

    const palette = presetPalette(256);
    assert.equal(palette.length, 256);
    assert.equal(new Set(palette.map(hex)).size, 256);
    assert.equal(palette.map(hex).join(","), LOSPEC_HEX[256]);
    assert.equal(palette[0] && hex(palette[0]), "000000");
    assert.equal(hex(palette[227]), "fffafb");
    assert.equal(hex(palette[228]), "ff0000");
    assert.equal(hex(palette[255]), "d1ada0");
    assert.equal(palette.every((color) => color.a === 255), true);
    assert.equal(PRESET_COUNTS.includes(256), true);
  });
});
