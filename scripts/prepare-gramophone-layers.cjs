const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const dir = path.join('public', 'images', 'listening-room', 'layers');
const source = path.join('public', 'images', 'listening-room', 'gramophone-cinematic.png');
const width = 1316, height = 1195;
const svg = content => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${content}</svg>`);
async function main() {
  fs.mkdirSync(dir, { recursive: true });
  const original = await sharp(source).ensureAlpha().raw().toBuffer();
  const masked = async (mask, name) => sharp(source).composite([{input: svg(mask), blend: 'dest-in'}]).png().toFile(path.join(dir, name));
  // The original stays intact behind the overlays. The arm mask hides the
  // portion of the disc whose photographic texture is occluded in the source.
  await sharp(source).png().toFile(path.join(dir, 'gramophone-base.png'));
  const disc = Buffer.alloc(width * height * 4);
  const cx = 604, cy = 730, rx = 350, ry = 123;
  for (let y = 605; y <= 855; y++) for (let x = 248; x <= 960; x++) {
    const dx = (x - cx) / rx, dy = (y - cy) / ry;
    if (dx * dx + dy * dy > 1) continue;
    // Replace the arm-obscured lower right with the corresponding opposite
    // side of the record; the photographed arm is then composited above it.
    let sx = x, sy = y;
    if ((x > 706 && x < 965 && y > 660 && y < 823) || (x > 589 && x < 619 && y > 688 && y < 725)) { sx = Math.round(2 * cx - x); sy = Math.round(2 * cy - y); }
    const from = (sy * width + sx) * 4, to = (y * width + x) * 4;
    original.copy(disc, to, from, from + 4);
  }
  await sharp(disc, {raw:{width,height,channels:4}}).png().toFile(path.join(dir, 'gramophone-vinyl.png'));
  await masked('<path fill="white" d="M 707 813 L 713 777 L 729 751 L 805 739 L 835 729 L 1005 666 L 1037 659 L 1051 672 L 1045 689 L 1015 695 L 853 765 L 833 788 L 810 805 L 758 815 L 731 825 Z"/>', 'gramophone-tonearm.png');
  await masked('<path fill="white" d="M 586 689 L 619 689 L 619 727 L 586 727 Z M 1004 620 L 1095 620 L 1095 841 L 983 841 L 983 800 L 1004 792 Z"/>', 'gramophone-hardware.png');
  const vinylRaw = await sharp(path.join(dir, 'gramophone-vinyl.png')).raw().toBuffer();
  for (let i = 3; i < vinylRaw.length; i += 4) vinylRaw[i] = Math.round(vinylRaw[i] * .12);
  const vinyl = await sharp(vinylRaw, {raw:{width,height,channels:4}}).png().toBuffer();
  const tonearm = await sharp(path.join(dir, 'gramophone-tonearm.png')).toBuffer();
  const hardware = await sharp(path.join(dir, 'gramophone-hardware.png')).toBuffer();
  await sharp(source).composite([{input:vinyl},{input:tonearm},{input:hardware}]).png().toFile(path.join(dir, 'composite-preview.png'));
}
main().catch(error => { console.error(error); process.exitCode = 1; });
