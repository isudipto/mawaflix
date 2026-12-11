(() => {
  const movies = window.MOVIES || [];
  const $ = (id) => document.getElementById(id);
  const state = { genre: "All", query: "", selected: null, sort: "featured" };
  const progressKey = "mawaflix-progress-v1";

  const getProgress = () => {
    try { return JSON.parse(localStorage.getItem(progressKey) || "{}"); }
    catch { return {}; }
  };
  const saveProgress = (id) => {
    const progress = getProgress();
    progress[id] = { updatedAt: Date.now() };
    localStorage.setItem(progressKey, JSON.stringify(progress));
    renderContinue();
  };
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));

  function posterMarkup(movie, eager) {
    if (movie.poster) return `<img src="${escapeHTML(movie.poster)}" alt="${escapeHTML(movie.title)} poster" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} onerror="this.remove()">`;
    const colors = movie.colors || ["#49313a", "#151720"];
    return `<div class="poster-fallback" style="--poster-a:${escapeHTML(colors[0])};--poster-b:${escapeHTML(colors[1])}">
      <span class="poster-brand">MAWAFLIX ORIGINALS</span>
      <span class="poster-title">${escapeHTML(movie.title)}</span>
      <span class="poster-year">${escapeHTML(movie.year)}</span>
    </div>`;
  }

  function cardMarkup(movie, index = 0) {
    return `<article class="movie-card" data-id="${escapeHTML(movie.id)}" tabindex="0" role="button" aria-label="View ${escapeHTML(movie.title)}">
      <div class="poster">${posterMarkup(movie, index === 0)}${movie.featured ? '<span class="card-badge">FEATURED</span>' : ""}</div>
      <div class="card-info"><h3 class="card-title">${escapeHTML(movie.title)}</h3>
      <div class="card-sub"><span>${escapeHTML(movie.genre)} · ${escapeHTML(movie.year)}</span><span>★ ${escapeHTML(movie.rating)}</span></div></div>
    </article>`;
  }

  function renderGenres() {
    const genres = ["All", ...new Set(movies.map(m => m.genre).filter(Boolean))];
    $("genreBar").innerHTML = genres.map(g => `<button class="genre-chip ${state.genre === g ? "selected" : ""}" data-genre="${escapeHTML(g)}">${escapeHTML(g)}</button>`).join("");
  }

  function renderMovies() {
    const filtered = movies.filter(m =>
      (state.genre === "All" || m.genre === state.genre) &&
      `${m.title} ${m.genre} ${m.year} ${m.description || ""}`.toLowerCase().includes(state.query.toLowerCase())
    );
    const num = (v) => Number(String(v ?? "").replace(/[^0-9.]/g, "")) || 0;
    const sorters = {
      featured: (a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0),
      "year-desc": (a, b) => num(b.year) - num(a.year),
      "year-asc": (a, b) => num(a.year) - num(b.year),
      rating: (a, b) => num(b.rating) - num(a.rating),
      title: (a, b) => String(a.title).localeCompare(String(b.title))
    };
    filtered.sort(sorters[state.sort] || sorters.featured);
    $("movieGrid").innerHTML = filtered.map(cardMarkup).join("");
    $("resultCount").textContent = `${filtered.length} ${filtered.length === 1 ? "movie" : "movies"}`;
    $("emptyState").hidden = filtered.length !== 0;
    const noMoviesYet = movies.length === 0;
    $("emptyTitle").textContent = noMoviesYet ? "No movies yet" : "No movies found";
    $("emptyText").textContent = noMoviesYet
      ? "Add your first movie from the admin page."
      : "Try another title or choose a different genre.";
  }

  function renderContinue() {
    const progress = getProgress();
    const watched = movies.filter(m => progress[m.id]).sort((a,b) => progress[b.id].updatedAt - progress[a.id].updatedAt);
    $("continueSection").hidden = watched.length === 0;
    $("continueRow").innerHTML = watched.map(cardMarkup).join("");
  }

  function openDetails(id) {
    const movie = movies.find(m => m.id === id);
    if (!movie) return;
    state.selected = movie;
    $("detailTitle").textContent = movie.title;
    $("detailLabel").textContent = `${movie.genre.toUpperCase()} · MAWAFLIX COLLECTION`;
    $("detailMeta").innerHTML = `<span>★ ${escapeHTML(movie.rating)}</span><span>${escapeHTML(movie.year)}</span><span>${escapeHTML(movie.duration || "")}</span><span>${escapeHTML(movie.genre)}</span>`;
    $("detailDescription").textContent = movie.description || "No description added yet.";
    $("detailArt").innerHTML = movie.poster ? `<img src="${escapeHTML(movie.poster)}" alt="">` : "";
    if (!movie.poster) $("detailArt").style.background = `linear-gradient(110deg,${movie.colors?.[0] || "#43232e"},${movie.colors?.[1] || "#161720"})`;
    $("detailModal").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function driveFileId(value) {
    const text = String(value ?? "").trim();
    if (!text) return "";
    const match = text.match(/\/file\/d\/([A-Za-z0-9_-]{10,})|[?&]id=([A-Za-z0-9_-]{10,})|\/d\/([A-Za-z0-9_-]{10,})|^([A-Za-z0-9_-]{10,})$/);
    return match ? (match[1] || match[2] || match[3] || match[4] || "") : "";
  }

  function openPlayer(movie) {
    if (!movie) return;
    const fileId = driveFileId(movie.driveId);
    $("detailModal").hidden = true;
    $("playerTitle").textContent = movie.title;
    if (!fileId) {
      $("playerFrame").innerHTML = `<div class="player-placeholder"><span>▶</span><p>Google Drive video ID not added yet.</p></div>`;
      showToast("Add this movie's Google Drive ID in movies.js first.");
    } else {
      const src = `https://drive.google.com/file/d/${encodeURIComponent(fileId)}/preview`;
      $("playerFrame").innerHTML = `<iframe src="${src}" title="${escapeHTML(movie.title)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen loading="lazy" referrerpolicy="no-referrer"></iframe>`;
      saveProgress(movie.id);
    }
    $("playerModal").hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeModal(id) {
    $(id).hidden = true;
    if ($("detailModal").hidden && $("playerModal").hidden) document.body.style.overflow = "";
    if (id === "playerModal") $("playerFrame").innerHTML = `<div class="player-placeholder"><span>▶</span><p>Choose a movie to start watching</p></div>`;
  }

  let toastTimer;
  function showToast(message) {
    $("toast").textContent = message;
    $("toast").classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $("toast").classList.remove("show"), 2600);
  }

  document.addEventListener("click", (event) => {
    const genre = event.target.closest("[data-genre]");
    if (genre) {
      state.genre = genre.dataset.genre;
      renderGenres(); renderMovies();
      return;
    }
    const card = event.target.closest(".movie-card");
    if (card) openDetails(card.dataset.id);
    const close = event.target.closest("[data-close]");
    if (close) closeModal(close.dataset.close);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (!$("playerModal").hidden) closeModal("playerModal");
      else if (!$("detailModal").hidden) closeModal("detailModal");
    }
    if (event.key === "/" && !["INPUT","TEXTAREA"].includes(document.activeElement.tagName)) {
      event.preventDefault(); $("searchInput").focus();
    }
    if ((event.key === "Enter" || event.key === " ") && event.target.matches(".movie-card")) {
      event.preventDefault(); openDetails(event.target.dataset.id);
    }
  });

  $("searchInput").addEventListener("input", e => { state.query = e.target.value.trim(); renderMovies(); });
  $("sortSelect").addEventListener("change", e => { state.sort = e.target.value; renderMovies(); });
  $("heroPlay").addEventListener("click", () => openPlayer(movies.find(m => m.featured) || movies[0]));
  $("heroDetails").addEventListener("click", () => openDetails((movies.find(m => m.featured) || movies[0])?.id));
  $("detailPlay").addEventListener("click", () => openPlayer(state.selected));
  $("aboutButton").addEventListener("click", () => showToast("MawaFlix — your personal movie collection."));
  $("yearNow").textContent = new Date().getFullYear();

  const featured = movies.find(m => m.featured) || movies[0];
  if (featured) {
    $("heroTitle").innerHTML = `${escapeHTML(featured.title.split(" ").slice(0,2).join(" "))}<br><em>${escapeHTML(featured.title.split(" ").slice(2).join(" ") || "Now showing.")}</em>`;
    $("heroDescription").textContent = featured.description;
    $("heroRating").textContent = ` ${featured.rating}`;
    $("heroGenre").textContent = featured.genre;
    $("heroYear").textContent = featured.year;
    if (featured.poster) $("hero").style.backgroundImage = `linear-gradient(90deg,#08090d 0%,rgba(8,9,13,.92) 32%,rgba(8,9,13,.5) 100%),url("${featured.poster}")`;
    $("hero").style.backgroundSize = "cover";
    $("hero").style.backgroundPosition = "center";
  }
  $("heroCount").textContent = String(Math.max(movies.length, 1)).padStart(2, "0");
  renderGenres();
  renderMovies();
  renderContinue();
})();
