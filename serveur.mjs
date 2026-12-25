// Petit serveur local pour essayer l'application : node serveur.mjs [port]
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { join, normalize, extname, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const racine = dirname(fileURLToPath(import.meta.url));
const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".wasm": "application/wasm", ".svg": "image/svg+xml", ".png": "image/png", ".ttf": "font/ttf", ".webmanifest": "application/manifest+json", ".json": "application/json" };
const port = Number(process.argv[2] ?? 8123);
createServer(async (req, res) => {
  try {
    let p = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname));
    if (p.endsWith("/") || p.endsWith("\\")) p += "index.html";
    const f = join(racine, p);
    if (!f.startsWith(racine)) throw 0;
    const corps = await readFile(f);
    res.writeHead(200, { "content-type": types[extname(f)] ?? "application/octet-stream", "cache-control": "no-cache" });
    res.end(corps);
  } catch { res.writeHead(404); res.end("Introuvable"); }
}).listen(port, "127.0.0.1", () => console.log(`http://localhost:${port}`));
