import fs from "node:fs";
// Hauk's own captures of Standout vehicles: src/assets/img/shots/sto/<standout id>.webp, shown under the row on the Standout lists.
export default function () {
  const dir = new URL("../assets/img/shots/sto/", import.meta.url);
  if (!fs.existsSync(dir)) return {};
  const rev = JSON.parse(fs.readFileSync(new URL("./shotRev.json", import.meta.url), "utf8"));
  return Object.fromEntries(fs.readdirSync(dir).filter((f) => f.endsWith(".webp")).map((f) => [f.slice(0, -5), `/assets/img/shots/sto/${f}${rev["sto/" + f] ? "?v=" + rev["sto/" + f] : ""}`]));
}
