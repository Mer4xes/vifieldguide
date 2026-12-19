/* Rough sizes for /app/ ("Save the guide"): pictures are measured from src/assets/img, pages are a fixed estimate
   that the build checks (see the second eleventy.after block in eleventy.config.js, which logs the real number). */
import fs from "node:fs";
import path from "node:path";
const walk = (d) => (fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const f = path.join(d, e.name);
  return e.isDirectory() ? walk(f) : [f];
}) : []);
const img = walk("src/assets/img").reduce((n, f) => n + fs.statSync(f).size, 0);
export default { pagesMb: 15, imgMb: Math.ceil(img / 1048576 / 5) * 5 };
