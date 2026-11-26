import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = dirname(fileURLToPath(import.meta.url));
const read = name => readFile(join(root, name), "utf8");
let html = await read("index.html");
html = html.replace('<link rel="stylesheet" href="style.css">', `<style>\n${await read("style.css")}\n</style>`);
const files = ["story.js", "world.js", "scenes.js", "audio.js", "game.js"];
const scripts = [];
for (const file of files) {
  html = html.replace(`  <script src="${file}" defer></script>\n`, "");
  scripts.push((await read(file)).replaceAll("</script", "<\\/script"));
}
html = html.replace("</body>", `<script>\n${scripts.join("\n")}\n</script>\n</body>`);
await writeFile(join(root, "万物未署名.html"), html);
console.log("已生成 万物未署名.html");
