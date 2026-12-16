// Generates the extension's PNG icons with no dependencies: node store/tools/make-icons.js
// Draws the Memory Bridge mark (two dots joined by a bar on a dark rounded tile) with 4x4 anti-aliasing.
const zlib = require("zlib");
const fs = require("fs");
const path = require("path");

const SIZES = [16, 32, 48, 128];
const OUT_DIRS = [
  path.join(__dirname, "..", "..", "extension", "icons"),
  path.join(__dirname, "..", "assets"),
];

const crcTable = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePng(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const stride = w * 4 + 1;
  const raw = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    raw[y * stride] = 0; // filter: none
    rgba.copy(raw, y * stride + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Shapes in unit coordinates (0..1), matching the icon drawn in the popup and background script.
const R = 0.29; // tile corner radius
const inTile = (x, y) => {
  const dx = Math.max(Math.abs(x - 0.5) - (0.5 - R), 0);
  const dy = Math.max(Math.abs(y - 0.5) - (0.5 - R), 0);
  return dx * dx + dy * dy <= R * R;
};
const inMark = (x, y) => {
  for (const cx of [0.31, 0.69]) if ((x - cx) ** 2 + (y - 0.5) ** 2 <= 0.108 ** 2) return true;
  const px = Math.min(Math.max(x, 0.33), 0.67); // nearest point on the bar's centre line
  return (x - px) ** 2 + (y - 0.5) ** 2 <= 0.0415 ** 2;
};

function render(size) {
  const S = 4;
  const out = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let tile = 0, mark = 0;
      for (let sy = 0; sy < S; sy++) {
        for (let sx = 0; sx < S; sx++) {
          const x = (px + (sx + 0.5) / S) / size;
          const y = (py + (sy + 0.5) / S) / size;
          if (inTile(x, y)) { tile++; if (inMark(x, y)) mark++; }
        }
      }
      const i = (py * size + px) * 4;
      const frac = tile ? mark / tile : 0;
      const ink = 0x16; // #161615
      const v = Math.round(ink * (1 - frac) + 255 * frac);
      out[i] = v;
      out[i + 1] = v;
      out[i + 2] = Math.round(0x15 * (1 - frac) + 255 * frac);
      out[i + 3] = Math.round((tile / (S * S)) * 255);
    }
  }
  return out;
}

for (const dir of OUT_DIRS) {
  fs.mkdirSync(dir, { recursive: true });
  for (const size of SIZES) {
    const file = path.join(dir, `icon-${size}.png`);
    fs.writeFileSync(file, encodePng(size, size, render(size)));
    console.log("wrote", file);
  }
}
