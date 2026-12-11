/*
  Shared catalogue helpers for MawaFlix.
  Used by admin.html (GitHub mode) and by server.js (optional local mode).
  Works in a browser and in Node.
  Sources: "drive" (Google Drive), "youtube", "link" (a direct video file URL).
*/
(function (root) {
  const FIELD_ORDER = [
    "id", "title", "type", "source", "year", "genre", "rating", "duration",
    "description", "poster", "driveId", "youtubeId", "videoUrl", "episodes",
    "audio", "featured", "colors"
  ];

  const SOURCES = ["drive", "youtube", "link"];
  const VALUE_KEY = { drive: "driveId", youtube: "youtubeId", link: "videoUrl" };
  const EPISODE_KEYS = ["title", "source", "driveId", "youtubeId", "videoUrl"];
  const AUDIO_KEYS = ["label", "source", "driveId", "youtubeId", "videoUrl"];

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

  /* Read a YouTube video ID from many link shapes, or "" for empty input and null for bad input. */
  function extractYouTubeId(input) {
    const value = String(input || "").trim();
    if (!value) return "";
    const patterns = [
      /[?&]v=([A-Za-z0-9_-]{11})/,
      /youtu\.be\/([A-Za-z0-9_-]{11})/,
      /\/shorts\/([A-Za-z0-9_-]{11})/,
      /\/embed\/([A-Za-z0-9_-]{11})/,
      /\/live\/([A-Za-z0-9_-]{11})/,
      /^([A-Za-z0-9_-]{11})$/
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
    if (Array.isArray(value)) return JSON.stringify(value).replace(/",/g, '", ');
    return "null";
  }

  function rowLine(item, keys) {
    const parts = keys
      .filter((key) => item[key] !== undefined && item[key] !== "")
      .map((key) => `${key}: ${JSON.stringify(String(item[key]))}`);
    return `      { ${parts.join(", ")} }`;
  }

  const episodeLine = (episode) => rowLine(episode, EPISODE_KEYS);
  const audioLine = (audio) => rowLine(audio, AUDIO_KEYS);

  /* Guess where a pasted link comes from: YouTube, Google Drive or a direct file. */
  function detectVideoSource(input) {
    const value = String(input || "").trim();
    if (/youtu\.?be/i.test(value) || /youtube\.com/i.test(value)) return "youtube";
    if (/drive\.google\.com/i.test(value) || /^[A-Za-z0-9_-]{20,}$/.test(value)) return "drive";
    return "link";
  }

  function serializeMovies(movies) {
    const body = (movies || []).map((movie) => {
      const keys = [
        ...FIELD_ORDER.filter((k) => movie[k] !== undefined && !(k === "episodes" && !movie[k].length)),
        ...Object.keys(movie).filter((k) => !FIELD_ORDER.includes(k))
      ];
      const lines = keys.map((k) => {
        if (k === "episodes" && Array.isArray(movie[k])) {
          return `    episodes: [\n${movie[k].map(episodeLine).join(",\n")}\n    ]`;
        }
        if (k === "audio" && Array.isArray(movie[k])) {
          return `    audio: [\n${movie[k].map(audioLine).join(",\n")}\n    ]`;
        }
        return `    ${k}: ${formatValue(movie[k])}`;
      });
      return `  {\n${lines.join(",\n")}\n  }`;
    }).join(",\n");

    return `/*
  MAWAFLIX MOVIE DATA
  Edit this file by hand or with the admin page (admin.html).
  Each entry needs a title and one video link.
  Google Drive: https://drive.google.com/file/d/FILE_ID/view
  YouTube: https://www.youtube.com/watch?v=VIDEO_ID
  Direct link: a full https link to a video file.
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

  function normalizeSource(value) {
    const text = String(value || "").toLowerCase();
    return SOURCES.includes(text) ? text : "drive";
  }

  /* Turn a pasted link into the ID or URL that the site needs. Throws an Error for a bad link. */
  function readVideoValue(raw, sourceType, label) {
    const text = String(raw || "").trim();
    if (!text) return "";
    if (sourceType === "youtube") {
      const id = extractYouTubeId(text);
      if (!id) throw new Error(`${label} cannot read this YouTube link. Use a link like https://www.youtube.com/watch?v=VIDEO_ID`);
      return id;
    }
    if (sourceType === "link") {
      if (!/^https?:\/\/\S+$/i.test(text)) throw new Error(`${label} needs a full video link that starts with http.`);
      return text;
    }
    const id = extractDriveId(text);
    if (id === null) {
      throw new Error(`${label} cannot read the Google Drive link. Use a link like https://drive.google.com/file/d/FILE_ID/view`);
    }
    return id;
  }

  /* Build a clean movie object. Throws an Error for user mistakes. */
  function normalizeMovie(input, movies, current) {
    const title = String(input.title || "").trim();
    if (!title) throw new Error("Title is required.");

    const type = String(input.type || "").toLowerCase() === "series" ? "series" : "movie";
    const sourceType = input.source ? normalizeSource(input.source) : normalizeSource(current && current.source);
    const valueKey = VALUE_KEY[sourceType];

    const year = Number.parseInt(String(input.year || "").trim(), 10);
    const movie = {
      id: current ? current.id : makeId(title, movies),
      title,
      type,
      source: sourceType,
      year: Number.isFinite(year) && year > 1800 ? year : (current?.year ?? ""),
      genre: String(input.genre || "").trim() || current?.genre || "Drama",
      rating: String(input.rating || "").trim() || current?.rating || "",
      duration: String(input.duration || "").trim() || current?.duration || "",
      description: String(input.description || "").trim() || current?.description || "",
      poster: String(input.poster || "").trim(),
      featured: input.featured === true || input.featured === "true" || input.featured === "on",
      colors: normalizeColors(input.colors) || current?.colors || ["#43232e", "#161720"]
    };

    if (type === "series") {
      const list = Array.isArray(input.episodes) ? input.episodes : (current && current.episodes) || [];
      const episodes = [];
      list.forEach((episode, index) => {
        const name = String((episode && episode.title) || "").trim() || `Episode ${index + 1}`;
        const epSource = episode && episode.source ? normalizeSource(episode.source) : sourceType;
        const raw = String((episode && episode[VALUE_KEY[epSource]]) || "").trim();
        if (!raw) return;
        const value = readVideoValue(raw, epSource, `Episode "${name}":`);
        const entry = { title: name };
        if (epSource !== sourceType) entry.source = epSource;
        entry[VALUE_KEY[epSource]] = value;
        episodes.push(entry);
      });
      if (!episodes.length) throw new Error("A web series needs at least one episode link.");
      movie.episodes = episodes;
    } else {
      const raw = String(input[valueKey] || "").trim();
      if (raw) movie[valueKey] = readVideoValue(raw, sourceType, "The video");
      else if (current && current[valueKey]) movie[valueKey] = current[valueKey];

      /* Extra audio versions: one separate file per language. A single file
         with two audio tracks cannot switch inside a browser or Drive. */
      if (Array.isArray(input.audio)) {
        const audio = [];
        input.audio.forEach((entry, index) => {
          const label = String((entry && entry.label) || "").trim() || `Audio ${index + 2}`;
          const link = String((entry && entry.value) || "").trim();
          if (!link) return;
          const kind = detectVideoSource(link);
          const item = { label };
          if (kind !== sourceType) item.source = kind;
          item[VALUE_KEY[kind]] = readVideoValue(link, kind, `Audio "${label}":`);
          audio.push(item);
        });
        if (audio.length) movie.audio = audio;
      } else if (current && Array.isArray(current.audio) && current.audio.length) {
        movie.audio = current.audio;
      }
    }

    if (!movie.rating) delete movie.rating;
    if (!movie.duration) delete movie.duration;
    movie.poster = movie.poster || "";
    return movie;
  }

  const api = {
    FIELD_ORDER,
    SOURCES,
    VALUE_KEY,
    extractDriveId,
    extractYouTubeId,
    makeId,
    serializeMovies,
    parseMovies,
    normalizeColors,
    normalizeSource,
    detectVideoSource,
    readVideoValue,
    normalizeMovie
  };

  root.CatalogTools = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof globalThis !== "undefined" ? globalThis : this);
