// Tiny static server for play-testing Lantern Tide locally:
//   node serve.ts        ->  http://localhost:8080  (serves game/)
// Screenshot scenes: /?shot=cover  /?shot=cast  /?shot=caught  /?shot=shop
import { createServer } from "node:http";
import { readFileSync, existsSync, statSync } from "node:fs";
import { join, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "game");
const types: Record<string, string> = {
  ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".json": "application/json", ".png": "image/png", ".jpg": "image/jpeg",
};

createServer((req, res) => {
  const url = new URL(req.url || "/", "http://localhost");
  let path = join(root, url.pathname === "/" ? "index.html" : url.pathname);
  if (!path.startsWith(root) || !existsSync(path) || !statSync(path).isFile()) {
    res.writeHead(404); res.end("not found"); return;
  }
  res.writeHead(200, { "content-type": types[extname(path)] || "application/octet-stream" });
  res.end(readFileSync(path));
}).listen(8080, () => console.log("Lantern Tide at http://localhost:8080"));
