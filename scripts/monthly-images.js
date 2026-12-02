// Usage: node scripts/monthly-images.js <source.png> <YYYY-MM> "<Month YYYY>" "<headline>"
// Prepares a monthly edition's images from the source artwork:
//  - YYYY-MM-hero.webp: the page/homepage hero, alpha kept so its soft edges
//    blend into the page background.
//  - YYYY-MM-share.jpg: a 1200×630 Open Graph / Twitter card, flattened onto
//    the page background (social sites may render transparency as black).
const sharp = require("sharp");
const [src, key, monthLabel, headline] = process.argv.slice(2);
const out = `public/images/monthly/${key}`;
const PAPER = "#F4F4F1";
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
(async () => {
  await sharp(src).resize({width: 1600, withoutEnlargement: true}).webp({quality: 80, alphaQuality: 90, effort: 6}).toFile(`${out}-hero.webp`);
  const art = await sharp(src).resize({width: 1120}).flatten({background: PAPER}).toBuffer();
  const {height} = await sharp(art).metadata();
  const text = Buffer.from(`<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg">
    <text x="600" y="${24 + height + 52}" text-anchor="middle" font-family="Georgia" font-size="19" letter-spacing="4" fill="#B12D11">PANTHEON MONTHLY · ${esc(monthLabel.toUpperCase())}</text>
    <text x="600" y="${24 + height + 104}" text-anchor="middle" font-family="Georgia" font-size="42" fill="#2B2724">${esc(headline)}</text>
  </svg>`);
  await sharp({create: {width: 1200, height: 630, channels: 3, background: PAPER}})
    .composite([{input: art, top: 24, left: 40}, {input: text, top: 0, left: 0}])
    .jpeg({quality: 86, mozjpeg: true}).toFile(`${out}-share.jpg`);
  for (const f of [`${out}-hero.webp`, `${out}-share.jpg`]) {
    const m = await sharp(f).metadata();
    console.log(f, `${m.width}x${m.height}`, m.format, require("fs").statSync(f).size + " bytes");
  }
})();
