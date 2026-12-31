import fs from "node:fs";
// Hauk's own captures of Standout vehicles: src/assets/img/shots/sto/<standout id>.webp, shown under the row on the Standout lists.
export default function () {
  const dir = new URL("../assets/img/shots/sto/", import.meta.url);
  if (!fs.existsSync(dir)) return {};
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".webp")).map((f) => [f.slice(0, -5), `/assets/img/shots/sto/${f}`]));
}
