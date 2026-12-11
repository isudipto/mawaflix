/*
  MawaFlix local preview server.

  The admin page (admin.html) works with GitHub directly, so this server is
  only a preview tool. It serves the site from this folder on
  http://127.0.0.1:5050 so you can check a change before you push.

  Start:  npm start     (or: node server.js)
  Stop:   Ctrl+C
*/

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const HOST = "127.0.0.1";
const PORT = Number(process.env.MAWAFLIX_PORT || process.env.PORT) || 5050;
const ROOT = __dirname;
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

const server = http.createServer((req, res) => {
  const route = decodeURIComponent(new URL(req.url, `http://${HOST}:${PORT}`).pathname);

  let filePath;
  if (route === "/" || route === "/index.html") filePath = path.join(ROOT, "index.html");
  else if (route === "/admin" || route === "/admin/") filePath = path.join(ROOT, "admin.html");
  else filePath = path.join(ROOT, path.normalize(route).replace(/^([/\\])+/, ""));

  if (!filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "content-type": TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(data);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Site preview:  http://${HOST}:${PORT}/`);
  console.log(`Admin page:    http://${HOST}:${PORT}/admin`);
  console.log("Press Ctrl+C to stop.");
});
