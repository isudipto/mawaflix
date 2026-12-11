/*
  Shared movie catalogue helpers for MawaFlix.
  Used by admin.html (GitHub mode) and by server.js (optional local mode).
  Works in a browser and in Node.
*/
(function (root) {
  const FIELD_ORDER = [
    "id", "title", "type", "year", "genre", "rating", "duration",
    "description", "poster", "driveId", "episodes", "featured", "colors"
  ];

  /* Read a Drive file ID from a share link, or return "" for empty input and null for bad input. */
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
    const taken = new Set((existing || []).map((m) => m.id));
    if (!taken.has(base)) return base;
    let n = 2;
    while (taken.has(`${base}-${n}`)) n += 1;
    return `${base}-${n}`;
  }

  function formatValue(value) {
    if (typeof value === "string") return JSON.stringify(value);
    if (typeof value === "number" || typeof value === "boolean") return String(value);
    if (Array.isArray(value)) return JSON.stringify(value).replace(/","/g, '", "');
    return "null";
  }

  function serializeMovies(movies) {
    const body = (movies || []).map((movie) => {
      const keys = [
        ...FIELD_ORDER.filter((k) => movie[k] !== undefined),
        ...Object.keys(movie).filter((k) => !FIELD_ORDER.includes(k))
      ];
      const lines = keys.map((k) => {
        if (k === "episodes" && Array.isArray(movie[k])) {
          const rows = movie[k].map((ep) => `      { title: ${JSON.stringify(String(ep.title || ""))}, driveId: ${JSON.stringify(String(ep.driveId || ""))} }`).join(",\n");
          return `    episodes: [\n${rows}\n    ]`;
        }
        return `    ${k}: ${formatValue(movie[k])}`;
      });
      return `  {\n${lines.join(",\n")}\n  }`;
    }).join(",\n");

    return `/*
  MAWAFLIX MOVIE DATA
  Edit this file by hand or with the admin page (admin.html).
  Each movie needs a title and a driveId.
  Google Drive file ID: the long ID in a link like
  https://drive.google.com/file/d/FILE_ID/view
*/\nwindow.MOVIES = ${body ? `[\n${body}\n]` : "[]"};\n`;
  }

  function parseMovies(source) {
    const sandbox = {};
    new Function("window", String(source))(sandbox);
    if (!Array.isArray(sandbox.MOVIES)) throw new Error("movies.js does not set window.MOVIES to an array.");
    return sandbox.MOVIES;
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

  /* Build a clean movie object. Throws an Error for user mistakes. */
  function normalizeMovie(input, movies, current) {
    const title = String(input.title || "").trim();
    if (!title) throw new Error("Title is required.");
    const type = String(input.type || "").toLowerCase() === "series" ? "series" : "movie";

    const rawDrive = String(input.driveId || input.driveLink || "").trim();
    let driveId = "";
    if (rawDrive) {
      const parsed = extractDriveId(rawDrive);
      if (parsed === null) {
        throw new Error("Cannot read the Google Drive link. Use a link like https://drive.google.com/file/d/FILE_ID/view");
      }
      driveId = parsed;
    } else if (current) {
      driveId = current.driveId || "";
    }

    const year = Number.parseInt(String(input.year || "").trim(), 10);
    const movie = {
      id: current ? current.id : makeId(title, movies),
      title,
      type,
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

    if (type === "series") {
      const source = Array.isArray(input.episodes) ? input.episodes : (current && current.episodes) || [];
      const episodes = [];
      source.forEach((ep, index) => {
        const raw = String((ep && ep.driveId) || "").trim();
        if (!raw) return;
        const name = String((ep && ep.title) || "").trim() || `Episode ${index + 1}`;
        const parsed = extractDriveId(raw);
        if (parsed === null) {
          throw new Error(`Episode "${name}": cannot read the Google Drive link. Use a link like https://drive.google.com/file/d/FILE_ID/view`);
        }
        episodes.push({ title: name, driveId: parsed });
      });
      if (!episodes.length) throw new Error("A web series needs at least one episode with a Google Drive link.");
      movie.episodes = episodes;
      delete movie.driveId;
    }

    if (!movie.rating) delete movie.rating;
    if (!movie.duration) delete movie.duration;
    movie.poster = movie.poster || "";
    return movie;
  }

  const api = {
    FIELD_ORDER,
    extractDriveId,
    makeId,
    serializeMovies,
    parseMovies,
    normalizeColors,
    normalizeMovie
  };

  root.CatalogTools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
