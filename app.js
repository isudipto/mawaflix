(() => {
  const movies = window.MOVIES || [];
  const $ = (id) => document.getElementById(id);
  const state = { genre: "All", query: "", selected: null, sort: "featured", audio: 0, resume: 0, episode: null, current: null };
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

  const episodesOf = (movie) => (movie && movie.type === "series" && Array.isArray(movie.episodes) ? movie.episodes : []);

  /* Full screen for the player. The app (WebView) cannot use the browser full
     screen API, so the page has its own full screen mode. In the app the phone
     turns to landscape by itself, like YouTube. */
  const playerModal = document.querySelector(".player-modal");
  const appBridge = window.MawaApp || null;
  const inFullscreen = () => playerModal.classList.contains("is-fullscreen");

  function setPlayerFullscreen(on) {
    playerModal.classList.toggle("is-fullscreen", on);
    document.body.classList.toggle("player-expanded", on);
    $("playerNote").hidden = on;
    $("playerFull").textContent = on ? "⤡" : "⛶";
    $("playerFull").setAttribute("aria-label", on ? "Exit full screen" : "Full screen");
    if (appBridge && appBridge.setFullscreen) {
      try { appBridge.setFullscreen(on); } catch (err) { /* old app build */ }
    }
  }

  /* The app calls this when the phone's Back button leaves full screen. */
  window.MawaPlayerExit = () => setPlayerFullscreen(false);

  function lockLandscape(on) {
    if (!screen.orientation || !screen.orientation.lock) return;
    try {
      if (on) screen.orientation.lock("landscape");
      else screen.orientation.unlock();
    } catch (err) { /* the browser may refuse; the user can turn the phone */ }
  }

  function cardMarkup(movie, index = 0) {
    const episodes = episodesOf(movie);
    const badge = movie.featured
      ? '<span class="card-badge">FEATURED</span>'
      : episodes.length ? '<span class="card-badge series">SERIES</span>' : "";
    const sub = episodes.length
      ? `${escapeHTML(movie.genre)} · ${episodes.length} ${episodes.length === 1 ? "episode" : "episodes"}`
      : `${escapeHTML(movie.genre)} · ${escapeHTML(movie.year)}`;
    return `<article class="movie-card" data-id="${escapeHTML(movie.id)}" tabindex="0" role="button" aria-label="View ${escapeHTML(movie.title)}">
      <div class="poster">${posterMarkup(movie, index === 0)}${badge}</div>
      <div class="card-info"><h3 class="card-title">${escapeHTML(movie.title)}</h3>
      <div class="card-sub"><span>${sub}</span><span>★ ${escapeHTML(movie.rating)}</span></div></div>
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

  function openDetails(id) {
    const movie = movies.find(m => m.id === id);
    if (!movie) return;
    state.selected = movie;
    state.audio = 0;
    state.resume = 0;
    $("detailTitle").textContent = movie.title;
    $("detailLabel").textContent = `${movie.genre.toUpperCase()} · MAWAFLIX COLLECTION`;
    $("detailMeta").innerHTML = `<span>★ ${escapeHTML(movie.rating)}</span><span>${escapeHTML(movie.year)}</span><span>${escapeHTML(movie.duration || "")}</span><span>${escapeHTML(movie.genre)}</span>`;
    $("detailDescription").textContent = movie.description || "No description added yet.";
    const episodes = episodesOf(movie);
    $("detailEpisodes").hidden = episodes.length === 0;
    $("detailEpisodes").innerHTML = episodes.map((ep, i) => `<button class="ep-play" type="button" data-episode="${i}">
        <span class="ep-num">${i + 1}</span><span class="ep-name">${escapeHTML(ep.title)}</span><span class="ep-go">▶</span>
      </button>`).join("");
    $("detailPlay").textContent = episodes.length ? "▶ Play episode 1" : movie.type === "series" ? "▶ No episodes yet" : "▶ Play movie";
    $("detailPlay").disabled = movie.type === "series" && episodes.length === 0;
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

  /* One video entry can come from Google Drive, YouTube or a direct video link. */
  function videoOf(item, sourceHint) {
    if (!item) return null;
    const source = item.source || sourceHint || "drive";
    if (source === "youtube" && item.youtubeId) return { kind: "youtube", value: item.youtubeId };
    if (source === "link" && item.videoUrl) return { kind: "link", value: item.videoUrl };
    const fileId = driveFileId(item.driveId);
    return fileId ? { kind: "drive", value: fileId } : null;
  }

  /* Extra audio versions. Each one is a separate file with one language,
     because a browser cannot switch the tracks inside one video file. */
  function audioChoices(movie) {
    if (!movie || !Array.isArray(movie.audio)) return [];
    return movie.audio
      .map((entry) => ({ label: String(entry.label || "").trim(), video: videoOf(entry) }))
      .filter((entry) => entry.video);
  }

  function openPlayer(movie, episode) {
    if (!movie) return;
    const episodes = episodesOf(movie);
    const part = episode || (episodes.length ? episodes[0] : null);
    state.episode = part || null;
    state.current = movie;
    const choices = episodes.length ? [] : audioChoices(movie);
    if (state.audio > choices.length) state.audio = 0;
    const chosen = state.audio > 0 ? choices[state.audio - 1] : null;
    const resumeAt = state.resume > 0 ? state.resume : 0;
    const video = chosen ? chosen.video : videoOf(part || movie, movie.source);
    const title = part ? `${movie.title} — ${part.title}` : movie.title;
    $("detailModal").hidden = true;
    $("playerTitle").textContent = title;
    $("playerOpen").hidden = !video;

    /* Audio menu: the original file and one entry per extra language. */
    $("playerAudioRow").hidden = choices.length === 0;
    if (choices.length) {
      const audioMenu = $("playerAudio");
      audioMenu.innerHTML = `<option value="0">Original audio</option>`
        + choices.map((choice, index) => `<option value="${index + 1}">${escapeHTML(choice.label || `Audio ${index + 2}`)}</option>`).join("");
      audioMenu.value = String(state.audio);
    }

    if (!video) {
      const message = movie.type === "series" ? "No episodes added yet." : "No video link added yet.";
      $("playerFrame").innerHTML = `<div class="player-placeholder"><span>▶</span><p>${message}</p></div>`;
      showToast(message);
    } else if (video.kind === "youtube") {
      const src = `https://www.youtube.com/embed/${encodeURIComponent(video.value)}?rel=0&playsinline=1`;
      $("playerOpen").href = `https://www.youtube.com/watch?v=${encodeURIComponent(video.value)}`;
      $("playerOpen").textContent = "Open on YouTube";
      /* YouTube needs the page address as referrer. Without it YouTube blocks
         the video and shows "Video player configuration error". */
      $("playerNote").textContent = "Playback is provided by YouTube. Tap ⛶ for full screen. If the video does not play, the owner may have turned off embedding for other websites. Tap Open on YouTube.";
      $("playerFrame").innerHTML = `<iframe src="${escapeHTML(src)}" title="${escapeHTML(title)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    } else if (video.kind === "link") {
      $("playerOpen").href = video.value;
      $("playerOpen").textContent = "Open video";
      $("playerNote").textContent = "Playback comes from the video file's own host. If it does not play, that host may block playing the file in a browser.";
      $("playerFrame").innerHTML = `<video class="player-video" src="${escapeHTML(video.value)}" controls playsinline preload="metadata"></video>`;
      /* Keep the same moment when the user switches the language. */
      const direct = $("playerFrame").querySelector("video");
      if (direct && resumeAt > 0) {
        direct.addEventListener("loadedmetadata", () => {
          try { direct.currentTime = resumeAt; } catch (err) { /* start at the beginning */ }
        }, { once: true });
      }
    } else {
      const src = `https://drive.google.com/file/d/${encodeURIComponent(video.value)}/preview`;
      $("playerOpen").href = `https://drive.google.com/file/d/${encodeURIComponent(video.value)}/view`;
      $("playerOpen").textContent = "Open in Drive";
      $("playerNote").textContent = "Playback is provided by Google Drive. Tap ⛶ for full screen: the app turns the video to landscape. If the play bar does not show, tap Open in Drive. If playback is unavailable, check the file's sharing settings and Google Drive playback limits.";
      $("playerFrame").innerHTML = `<iframe src="${escapeHTML(src)}" title="${escapeHTML(title)}" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowfullscreen referrerpolicy="no-referrer"></iframe>`;
    }

    $("playerModal").hidden = false;
    document.body.style.overflow = "hidden";
    state.resume = 0;
  }

  function closeModal(id) {
    $(id).hidden = true;
    if ($("detailModal").hidden && $("playerModal").hidden) document.body.style.overflow = "";
    if (id === "playerModal") {
      if (inFullscreen()) setPlayerFullscreen(false);
      $("playerFrame").innerHTML = `<div class="player-placeholder"><span>▶</span><p>Choose a movie to start watching</p></div>`;
      $("playerOpen").hidden = true;
      $("playerAudioRow").hidden = true;
      state.audio = 0;
    }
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
    const episode = event.target.closest("[data-episode]");
    if (episode && state.selected) {
      openPlayer(state.selected, episodesOf(state.selected)[Number(episode.dataset.episode)]);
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
  $("detailPlay").addEventListener("click", () => {
    if (!state.selected) return;
    const episodes = episodesOf(state.selected);
    openPlayer(state.selected, episodes.length ? episodes[0] : null);
  });
  /* Full screen button. In the app the page fills the screen and the app turns
     the phone to landscape. In a browser it also asks for real full screen. */
  $("playerFull").addEventListener("click", async () => {
    const on = !inFullscreen();
    setPlayerFullscreen(on);
    if (appBridge) return;
    if (on && playerModal.requestFullscreen) {
      try { await playerModal.requestFullscreen(); } catch (err) { /* page mode is enough */ }
    } else if (!on && document.fullscreenElement) {
      try { await document.exitFullscreen(); } catch (err) {}
    }
    lockLandscape(on);
  });

  /* The user left the browser full screen with Back or Escape. */
  document.addEventListener("fullscreenchange", () => {
    if (document.fullscreenElement || !inFullscreen() || appBridge) return;
    setPlayerFullscreen(false);
    lockLandscape(false);
  });

  /* Switch language: load the other audio file at the same moment. */
  $("playerAudio").addEventListener("change", (event) => {
    const movie = state.current;
    if (!movie) return;
    const wanted = Number(event.target.value) || 0;
    const playing = $("playerFrame").querySelector("video");
    state.resume = playing ? playing.currentTime : 0;
    state.audio = wanted;
    const label = wanted > 0 ? (audioChoices(movie)[wanted - 1] || {}).label : "";
    openPlayer(movie, state.episode);
    if (label) showToast(`${label} audio`);
  });

  $("aboutButton").addEventListener("click", () => showToast("MawaFlix — your personal movie collection."));
  $("yearNow").textContent = new Date().getFullYear();

  const featured = movies.find(m => m.featured) || movies[0];
  if (featured) {
    $("heroTitle").innerHTML = `${escapeHTML(featured.title.split(" ").slice(0,2).join(" "))}<br><em>${escapeHTML(featured.title.split(" ").slice(2).join(" ") || "Now showing.")}</em>`;
    $("heroDescription").textContent = featured.description;
    $("heroRating").textContent = featured.rating ? ` ${featured.rating}` : " FEATURED";
    $("heroGenre").textContent = featured.genre;
    $("heroYear").textContent = featured.year;
    if (featured.poster) $("hero").style.backgroundImage = `linear-gradient(90deg,#08090d 0%,rgba(8,9,13,.92) 32%,rgba(8,9,13,.5) 100%),url("${featured.poster}")`;
    $("hero").style.backgroundSize = "cover";
    $("hero").style.backgroundPosition = "center";
  }
  $("heroCount").textContent = String(Math.max(movies.length, 1)).padStart(2, "0");
  renderGenres();
  renderMovies();
})();
