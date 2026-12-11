/*
  MawaFlix admin backend.

  Purpose: add, edit and remove movies (with Google Drive links) and publish
  the change to GitHub Pages.

  - Runs only on this computer: http://127.0.0.1:5050/admin
  - Uses only Node built-in modules, so no `npm install` is needed.
  - Writes movies.js, then "Publish" runs git commit + git push.
  - GitHub Pages rebuilds the live site about 30-60 seconds after the push.

  Start:  npm start     (or: node server.js)
*/

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { execFileSync } = require("node:child_process");

const HOST = "127.0.0.1";
const PORT = Number(process.env.MAWAFLIX_PORT || process.env.PORT) || 5050;
const ROOT = __dirname;
const MOVIES_FILE = path.join(ROOT, "movies.js");
const BACKUP_DIR = path.join(ROOT, ".mawaflix-backups");
const FIELD_ORDER = [
  "id", "title", "year", "genre", "rating", "duration",
  "description", "poster", "driveId", "featured", "colors"
];
const STATIC_TYPES = {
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

/* ---------- data ---------- */

function readMovies() {
  const source = fs.readFileSync(MOVIES_FILE, "utf8");
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(source, sandbox, { timeout: 2000, filename: "movies.js" });
  const movies = sandbox.window.MOVIES;
  if (!Array.isArray(movies)) throw new Error("movies.js does not set window.MOVIES to an array.");
  return movies;
}

function formatValue(value) {
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return JSON.stringify(value).replace(/","/g, '", "');
  return "null";
}

function serializeMovies(movies) {
  const body = movies.map((movie) => {
    const keys = [
      ...FIELD_ORDER.filter((k) => movie[k] !== undefined && movie[k] !== ""),
      ...Object.keys(movie).filter((k) => !FIELD_ORDER.includes(k))
    ];
    const lines = keys.map((k) => `    ${k}: ${formatValue(movie[k])}`);
    return `  {\n${lines.join(",\n")}\n  }`;
  }).join(",\n");

  return `/*
  MAWAFLIX MOVIE DATA
  This file is written by the admin backend (server.js).
  You can also edit it by hand. Each movie needs a title and a driveId.
  Google Drive file ID: the long ID in a link like
  https://drive.google.com/file/d/FILE_ID/view
*/\nwindow.MOVIES = [\n${body}\n];\n`;
}

function backupCurrent() {
  try {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    fs.copyFileSync(MOVIES_FILE, path.join(BACKUP_DIR, `movies-${stamp}.js`));
    const old = fs.readdirSync(BACKUP_DIR).filter((f) => f.endsWith(".js")).sort();
    old.slice(0, Math.max(0, old.length - 20)).forEach((f) => {
      fs.rmSync(path.join(BACKUP_DIR, f), { force: true });
    });
  } catch (error) {
    console.warn("Backup skipped:", error.message);
  }
}

function writeMovies(movies) {
  backupCurrent();
  fs.writeFileSync(MOVIES_FILE, serializeMovies(movies), "utf8");
}

/* ---------- helpers ---------- */

function extractDriveId(input) {
  const value = String(input || "").trim();
  if (!value) return "";
  const patterns = [
    /\/file\/d\/([A-Za-z0-9_-]{10,})/,
    /[?&]id=([A-Za-z0-9_-]{10,})/,
    /\/d\/([A-Za-z0-9_-]{10,})/,
    /^([A-Za-z0-9_-]{10,})$/
  ];
  for (const pattern of patterns) {
    const match = value.match(pattern);
    if (match) return match[1];
  }
  return null;
}

function makeId(title, existing) {
  const base = String(title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "movie";
  const taken = new Set(existing.map((m) => m.id));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

function normalizeColors(input) {
  if (Array.isArray(input)) {
    const colors = input.map((c) => String(c).trim()).filter(Boolean);
    return colors.length ? colors.slice(0, 2) : undefined;
  }
  if (typeof input === "string" && input.trim()) {
    const colors = input.split(",").map((c) => c.trim()).filter(Boolean);
    return colors.length ? colors.slice(0, 2) : undefined;
  }
  return undefined;
}

function normalizeMovie(input, movies, current) {
  const title = String(input.title || "").trim();
  if (!title) throw new Error("Title is required.");

  const rawDrive = String(input.driveId || input.driveLink || "").trim();
  let driveId = "";
  if (rawDrive) {
    const parsed = extractDriveId(rawDrive);
    if (parsed === null) throw new Error("Cannot read the Google Drive link. Use a link like https://drive.google.com/file/d/FILE_ID/view");
    driveId = parsed;
  } else if (current) {
    driveId = current.driveId || "";
  }

  const year = Number.parseInt(String(input.year || "").trim(), 10);
  const movie = {
    id: current ? current.id : makeId(title, movies),
    title,
    year: Number.isFinite(year) && year > 1800 ? year : (current?.year ?? ""),
    genre: String(input.genre || "").trim() || current?.genre || "Drama",
    rating: String(input.rating || "").trim() || current?.rating || "",
    duration: String(input.duration || "").trim() || current?.duration || "",
    description: String(input.description || "").trim() || current?.description || "",
    poster: String(input.poster || "").trim(),
    driveId,
    featured: input.featured === true || input.featured === "true" || input.featured === "on",
    colors: normalizeColors(input.colors) || current?.colors || ["#43232e", "#161720"]
  };

  if (!movie.rating) delete movie.rating;
  if (!movie.duration) delete movie.duration;
  if (!movie.poster) movie.poster = "";
  return movie;
}

function gitInfo() {
  const run = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();
  try {
    const changes = run(["status", "--porcelain", "movies.js"]);
    return {
      branch: run(["rev-parse", "--abbrev-ref", "HEAD"]),
      remote: run(["remote", "get-url", "origin"]),
      lastCommit: run(["log", "-1", "--pretty=%h %s"]),
      unpublished: Boolean(changes)
    };
  } catch (error) {
    return { error: error.message };
  }
}

function publish(message) {
  const run = (args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: "pipe" }).trim();
  const changes = run(["status", "--porcelain", "movies.js"]);
  if (!changes) return { pushed: false, message: "No change to publish. movies.js already matches the repository." };

  run(["add", "movies.js"]);
  run(["commit", "-m", message || "Update movie catalogue"]);
  run(["push", "origin", "HEAD"]);
  return {
    pushed: true,
    message: "Pushed to GitHub. The live site updates in about 30-60 seconds.",
    commit: run(["log", "-1", "--pretty=%h %s"])
  };
}

/* ---------- http ---------- */

function sendJSON(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 200_000) reject(new Error("Request body too large."));
    });
    req.on("end", () => {
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error("Invalid JSON body.")); }
    });
    req.on("error", reject);
  });
}

function serveFile(res, filePath) {
  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
      res.end("Not found");
      return;
    }
    res.writeHead(200, {
      "content-type": STATIC_TYPES[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "cache-control": "no-store"
    });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${HOST}:${PORT}`);
  const route = url.pathname;

  try {
    if (route === "/api/movies" && req.method === "GET") {
      return sendJSON(res, 200, { movies: readMovies(), git: gitInfo() });
    }

    if (route === "/api/movies" && req.method === "POST") {
      const body = await readBody(req);
      const movies = readMovies();
      const movie = normalizeMovie(body, movies, null);
      const featured = movie.featured;
      if (featured) movies.forEach((m) => { m.featured = false; });
      movies.push(movie);
      writeMovies(movies);
      return sendJSON(res, 201, { movie, movies, git: gitInfo() });
    }

    const movieRoute = route.match(/^\/api\/movies\/([^/]+)$/);
    if (movieRoute) {
      const id = decodeURIComponent(movieRoute[1]);
      const movies = readMovies();
      const index = movies.findIndex((m) => m.id === id);

      if (req.method === "PUT") {
        if (index === -1) return sendJSON(res, 404, { error: "Movie not found." });
        const body = await readBody(req);
        const movie = normalizeMovie(body, movies, movies[index]);
        if (movie.featured) movies.forEach((m) => { m.featured = false; });
        movies[index] = movie;
        writeMovies(movies);
        return sendJSON(res, 200, { movie, movies, git: gitInfo() });
      }

      if (req.method === "DELETE") {
        if (index === -1) return sendJSON(res, 404, { error: "Movie not found." });
        const [removed] = movies.splice(index, 1);
        writeMovies(movies);
        return sendJSON(res, 200, { removed, movies, git: gitInfo() });
      }
    }

    if (route === "/api/publish" && req.method === "POST") {
      const body = await readBody(req);
      return sendJSON(res, 200, { ...publish(body.message), git: gitInfo() });
    }

    if (route === "/api/status" && req.method === "GET") {
      return sendJSON(res, 200, { git: gitInfo() });
    }

    /* static files */
    let filePath;
    if (route === "/" || route === "/index.html") filePath = path.join(ROOT, "index.html");
    else if (route === "/admin" || route === "/admin/") filePath = path.join(ROOT, "admin.html");
    else {
      const safe = path.normalize(route).replace(/^([/\\])+/, "");
      filePath = path.join(ROOT, safe);
      if (!filePath.startsWith(ROOT + path.sep)) {
        res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
        return res.end("Forbidden");
      }
    }
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) return serveFile(res, filePath);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not found");
  } catch (error) {
    sendJSON(res, 400, { error: error.message });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`MawaFlix admin:  http://${HOST}:${PORT}/admin`);
  console.log(`Site preview:    http://${HOST}:${PORT}/`);
  console.log("Press Ctrl+C to stop.");
});
