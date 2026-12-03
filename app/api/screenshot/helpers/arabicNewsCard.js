import sharp from "sharp";
import {escapeXml, fetchArabicFonts, wrapText} from "./arabicLocationCard";

// Arabic version of the /news share card. Satori can't parse Noto Sans
// Arabic's GSUB table ("lookupType: 5 - substFormat: 3"), so like the place
// and vs cards this draws an SVG and rasterizes it with sharp/librsvg, which
// shapes Arabic. The layout mirrors the Satori card: text on the right, and
// the portraits read right to left.

const W = 1200;
const H = 630;
const SIZE = 176;
const GAP = 14;

export async function createArabicNewsCard({title, dateLabel, portraits, marcellusData}) {
  const ranks = portraits.map((_, i) => new Intl.NumberFormat("ar").format(i + 1));
  const fonts = await fetchArabicFonts(`${title} ${dateLabel} ${ranks.join("")}`);
  const regular = fonts.find(font => font.weight === 400) || fonts[0];
  const fontFace = (family, data) => `
    @font-face {
      font-family: ${family};
      src: url(data:font/ttf;base64,${Buffer.from(data).toString("base64")});
    }`;

  // Text centred in the right-hand column, or across the card with no people.
  const textX = portraits.length ? 936 : W / 2;
  const titleLines = wrapText(title, 14, 3);
  const titleTop = 300 - (titleLines.length - 1) * 33;
  const gridX = 83;
  const gridY = (H - (2 * SIZE + GAP)) / 2;

  const tiles = portraits.map((image, i) => {
    const x = gridX + (2 - (i % 3)) * (SIZE + GAP);
    const y = gridY + Math.floor(i / 3) * (SIZE + GAP);
    return `
      <rect x="${x - 3}" y="${y - 3}" width="${SIZE + 6}" height="${SIZE + 6}" fill="#fff" />
      <rect x="${x}" y="${y}" width="${SIZE}" height="${SIZE}" fill="#ddd" />
      ${image ? `<image href="${image}" x="${x}" y="${y}" width="${SIZE}" height="${SIZE}" preserveAspectRatio="xMidYMid slice" />` : ""}
      <circle cx="${x + SIZE - 26}" cy="${y + SIZE - 26}" r="18" fill="#2a2a2a" />
      <text x="${x + SIZE - 26}" y="${y + SIZE - 19}" text-anchor="middle" font-size="20" fill="#fff">${ranks[i]}</text>`;
  }).join("");

  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <style>
        ${fontFace("NewsArabic", regular.data)}
        ${marcellusData ? fontFace("NewsLatin", marcellusData) : ""}
        text { font-family: NewsArabic, sans-serif; }
        .latin { font-family: NewsLatin, NewsArabic, sans-serif; }
        .rtl { direction: rtl; unicode-bidi: embed; }
      </style>
      <rect width="${W}" height="${H}" fill="#f4f4f1" />
      ${tiles}
      <text x="${textX}" y="${titleTop - 90}" text-anchor="middle" class="latin" font-size="26" letter-spacing="9" fill="#9e978d">PANTHEON</text>
      ${titleLines.map((line, i) => `
        <text x="${textX}" y="${titleTop + i * 66}" text-anchor="middle" class="rtl" font-size="54" fill="#2a2a2a">${escapeXml(line)}</text>`).join("")}
      <text x="${textX}" y="${titleTop + (titleLines.length - 1) * 66 + 70}" text-anchor="middle" class="rtl" font-size="30" fill="#555">${escapeXml(dateLabel)}</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
