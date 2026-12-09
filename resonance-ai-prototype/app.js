(() => {
  const STORAGE_KEY = "resonance_reworked_proto_v2";

  const defaultState = () => ({
    role: "listener",
    tab: "home",
    subscreen: null,
    auditTab: "flags",
    landingGenre: "All",
    macMode: false,
    a11yLarge: false,
    a11yContrast: false,
    user: {
      isGuest: true,
      name: "Guest Listener",
      email: "",
      age: 24,
      parentApproved: false,
      guestBooksPlayed: ["book-1"],
      verifiedCreator: false,
      voiceSampleReady: false,
      voiceConsentGiven: false,
      passphraseRead: false,
      voiceDurationSec: 0
    },
    offlineMode: false,
    micDeniedSim: false,
    searchQuery: "",
    searchGenre: "All",
    draftFilter: "all",
    books: JSON.parse(JSON.stringify(window.RESONANCE_SEED.books)),
    works: JSON.parse(JSON.stringify(window.RESONANCE_SEED.creatorWorks)),
    downloads: ["book-4"],
    bookmarks: [
      { id: "bm-1", bookId: "book-1", chapterIndex: 0, timeSec: 65, note: "Great pacing and clarity" }
    ],
    notifications: [
      { id: "n1", text: "Midnight Monologues passed editorial review and is Ready to publish.", unread: true }
    ],
    player: {
      bookId: null,
      chapterIndex: 0,
      positionSec: 0,
      playing: false,
      speed: 1.0
    },
    recording: {
      active: false,
      interrupted: false,
      seconds: 0
    },
    submittingIds: []
  });

  let state = loadState();
  let playTimer = null;
  let recTimer = null;
  let searchDebounce = null;
  let audioCtx = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaultState();
      const parsed = JSON.parse(raw);
      return { ...defaultState(), ...parsed, recording: defaultState().recording, submittingIds: [] };
    } catch {
      return defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  function fmtDur(sec) {
    const mins = Math.floor(sec / 60);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return h > 0 ? `${h}h ${m}m` : `${Math.max(1, mins)}m`;
  }

  function fmtTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r.toString().padStart(2, "0")}`;
  }

  function showToast(msg, isError = false) {
    const el = document.getElementById("toast");
    el.textContent = msg;
    el.className = isError ? "toast error" : "toast";
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), 3200);
  }

  function playSoftChime(freq = 440) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.025, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.16);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.17);
    } catch {
      // Optional audio chime
    }
  }

  function getBook(id) {
    return state.books.find((b) => b.id === id);
  }

  function openModal(html) {
    document.getElementById("modalSheet").innerHTML = html;
    document.getElementById("modalOverlay").classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modalOverlay").classList.add("hidden");
  }

  // --- Playback Engine ---
  function startPlayback(bookId, chapterIndex = 0, timeSec = 0) {
    const book = getBook(bookId);
    if (!book) {
      showToast("This audiobook is no longer published.", true);
      return;
    }

    const isDownloaded = state.downloads.includes(bookId);
    if (state.offlineMode && !isDownloaded) {
      showToast("Offline Mode: Download this book over Wi-Fi first.", true);
      return;
    }

    if (state.user.isGuest && !state.user.guestBooksPlayed.includes(bookId)) {
      if (state.user.guestBooksPlayed.length >= 6) {
        openGuestLimitModal();
        return;
      }
      state.user.guestBooksPlayed.push(bookId);
    }

    state.player = {
      bookId,
      chapterIndex,
      positionSec: timeSec,
      playing: true,
      speed: state.player.speed || 1.0
    };
    playSoftChime(523.25);
    syncPlayTimer();
    saveState();
    renderAppOnly();
  }

  function togglePlayPause() {
    if (!state.player.bookId) return;
    if (state.offlineMode && !state.downloads.includes(state.player.bookId) && !state.player.playing) {
      showToast("Offline: Cannot stream un-downloaded audio.", true);
      return;
    }
    state.player.playing = !state.player.playing;
    if (state.player.playing) playSoftChime(440);
    syncPlayTimer();
    saveState();
    renderMiniPlayer();
    renderLockScreenBar();
    if (!document.getElementById("modalOverlay").classList.contains("hidden") && document.getElementById("playerModalBody")) {
      openPlayerModal();
    }
  }

  function syncPlayTimer() {
    clearInterval(playTimer);
    if (!state.player.playing) return;
    playTimer = setInterval(() => {
      const book = getBook(state.player.bookId);
      if (!book) {
        state.player.bookId = null;
        state.player.playing = false;
        clearInterval(playTimer);
        renderAppOnly();
        return;
      }
      const chap = book.chapters[state.player.chapterIndex];
      if (!chap) return;
      state.player.positionSec += state.player.speed;
      if (state.player.positionSec >= chap.durationSec) {
        if (state.player.chapterIndex < book.chapters.length - 1) {
          state.player.chapterIndex += 1;
          state.player.positionSec = 0;
          showToast(`Auto-advancing to ${book.chapters[state.player.chapterIndex].title}`);
        } else {
          state.player.playing = false;
          state.player.positionSec = chap.durationSec;
          clearInterval(playTimer);
          showToast(`Finished "${book.title}"`);
        }
      }
      saveState();
      renderMiniPlayer();
      const progText = document.getElementById("playerTimeLabel");
      const progBar = document.getElementById("playerSeekBar");
      if (progText && progBar) {
        progText.textContent = `${fmtTime(state.player.positionSec)} / ${fmtTime(chap.durationSec)}`;
        progBar.max = chap.durationSec;
        progBar.value = Math.floor(state.player.positionSec);
      }
    }, 1000);
  }

  // --- Modals ---
  function openGuestLimitModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3>Guest Limit Reached (6 / 6 Books)</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <p style="font-size:13px;color:var(--app-muted);margin-bottom:12px;">
        Guest sessions allow up to 6 books and expire after 30 days. Create a free account to sync your progress across devices.
      </p>
      <button class="btn-primary" style="width:100%;" onclick="window.__app.openAuthModal()">Create Free Account / Sign In</button>
    `);
  }

  function openAuthModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3>Sign In (Keychain + Age Gate)</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <p style="font-size:12px;color:var(--app-muted);margin-bottom:10px;">
        <strong>R-01b &amp; R-11 Fixes:</strong> Tokens stored in iOS Keychain (never <code>UserDefaults</code>). Role is server-verified as Listener/Creator—Admin is never user-selectable.
      </p>
      <div class="form-group">
        <label for="authName">Full Name</label>
        <input id="authName" type="text" value="Aarav Mehta" />
      </div>
      <div class="form-group">
        <label for="authEmail">Email</label>
        <input id="authEmail" type="email" value="aarav@example.com" />
      </div>
      <div class="form-group">
        <label for="authAge">Age (App Store 9+ vs Under-13 Compliance)</label>
        <input id="authAge" type="number" min="9" max="120" value="${state.user.age || 24}" oninput="window.__app.checkAgeGate(this.value)" />
      </div>
      <div id="parentGateBox" class="${(state.user.age || 24) < 13 ? "" : "hidden"}" style="background:#fef3c7;border:1px solid #fde68a;padding:9px;border-radius:8px;font-size:12px;margin-bottom:10px;">
        <label style="display:flex;gap:8px;align-items:flex-start;cursor:pointer;">
          <input id="parentConsentChk" type="checkbox" ${state.user.parentApproved ? "checked" : ""} />
          <span><strong>Ages 9–12 Parental Gate:</strong> Verified parent/guardian approves account creation &amp; privacy terms.</span>
        </label>
      </div>
      <button class="btn-primary" style="width:100%;" onclick="window.__app.completeSignIn()">Sign In &amp; Migrate Guest Progress</button>
    `);
  }

  function openDeleteAccountModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3 style="color:var(--danger);">In-App Account Deletion</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Cancel</button>
      </div>
      <p style="font-size:12.5px;color:var(--app-muted);margin-bottom:12px;">
        <strong>R-11 Fix (App Store Guideline 5.1.1(v)):</strong> Users can permanently delete their account, Keychain tokens, listening history, and voice samples directly in-app without emailing support.
      </p>
      <button class="btn-danger" style="width:100%;" onclick="window.__app.confirmDeleteAccount()">Permanently Delete My Account &amp; Data</button>
    `);
  }

  function openBookModal(bookId) {
    const book = getBook(bookId);
    if (!book) return;
    const isDl = state.downloads.includes(bookId);
    const ratingPill = book.ratingCount > 0
      ? `<span class="badge badge-rating">★ ${book.rating.toFixed(1)} (${book.ratingCount})</span>`
      : `<span class="badge badge-new">New · Unrated</span>`;

    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
        <span class="badge badge-draft">${book.genre}</span>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <div style="display:flex;gap:14px;margin-bottom:14px;">
        <div class="thumb-sm" style="width:84px;height:112px;background:${book.gradient};font-size:11px;">
          <span>${book.title}</span>
        </div>
        <div style="flex:1;">
          <h2 style="font-family:var(--font-serif);font-size:19px;margin-bottom:4px;">${book.title}</h2>
          <p style="font-size:13px;color:#0b7a40;font-weight:700;margin-bottom:6px;">By ${book.author}</p>
          <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:8px;">
            ${ratingPill}
            <span class="muted-sub">• ${fmtDur(book.durationSec)}</span>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-primary" onclick="window.__app.startAndOpenPlayer('${book.id}', 0)">▶ Play</button>
            <button class="btn-secondary" onclick="window.__app.toggleDownload('${book.id}')">
              ${isDl ? "✓ Downloaded" : "↓ Download"}
            </button>
          </div>
        </div>
      </div>
      <p style="font-size:13px;color:var(--app-muted);margin-bottom:14px;">${book.description}</p>
      <h4 style="font-size:13px;margin-bottom:8px;">Chapters (${book.chapters.length})</h4>
      <div class="list-stack">
        ${book.chapters.map((c, idx) => `
          <div class="search-row" style="padding:8px 10px;" onclick="window.__app.startAndOpenPlayer('${book.id}', ${idx})">
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:700;">${c.title}</div>
              <div class="muted-sub">${fmtDur(c.durationSec)}</div>
            </div>
            <span style="color:#0b7a40;font-weight:800;">▶</span>
          </div>
        `).join("")}
      </div>
    `);
  }

  function openPlayerModal() {
    const book = getBook(state.player.bookId);
    if (!book) return;
    const chap = book.chapters[state.player.chapterIndex] || book.chapters[0];
    openModal(`
      <div id="playerModalBody">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <span class="badge badge-new">${state.downloads.includes(book.id) ? "Offline Ready" : "Streaming"}</span>
          <button class="btn-ghost" onclick="window.__app.closeModal()">Minimize</button>
        </div>
        <div class="cover-art" style="width:146px;margin:0 auto 14px;background:${book.gradient};">
          <span class="cover-title">${book.title}</span>
          <span class="cover-author">${book.author}</span>
        </div>
        <h3 style="text-align:center;font-family:var(--font-serif);font-size:18px;">${book.title}</h3>
        <p style="text-align:center;font-size:12.5px;color:#0b7a40;font-weight:700;margin-bottom:12px;">${chap.title}</p>
        <input id="playerSeekBar" type="range" min="0" max="${chap.durationSec}" value="${Math.floor(state.player.positionSec)}"
          aria-label="Audio playback progress"
          style="width:100%;accent-color:var(--navy);"
          oninput="window.__app.seekPlayer(this.value)" />
        <div id="playerTimeLabel" style="text-align:right;font-size:11.5px;color:var(--app-muted);margin-bottom:12px;">
          ${fmtTime(state.player.positionSec)} / ${fmtTime(chap.durationSec)}
        </div>
        <div style="display:flex;justify-content:center;align-items:center;gap:14px;margin-bottom:14px;">
          <button class="btn-secondary" aria-label="Rewind 15 seconds" onclick="window.__app.skipPlayer(-15)">↺ 15s</button>
          <button class="play-circle" style="width:52px;height:52px;font-size:18px;" aria-label="${state.player.playing ? "Pause" : "Play"}" onclick="window.__app.togglePlayPause()">
            ${state.player.playing ? "❚❚" : "▶"}
          </button>
          <button class="btn-secondary" aria-label="Forward 15 seconds" onclick="window.__app.skipPlayer(15)">15s ↻</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
          <div style="display:flex;gap:6px;">
            ${[0.5, 1.0, 1.5, 2.0].map((sp) => `
              <button class="chip ${state.player.speed === sp ? "active" : ""}" onclick="window.__app.setSpeed(${sp})">${sp}x</button>
            `).join("")}
          </div>
          <button class="btn-secondary" onclick="window.__app.addBookmark()">+ Bookmark</button>
        </div>
      </div>
    `);
  }

  function openCreateBookModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3>Create New Audiobook</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <div class="form-group">
        <label for="newBookTitle">Book Title</label>
        <input id="newBookTitle" type="text" placeholder="e.g., Echoes of Dawn" />
      </div>
      <div class="form-group">
        <label for="newBookGenre">Genre</label>
        <select id="newBookGenre">
          <option>Fiction</option>
          <option>Romance</option>
          <option>Fantasy</option>
          <option>Self-Help</option>
          <option>Non-Fiction</option>
        </select>
      </div>
      <div class="form-group">
        <label for="newBookOutline">Story Script / Outline</label>
        <textarea id="newBookOutline" rows="3" placeholder="Enter your chapter text or outline..."></textarea>
      </div>
      <div style="display:flex;gap:8px;">
        <button class="btn-secondary" style="flex:1;" onclick="window.__app.saveNewBook('draft')">Save Draft</button>
        <button class="btn-primary" style="flex:1;" onclick="window.__app.saveNewBook('processing')">Generate AI Audio</button>
      </div>
    `);
  }

  function openVerifyModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3>Creator Verification</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <p style="font-size:12.5px;color:var(--app-muted);margin-bottom:10px;">
        On-device Apple Vision face matching + encrypted Supabase Storage document check.
      </p>
      <div class="form-group">
        <label>Government ID Type</label>
        <select id="verifyDocType">
          <option>Passport</option>
          <option>Driver's License</option>
          <option>National ID Card</option>
        </select>
      </div>
      <button class="btn-primary" style="width:100%;" onclick="window.__app.completeVerification()">Submit &amp; Verify (Simulated)</button>
    `);
  }

  // --- Landing Page Hydration ---
  function renderLandingSections() {
    const heroStrip = document.getElementById("heroBookStrip");
    if (heroStrip) {
      heroStrip.innerHTML = state.books.slice(0, 3).map((b) => `
        <div class="hero-mini-book" onclick="window.__app.playFromLanding('${b.id}')">
          <div class="cover-art" style="background:${b.gradient};margin-bottom:6px;">
            <span class="cover-title">${b.title}</span>
            <span class="cover-author">${b.author}</span>
          </div>
          <div style="font-size:11.5px;font-weight:700;color:var(--navy);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${b.title}</div>
          <div class="caption-meta" style="font-size:11px;">${fmtDur(b.durationSec)} · ${b.ratingCount > 0 ? `★ ${b.rating}` : "New"}</div>
        </div>
      `).join("");
    }

    const topicEl = document.getElementById("landingTopicChips");
    const gridEl = document.getElementById("landingBookGrid");
    if (topicEl && gridEl) {
      const topics = ["All", "Romance", "Fiction", "Fantasy", "Self-Help", "Non-Fiction"];
      topicEl.innerHTML = topics.map((t) => `
        <button class="topic-chip ${state.landingGenre === t ? "active" : ""}" type="button"
          onclick="window.__app.setLandingGenre('${t}')">${t}</button>
      `).join("");

      const visible = state.books.filter((b) => state.landingGenre === "All" || b.genre === state.landingGenre);
      gridEl.innerHTML = visible.map((b) => `
        <article class="landing-book-tile" onclick="window.__app.playFromLanding('${b.id}')">
          <div class="cover-art" style="background:${b.gradient};">
            <span class="cover-title">${b.title}</span>
            <span class="cover-author">${b.author}</span>
          </div>
          <div style="font-size:15px;font-weight:700;color:var(--navy);">${b.title}</div>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="badge ${b.ratingCount > 0 ? "badge-rating" : "badge-new"}">
              ${b.ratingCount > 0 ? `★ ${b.rating.toFixed(1)}` : "New"}
            </span>
            <span class="caption-meta">${b.genre} · ${fmtDur(b.durationSec)}</span>
          </div>
        </article>
      `).join("");
    }
  }

  // --- App Screens ---
  function renderLockScreenBar() {
    const bar = document.getElementById("lockScreenBar");
    if (!state.player.bookId) {
      bar.classList.add("hidden");
      return;
    }
    const book = getBook(state.player.bookId);
    if (!book) {
      bar.classList.add("hidden");
      return;
    }
    bar.classList.remove("hidden");
    bar.innerHTML = `
      <span>🔒 Lock Screen: ${book.title} (${state.player.playing ? "Playing" : "Paused"})</span>
      <button type="button" onclick="window.__app.simAirPodsDisconnect()">AirPods Off</button>
    `;
  }

  function renderBanner() {
    const el = document.getElementById("sessionBanner");
    if (state.offlineMode) {
      el.className = "session-banner warn";
      el.innerHTML = `<span>Offline Mode · ${state.downloads.length} downloaded book(s)</span>
        <button type="button" onclick="window.__app.toggleOffline()">Go Online</button>`;
      return;
    }
    if (state.role === "listener" && state.user.isGuest) {
      el.className = "session-banner";
      el.innerHTML = `<span>Guest Mode: ${state.user.guestBooksPlayed.length}/6 books · 30d local</span>
        <button type="button" onclick="window.__app.openAuthModal()">Sign In</button>`;
    } else if (state.role === "admin") {
      el.className = "session-banner warn";
      el.innerHTML = `<span>Admin Queue (Server RLS Enforced)</span>
        <button type="button" onclick="window.__app.switchRole('creator')">Creator View</button>`;
    } else {
      el.className = "session-banner";
      el.innerHTML = `<span>${state.user.name} · Keychain Auth</span>
        <button type="button" onclick="window.__app.openAuthModal()">Account</button>`;
    }
  }

  function renderListenerHome() {
    const trending = state.books.filter((b) => b.section === "trending");
    const popular = state.books.filter((b) => b.section === "popular");
    const renderCards = (items) => items.map((b) => `
      <article class="book-card" onclick="window.__app.openBookModal('${b.id}')">
        <div class="cover-art" style="background:${b.gradient};">
          <span class="cover-title">${b.title}</span>
          <span class="cover-author">${b.author}</span>
        </div>
        <div class="book-title-clamp">${b.title}</div>
        <div class="book-meta-row">
          ${b.ratingCount > 0 ? `<span class="badge badge-rating">★ ${b.rating.toFixed(1)}</span>` : `<span class="badge badge-new">New</span>`}
          <span class="muted-sub">${fmtDur(b.durationSec)}</span>
        </div>
        <div class="muted-sub">${b.author} · ${b.genre}</div>
      </article>
    `).join("");

    return `
      <div class="section-head">
        <div class="section-title"><span>📈</span><span>Trending</span></div>
        <button class="link-btn" type="button" onclick="window.__app.goTab('search')">See All</button>
      </div>
      <div class="carousel">${renderCards(trending)}</div>

      <div class="section-head">
        <div class="section-title"><span>🔥</span><span>Popular This Week</span></div>
        <button class="link-btn" type="button" onclick="window.__app.goTab('search')">See All</button>
      </div>
      <div class="carousel">${renderCards(popular)}</div>
    `;
  }

  function renderListenerSearch() {
    const q = state.searchQuery.trim().toLowerCase();
    const genres = ["All", "Romance", "Fiction", "Fantasy", "Self-Help", "Non-Fiction"];
    const filtered = state.books.filter((b) => {
      const gOk = state.searchGenre === "All" || b.genre === state.searchGenre;
      if (!gOk) return false;
      if (!q) return true;
      return b.title.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.genre.toLowerCase().includes(q);
    });

    return `
      <h1 class="page-heading">Search</h1>
      <p class="page-sub">Published catalog only (Pending/Draft works isolated)</p>
      <div class="search-box">
        <span aria-hidden="true">🔍</span>
        <input id="searchInput" type="search" aria-label="Search books or authors" placeholder="Search books, authors, or genres..."
          value="${state.searchQuery.replace(/"/g, "&quot;")}"
          oninput="window.__app.onSearchInput(this.value)" />
        ${state.searchQuery ? `<button class="link-btn" type="button" onclick="window.__app.clearSearch()">Clear</button>` : ""}
      </div>
      <div class="chip-row">
        ${genres.map((g) => `
          <button class="chip ${state.searchGenre === g ? "active" : ""}" type="button"
            onclick="window.__app.setSearchGenre('${g}')">${g}</button>
        `).join("")}
      </div>
      ${filtered.length === 0 ? `
        <div class="empty-box">
          <p style="margin-bottom:10px;">No audiobooks matched "<strong>${state.searchQuery.trim()}</strong>".</p>
          <button class="btn-secondary" type="button" onclick="window.__app.clearSearch()">Reset Filters</button>
        </div>
      ` : `
        <div class="list-stack">
          ${filtered.map((b) => `
            <div class="search-row" onclick="window.__app.openBookModal('${b.id}')">
              <div class="thumb-sm" style="background:${b.gradient};">${b.title}</div>
              <div class="search-row-info">
                <div class="search-row-title">${b.title}</div>
                <div class="search-row-author">${b.author}</div>
                <div class="muted-sub">${b.genre} · ${fmtDur(b.durationSec)} · ${b.ratingCount > 0 ? `★ ${b.rating.toFixed(1)}` : "New"}</div>
              </div>
              <button class="play-circle" type="button" aria-label="Play ${b.title}"
                onclick="event.stopPropagation();window.__app.startPlayback('${b.id}', 0)">▶</button>
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  function renderListenerLibrary() {
    const dlBooks = state.books.filter((b) => state.downloads.includes(b.id));
    return `
      <h1 class="page-heading">Library</h1>
      <p class="page-sub">Offline downloads &amp; chapter bookmarks</p>
      <div class="section-head">
        <div class="section-title" style="font-size:15px;">Offline Downloads (${dlBooks.length})</div>
      </div>
      ${dlBooks.length === 0 ? `<div class="empty-box" style="margin-bottom:14px;">No offline downloads yet.</div>` : `
        <div class="list-stack" style="margin-bottom:16px;">
          ${dlBooks.map((b) => `
            <div class="search-row" onclick="window.__app.startAndOpenPlayer('${b.id}', 0)">
              <div class="thumb-sm" style="background:${b.gradient};">${b.title}</div>
              <div class="search-row-info">
                <div class="search-row-title">${b.title}</div>
                <div class="muted-sub">${b.author} · ${fmtDur(b.durationSec)} · Offline ready</div>
              </div>
              <button class="btn-ghost" type="button" onclick="event.stopPropagation();window.__app.toggleDownload('${b.id}')">Remove</button>
            </div>
          `).join("")}
        </div>
      `}
      <div class="section-head">
        <div class="section-title" style="font-size:15px;">Saved Bookmarks (${state.bookmarks.length})</div>
      </div>
      <div class="list-stack">
        ${state.bookmarks.map((bm) => {
          const bk = getBook(bm.bookId);
          if (!bk) return "";
          return `
            <div class="draft-card" onclick="window.__app.startAndOpenPlayer('${bk.id}', ${bm.chapterIndex}, ${bm.timeSec})" style="cursor:pointer;">
              <div style="display:flex;justify-content:space-between;">
                <strong style="font-size:13px;">${bk.title}</strong>
                <span class="badge badge-new">${fmtTime(bm.timeSec)}</span>
              </div>
              <div class="muted-sub">${bk.chapters[bm.chapterIndex]?.title || "Chapter 1"} — "${bm.note}"</div>
            </div>
          `;
        }).join("")}
      </div>
    `;
  }

  function renderProfileScreen() {
    return `
      <h1 class="page-heading">Profile, Privacy &amp; A11y</h1>
      <p class="page-sub">Addresses R-01, R-08 (Accessibility) &amp; R-11 (Deletion/Age)</p>

      <div class="checklist-card">
        <div class="checklist-item">
          <span>Account Mode</span>
          <strong>${state.user.isGuest ? "Guest (30d / 6-book cap)" : `Verified (${state.user.age}y)`}</strong>
        </div>
        <div class="checklist-item">
          <span>Credential Storage</span>
          <strong style="color:#0b7a40;">iOS Keychain (Simulated)</strong>
        </div>
        <div class="checklist-item">
          <span>Dynamic Type (Large Text)</span>
          <button class="btn-ghost" type="button" onclick="window.__app.toggleA11yLarge()">
            ${state.a11yLarge ? "✓ Large ON" : "Standard"}
          </button>
        </div>
        <div class="checklist-item">
          <span>High-Contrast Mode</span>
          <button class="btn-ghost" type="button" onclick="window.__app.toggleA11yContrast()">
            ${state.a11yContrast ? "✓ High Contrast" : "Standard"}
          </button>
        </div>
        <div class="checklist-item">
          <span>Offline Mode</span>
          <button class="btn-ghost" type="button" onclick="window.__app.toggleOffline()">
            ${state.offlineMode ? "✓ Offline ON" : "Online"}
          </button>
        </div>
      </div>

      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="btn-primary" type="button" onclick="window.__app.openAuthModal()">
          ${state.user.isGuest ? "Sign In / Create Account (w/ Age Gate)" : "Update Account & Age"}
        </button>
        <button class="btn-secondary" type="button" onclick="window.__app.deleteVoiceSample()">
          Delete Voice Sample &amp; Revoke Consent
        </button>
        <button class="btn-danger" type="button" onclick="window.__app.openDeleteAccountModal()">
          Delete Account In-App (Guideline 5.1.1(v))
        </button>
      </div>
    `;
  }

  function renderCreatorHome() {
    const editableWorks = state.works.filter((w) => w.status === "draft" || w.status === "rejected" || w.status === "processing");
    const pendingWorks = state.works.filter((w) => w.status === "pending_approval");
    return `
      <div class="section-head">
        <h1 class="page-heading" style="font-size:22px;margin:0;">Creator Studio</h1>
        <button class="btn-ghost" type="button" aria-label="Notifications" onclick="window.__app.showNotifications()">
          🔔 ${state.notifications.filter((n) => n.unread).length}
        </button>
      </div>
      <p class="page-sub">Complete prerequisites before publishing</p>

      <div class="checklist-card">
        <div class="checklist-item">
          <span>1. Identity Verification</span>
          ${state.user.verifiedCreator
            ? `<span class="badge badge-ready">✓ Verified</span>`
            : `<button class="link-btn" type="button" onclick="window.__app.openVerifyModal()">Verify ID</button>`}
        </div>
        <div class="checklist-item">
          <span>2. Voice Sample (10–15s WAV)</span>
          ${state.user.voiceSampleReady
            ? `<span class="badge badge-ready">✓ ${state.user.voiceDurationSec}s Ready</span>`
            : `<button class="link-btn" type="button" onclick="window.__app.openVoiceScreen()">Record</button>`}
        </div>
      </div>

      <button class="hero-cta primary" type="button" onclick="window.__app.openCreateBookModal()">
        <div class="hero-icon">＋</div>
        <div>
          <div style="font-size:15px;font-weight:800;">Create New Book</div>
          <div style="font-size:12px;">Start with title, genre, and script outline.</div>
        </div>
      </button>

      <button class="hero-cta secondary" type="button" onclick="window.__app.openVoiceScreen()">
        <div class="hero-icon">🎙️</div>
        <div>
          <div style="font-size:14.5px;font-weight:700;">Record Voice Sample</div>
          <div style="font-size:12px;color:var(--app-muted);">10–15s audio + passphrase anti-impersonation check.</div>
        </div>
      </button>

      <div class="section-head" style="margin-top:8px;">
        <div class="section-title" style="font-size:15px;">Continue Editing (${editableWorks.length})</div>
        <button class="link-btn" type="button" onclick="window.__app.goTab('draft')">View Drafts &gt;</button>
      </div>
      <div class="list-stack" style="margin-bottom:14px;">
        ${editableWorks.length === 0 ? `<div class="muted-sub">No editable drafts right now.</div>` : editableWorks.map((w) => `
          <div class="search-row" onclick="window.__app.goTab('draft')">
            <div class="thumb-sm" style="background:${w.gradient};">${w.title}</div>
            <div class="search-row-info">
              <div class="search-row-title">${w.title}</div>
              <div class="muted-sub">${w.genre} · ${statusLabel(w.status)}</div>
            </div>
            <span style="color:#0b7a40;font-weight:800;">&gt;</span>
          </div>
        `).join("")}
      </div>

      <div class="section-head">
        <div class="section-title" style="font-size:15px;">Submitted for Review (${pendingWorks.length})</div>
      </div>
      <div class="list-stack">
        ${pendingWorks.map((w) => `
          <div class="search-row" onclick="window.__app.goTab('draft', 'pending_approval')">
            <div class="thumb-sm" style="background:${w.gradient};">${w.title}</div>
            <div class="search-row-info">
              <div class="search-row-title">${w.title}</div>
              <div class="muted-sub">Locked · Awaiting admin approval</div>
            </div>
            <span class="badge badge-pending">PENDING</span>
          </div>
        `).join("")}
      </div>
    `;
  }

  function statusLabel(status) {
    const map = {
      draft: "Draft",
      processing: "AI Generating",
      pending_approval: "Pending Admin Approval",
      ready: "Approved · Ready",
      published: "Published",
      rejected: "Rejected · Needs Fix"
    };
    return map[status] || status;
  }

  function statusBadgeClass(status) {
    const map = {
      draft: "badge-draft",
      processing: "badge-processing",
      pending_approval: "badge-pending",
      ready: "badge-ready",
      published: "badge-new",
      rejected: "badge-rejected"
    };
    return map[status] || "badge-draft";
  }

  function renderCreatorDrafts() {
    const counts = {
      all: state.works.length,
      draft: state.works.filter((w) => w.status === "draft").length,
      processing: state.works.filter((w) => w.status === "processing").length,
      pending_approval: state.works.filter((w) => w.status === "pending_approval").length,
      ready: state.works.filter((w) => w.status === "ready" || w.status === "published").length,
      rejected: state.works.filter((w) => w.status === "rejected").length
    };
    const tabs = [
      ["all", `All (${counts.all})`],
      ["draft", `Draft (${counts.draft})`],
      ["processing", `Working (${counts.processing})`],
      ["pending_approval", `Pending (${counts.pending_approval})`],
      ["ready", `Ready (${counts.ready})`],
      ["rejected", `Rejected (${counts.rejected})`]
    ];
    const filtered = state.works.filter((w) => {
      if (state.draftFilter === "all") return true;
      if (state.draftFilter === "ready") return w.status === "ready" || w.status === "published";
      return w.status === state.draftFilter;
    });

    return `
      <h1 class="page-heading">Your Works</h1>
      <p class="page-sub">Clean status separation (R-02 &amp; R-12 Unpublish Safe)</p>
      <div class="segmented-scroll">
        ${tabs.map(([k, label]) => `
          <button class="seg-btn ${state.draftFilter === k ? "active" : ""}" type="button"
            onclick="window.__app.setDraftFilter('${k}')">${label}</button>
        `).join("")}
      </div>
      ${filtered.length === 0 ? `<div class="empty-box">No audiobooks in this state.</div>` : `
        <div class="list-stack">
          ${filtered.map((w) => `
            <article class="draft-card">
              <div class="draft-top">
                <div style="flex:1;min-width:0;">
                  <div style="font-size:15px;font-weight:700;margin-bottom:4px;">${w.title}</div>
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:4px;">
                    <span class="badge ${statusBadgeClass(w.status)}">${statusLabel(w.status)}</span>
                    <span class="muted-sub">${w.genre}</span>
                  </div>
                  <div class="muted-sub">Last modified ${w.modifiedAt}</div>
                </div>
                <div class="thumb-sm" style="background:${w.gradient};">${w.title}</div>
              </div>
              ${w.feedback ? `<div style="font-size:12px;color:#92400e;background:#fef3c7;padding:8px;border-radius:8px;">Reviewer: ${w.feedback}</div>` : ""}
              <div class="draft-actions">
                ${w.status === "draft" ? `<button class="btn-primary" type="button" onclick="window.__app.generateAI('${w.id}')">Generate AI Audio</button>` : ""}
                ${w.status === "processing" ? `<button class="btn-secondary" type="button" onclick="window.__app.finishAI('${w.id}')">Complete Generation (Sim)</button>` : ""}
                ${w.status === "pending_approval" ? `<button class="btn-secondary" type="button" onclick="window.__app.switchRole('admin')">Review in Admin Queue</button>` : ""}
                ${w.status === "ready" ? `<button class="btn-primary" type="button" onclick="window.__app.publishWork('${w.id}')">Publish to Listeners</button>` : ""}
                ${w.status === "published" ? `<button class="btn-danger" type="button" onclick="window.__app.unpublishWork('${w.id}')">Unpublish (Test R-12 Race)</button>` : ""}
                ${w.status === "rejected" ? `<button class="btn-primary" type="button" onclick="window.__app.resubmitWork('${w.id}')">Fix &amp; Resubmit</button>` : ""}
              </div>
            </article>
          `).join("")}
        </div>
      `}
    `;
  }

  function renderVoiceScreen() {
    const rec = state.recording;
    const bars = Array.from({ length: 18 }, (_, i) => {
      const h = rec.active ? 8 + ((i * 13 + rec.seconds * 7) % 22) : 5;
      return `<div class="wave-bar" style="height:${h}px;"></div>`;
    }).join("");

    return `
      <div class="section-head">
        <button class="btn-ghost" type="button" onclick="window.__app.closeVoiceScreen()">← Back</button>
        <span class="badge badge-new">10–15s WAV / M4A</span>
      </div>
      <h1 class="page-heading" style="font-size:21px;text-align:center;">Record Your Voice</h1>
      <p class="page-sub" style="text-align:center;">Create a 10–15 second sample to clone your voice</p>

      ${state.micDeniedSim ? `
        <div style="background:#fee2e2;border:1px solid #fecaca;color:#991b1b;border-radius:10px;padding:10px;font-size:12px;margin-bottom:10px;">
          <strong>Microphone Access Denied</strong> — Enable Microphone in iOS Settings &gt; Resonance, or upload a WAV/M4A file below.
        </div>
      ` : ""}

      ${rec.interrupted ? `
        <div style="background:#fef3c7;border:1px solid #fde68a;color:#92400e;border-radius:10px;padding:10px;font-size:12px;margin-bottom:10px;">
          <strong>Recording Paused (Interruption Recovered)</strong> — ${rec.seconds}s preserved safely. Resume or save when ready.
        </div>
      ` : ""}

      <div class="mic-orb ${rec.active ? "recording" : ""}">🎙️</div>
      <div class="waveform">${bars}</div>
      <div style="text-align:center;font-size:13px;font-weight:700;margin-bottom:8px;">
        ${rec.seconds}s / 15s ${rec.active ? "· Recording..." : rec.seconds >= 10 ? "· Valid length ✓" : "· Minimum 10s required"}
      </div>

      <div class="passphrase-box">
        <strong>R-10 Anti-Impersonation Passphrase:</strong> Read aloud: <em>"I am ${state.user.name}, recording my own voice for Resonance on December 9."</em>
        <label style="display:flex;gap:7px;margin-top:6px;cursor:pointer;">
          <input type="checkbox" ${state.user.passphraseRead ? "checked" : ""} onchange="window.__app.togglePassphrase(this.checked)" />
          <span>Passphrase verified in recording</span>
        </label>
      </div>

      <div class="tips-card">
        <strong style="font-size:12.5px;">Recording Tips (Unclipped &amp; Readable)</strong>
        <ul class="tips-list">
          <li><span class="tip-check">✓</span><span>Find a quiet environment with minimal background noise.</span></li>
          <li><span class="tip-check">✓</span><span>Speak clearly and at a natural, steady pace.</span></li>
          <li><span class="tip-check">✓</span><span>Use your normal speaking voice, not a whisper or theatrical shout.</span></li>
          <li><span class="tip-check">✓</span><span>Hold your device 6–8 inches from your mouth to avoid clipping.</span></li>
        </ul>
      </div>

      <label class="consent-box">
        <input type="checkbox" ${state.user.voiceConsentGiven ? "checked" : ""}
          onchange="window.__app.toggleVoiceConsent(this.checked)" />
        <span>I grant explicit, revocable consent for AI narration using my voice sample (deletable anytime).</span>
      </label>

      <div style="display:flex;flex-direction:column;gap:8px;">
        ${rec.active ? `
          <button class="btn-danger" style="width:100%;padding:12px;" type="button" onclick="window.__app.stopRecording()">■ Stop Recording (${rec.seconds}s)</button>
        ` : `
          <button class="btn-primary" style="width:100%;padding:12px;" type="button" onclick="window.__app.startRecording()">● Start Recording</button>
        `}
        ${rec.seconds >= 10 && !rec.active ? `
          <button class="btn-secondary" style="width:100%;" type="button" onclick="window.__app.saveVoiceSample()">Save ${rec.seconds}s Voice Sample</button>
        ` : ""}
        <div style="text-align:center;font-size:11px;color:var(--app-muted);">OR</div>
        <label class="btn-secondary" style="text-align:center;cursor:pointer;display:block;">
          Upload WAV / M4A File (10–15s, max 15 MB)
          <input type="file" accept=".wav,.m4a,.mp3,.txt" style="display:none;" onchange="window.__app.handleFileUpload(this)" />
        </label>
      </div>
    `;
  }

  function renderCreatorAnalytics() {
    return `
      <h1 class="page-heading">Analytics</h1>
      <p class="page-sub">Deduplicated unique listeners &amp; completion metrics</p>
      <div class="checklist-card">
        <div class="checklist-item"><span>Unique Listeners (30d)</span><strong>1,284</strong></div>
        <div class="checklist-item"><span>Total Validated Plays</span><strong>3,910</strong></div>
        <div class="checklist-item"><span>Avg Completion Rate</span><strong style="color:#0b7a40;">78%</strong></div>
        <div class="checklist-item"><span>Top Region</span><strong>India · United States</strong></div>
      </div>
      <div class="empty-box">Plays require &ge;30s continuous listening to prevent inflated repeat counts.</div>
    `;
  }

  function renderAdminQueue() {
    const queue = state.works.filter((w) => w.status === "pending_approval");
    return `
      <h1 class="page-heading">Admin Review</h1>
      <p class="page-sub">Server-RLS verified review queue</p>
      ${queue.length === 0 ? `<div class="empty-box">No items awaiting approval right now.</div>` : `
        <div class="list-stack">
          ${queue.map((w) => `
            <div class="draft-card">
              <div style="display:flex;justify-content:space-between;">
                <strong>${w.title}</strong>
                <span class="badge badge-pending">PENDING</span>
              </div>
              <div class="muted-sub">${w.genre} · Modified ${w.modifiedAt}</div>
              <p style="font-size:12px;color:var(--app-muted);">${w.outline}</p>
              <div class="draft-actions">
                <button class="btn-primary" type="button" onclick="window.__app.adminDecision('${w.id}', true)">Approve</button>
                <button class="btn-danger" type="button" onclick="window.__app.adminDecision('${w.id}', false)">Reject w/ Reason</button>
              </div>
            </div>
          `).join("")}
        </div>
      `}
    `;
  }

  function renderMiniPlayer() {
    const mini = document.getElementById("miniPlayer");
    const content = document.getElementById("screenContent");
    if (!state.player.bookId || state.subscreen === "voice") {
      mini.classList.add("hidden");
      content.classList.remove("with-mini");
      return;
    }
    const book = getBook(state.player.bookId);
    if (!book) {
      mini.classList.add("hidden");
      content.classList.remove("with-mini");
      return;
    }
    const chap = book.chapters[state.player.chapterIndex] || book.chapters[0];
    mini.classList.remove("hidden");
    content.classList.add("with-mini");
    mini.innerHTML = `
      <div class="thumb-sm" style="width:36px;height:36px;background:${book.gradient};border-radius:6px;"></div>
      <div style="flex:1;min-width:0;" onclick="window.__app.openPlayerModal()">
        <div style="font-size:12.5px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${book.title}</div>
        <div class="muted-sub">${chap.title} · ${fmtTime(state.player.positionSec)}</div>
      </div>
      <button class="play-circle" style="width:32px;height:32px;font-size:12px;" type="button"
        aria-label="${state.player.playing ? "Pause" : "Play"}"
        onclick="event.stopPropagation();window.__app.togglePlayPause()">${state.player.playing ? "❚❚" : "▶"}</button>
    `;
  }

  function renderBottomNav() {
    const nav = document.getElementById("bottomNav");
    const items = state.role === "listener"
      ? [
          ["home", "🏠", "Home"],
          ["search", "🔍", "Search"],
          ["library", "📚", "Library"],
          ["profile", "👤", "Profile"]
        ]
      : state.role === "creator"
        ? [
            ["home", "🏠", "Home"],
            ["draft", "📄", "Draft"],
            ["analytics", "📊", "Analytics"],
            ["profile", "👤", "Profile"]
          ]
        : [
            ["home", "🛡️", "Queue"],
            ["draft", "📄", "All Works"],
            ["analytics", "📊", "Metrics"],
            ["profile", "👤", "Profile"]
          ];

    nav.innerHTML = items.map(([id, icon, label]) => `
      <button class="nav-item ${state.tab === id && !state.subscreen ? "active" : ""}" type="button"
        onclick="window.__app.goTab('${id}')">
        <span style="font-size:15px;" aria-hidden="true">${icon}</span>
        <span>${label}</span>
      </button>
    `).join("");
  }

  function renderAuditPanel() {
    const body = document.getElementById("auditBody");
    document.querySelectorAll(".audit-tab").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.auditTab === state.auditTab);
    });

    if (state.auditTab === "flags") {
      body.innerHTML = window.RESONANCE_SEED.auditFlags.map((f) => `
        <div class="flag-card">
          <div class="flag-head">
            <span class="flag-id">${f.id} — ${f.title}</span>
            <div style="display:flex;gap:6px;">
              <span class="sev-pill ${f.sevClass}">${f.severity}</span>
              <span class="status-pill">${f.status}</span>
            </div>
          </div>
          <div class="flag-meta"><strong>Evidence:</strong> ${f.evidence}</div>
          <div class="flag-meta">${f.finding}</div>
          <div class="flag-fix">
            <strong>Implemented Fix:</strong> ${f.prototypeFix}
            <div style="margin-top:6px;">
              <button class="btn-outline-sm" type="button" onclick="window.__app.jumpToFlag('${f.id}')">Test in Prototype →</button>
            </div>
          </div>
        </div>
      `).join("");
    } else if (state.auditTab === "sim") {
      body.innerHTML = `
        <p class="flag-meta">Run Simulation C stress &amp; newly surfaced edge cases directly inside the live frame:</p>
        <div class="sim-grid">
          <button class="sim-btn" type="button" onclick="window.__app.simAirPodsDisconnect()">
            <strong>1. AirPods Disconnect (R-09)</strong>
            <span>Starts playback if idle, then simulates Bluetooth drop &amp; auto-pause.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simUnpublishRace()">
            <strong>2. Unpublish Race (R-12)</strong>
            <span>Starts playing a book, then unpublishes it to verify graceful teardown.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simMicDenied()">
            <strong>3. Mic Permission Denied (R-04)</strong>
            <span>Opens Voice screen with iOS Settings recovery &amp; WAV upload fallback.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simCallInterrupt()">
            <strong>4. Call Interruption (R-04)</strong>
            <span>Pauses voice capture safely while preserving 11s audio buffer.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.toggleA11yLarge()">
            <strong>5. Dynamic Type Large (R-08)</strong>
            <span>Toggles 118% accessibility text scaling across all screens.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simGuestCap()">
            <strong>6. Guest 6-Book Limit (R-01)</strong>
            <span>Triggers Privacy Policy §2 guest cap &amp; migration prompt.</span>
          </button>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="flag-card">
          <div class="flag-head"><span class="flag-id">Verified Public Stack &amp; Compliance Matrix</span></div>
          <div class="flag-meta">• <strong>Client:</strong> iOS 17+ (20.3 MB) + macOS/visionOS adaptive layout</div>
          <div class="flag-meta">• <strong>Backend:</strong> Supabase Auth, PostgreSQL + RLS, Supabase Storage (EU), Apple Vision</div>
          <div class="flag-meta">• <strong>Fixed in Prototype:</strong> Keychain session model, In-App Account Deletion (Guideline 5.1.1(v)), Age 9–12 Parental Gate, Server-only Admin RLS, Passphrase Voice Consent, Dynamic Type + High Contrast.</div>
        </div>
      `;
    }
  }

  function renderScreen() {
    const el = document.getElementById("screenContent");
    if (state.subscreen === "voice") {
      el.innerHTML = renderVoiceScreen();
      return;
    }
    if (state.role === "listener") {
      if (state.tab === "search") el.innerHTML = renderListenerSearch();
      else if (state.tab === "library") el.innerHTML = renderListenerLibrary();
      else if (state.tab === "profile") el.innerHTML = renderProfileScreen();
      else el.innerHTML = renderListenerHome();
    } else if (state.role === "creator") {
      if (state.tab === "draft") el.innerHTML = renderCreatorDrafts();
      else if (state.tab === "analytics") el.innerHTML = renderCreatorAnalytics();
      else if (state.tab === "profile") el.innerHTML = renderProfileScreen();
      else el.innerHTML = renderCreatorHome();
    } else {
      if (state.tab === "draft") el.innerHTML = renderCreatorDrafts();
      else if (state.tab === "analytics") el.innerHTML = renderCreatorAnalytics();
      else if (state.tab === "profile") el.innerHTML = renderProfileScreen();
      else el.innerHTML = renderAdminQueue();
    }
  }

  function renderAppOnly() {
    const frame = document.getElementById("deviceFrame");
    frame.classList.toggle("mac-mode", state.macMode);
    frame.classList.toggle("a11y-large", state.a11yLarge);
    frame.classList.toggle("a11y-contrast", state.a11yContrast);
    document.getElementById("deviceSizeBtn").textContent = state.macMode ? "macOS (520px)" : "iPhone (390px)";
    document.getElementById("roleSelect").value = state.role;

    renderLockScreenBar();
    renderBanner();
    renderScreen();
    renderMiniPlayer();
    renderBottomNav();
    renderAuditPanel();
  }

  function renderAll() {
    renderLandingSections();
    renderAppOnly();
  }

  window.__app = {
    closeModal,
    openAuthModal,
    openDeleteAccountModal,
    openBookModal,
    openPlayerModal,
    openCreateBookModal,
    openVerifyModal,
    startPlayback,
    togglePlayPause,
    focusApp(role) {
      state.role = role || "listener";
      state.subscreen = null;
      state.tab = "home";
      saveState();
      renderAppOnly();
    },
    playFromLanding(bookId) {
      state.role = "listener";
      state.subscreen = null;
      state.tab = "home";
      startPlayback(bookId, 0);
      openPlayerModal();
    },
    setLandingGenre(g) {
      state.landingGenre = g;
      renderLandingSections();
    },
    goTab(tab, draftFilter) {
      state.subscreen = null;
      state.tab = tab;
      if (draftFilter) state.draftFilter = draftFilter;
      saveState();
      renderAppOnly();
    },
    switchRole(role) {
      state.role = role;
      state.subscreen = null;
      state.tab = "home";
      saveState();
      renderAppOnly();
    },
    openVoiceScreen() {
      state.role = "creator";
      state.subscreen = "voice";
      saveState();
      renderAppOnly();
    },
    closeVoiceScreen() {
      state.subscreen = null;
      saveState();
      renderAppOnly();
    },
    startAndOpenPlayer(bookId, chapIdx = 0, timeSec = 0) {
      startPlayback(bookId, chapIdx, timeSec);
      openPlayerModal();
    },
    seekPlayer(val) {
      state.player.positionSec = Number(val);
      saveState();
    },
    skipPlayer(delta) {
      const book = getBook(state.player.bookId);
      if (!book) return;
      const chap = book.chapters[state.player.chapterIndex];
      state.player.positionSec = Math.max(0, Math.min(chap.durationSec, state.player.positionSec + delta));
      saveState();
      openPlayerModal();
    },
    setSpeed(sp) {
      state.player.speed = sp;
      saveState();
      openPlayerModal();
    },
    addBookmark() {
      if (!state.player.bookId) return;
      state.bookmarks.unshift({
        id: `bm-${Date.now()}`,
        bookId: state.player.bookId,
        chapterIndex: state.player.chapterIndex,
        timeSec: Math.floor(state.player.positionSec),
        note: "Saved during playback"
      });
      saveState();
      showToast("Bookmark saved to Library");
    },
    toggleDownload(bookId) {
      const idx = state.downloads.indexOf(bookId);
      if (idx >= 0) {
        state.downloads.splice(idx, 1);
        showToast("Removed offline download");
      } else {
        state.downloads.push(bookId);
        showToast("Downloaded for offline listening");
      }
      saveState();
      if (!document.getElementById("modalOverlay").classList.contains("hidden")) openBookModal(bookId);
      renderAppOnly();
    },
    toggleOffline() {
      state.offlineMode = !state.offlineMode;
      saveState();
      showToast(state.offlineMode ? "Offline Mode Enabled" : "Back Online");
      renderAppOnly();
    },
    toggleA11yLarge() {
      state.a11yLarge = !state.a11yLarge;
      saveState();
      showToast(state.a11yLarge ? "Dynamic Type: Large Text ON" : "Dynamic Type: Standard");
      renderAppOnly();
    },
    toggleA11yContrast() {
      state.a11yContrast = !state.a11yContrast;
      saveState();
      showToast(state.a11yContrast ? "High-Contrast Mode ON" : "High-Contrast Mode OFF");
      renderAppOnly();
    },
    checkAgeGate(val) {
      const box = document.getElementById("parentGateBox");
      if (box) box.classList.toggle("hidden", Number(val) >= 13);
    },
    completeSignIn() {
      const name = (document.getElementById("authName")?.value || "User").trim();
      const email = (document.getElementById("authEmail")?.value || "user@example.com").trim();
      const age = Number(document.getElementById("authAge")?.value || 24);
      const parentOk = document.getElementById("parentConsentChk")?.checked;
      if (age < 13 && !parentOk) {
        showToast("Parental approval required for ages 9–12.", true);
        return;
      }
      state.user.isGuest = false;
      state.user.name = name;
      state.user.email = email;
      state.user.age = age;
      state.user.parentApproved = age < 13 ? true : false;
      closeModal();
      saveState();
      showToast(`Signed in via Keychain. ${state.user.guestBooksPlayed.length} guest books migrated.`);
      renderAppOnly();
    },
    confirmDeleteAccount() {
      localStorage.removeItem(STORAGE_KEY);
      clearInterval(playTimer);
      clearInterval(recTimer);
      state = defaultState();
      closeModal();
      showToast("Account, Keychain tokens & voice data deleted.");
      renderAll();
    },
    onSearchInput(val) {
      state.searchQuery = val;
      clearTimeout(searchDebounce);
      searchDebounce = setTimeout(() => {
        saveState();
        renderScreen();
        const inp = document.getElementById("searchInput");
        if (inp) {
          inp.focus();
          inp.setSelectionRange(val.length, val.length);
        }
      }, 150);
    },
    setSearchGenre(g) {
      state.searchGenre = g;
      saveState();
      renderScreen();
    },
    clearSearch() {
      state.searchQuery = "";
      state.searchGenre = "All";
      saveState();
      renderScreen();
    },
    setDraftFilter(f) {
      state.draftFilter = f;
      saveState();
      renderScreen();
    },
    saveNewBook(targetStatus) {
      const title = (document.getElementById("newBookTitle")?.value || "").trim();
      const genre = document.getElementById("newBookGenre")?.value || "Fiction";
      const outline = (document.getElementById("newBookOutline")?.value || "").trim();
      if (!title || !outline) {
        showToast("Title and story outline are required.", true);
        return;
      }
      if (state.submittingIds.includes("create")) return;
      state.submittingIds.push("create");
      state.works.unshift({
        id: `work-${Date.now()}`,
        title,
        genre,
        status: targetStatus,
        modifiedAt: "Apr 15, 2026",
        outline,
        gradient: "linear-gradient(155deg, #065f46 0%, #033049 100%)",
        feedback: null
      });
      closeModal();
      state.tab = "draft";
      state.draftFilter = targetStatus;
      setTimeout(() => {
        state.submittingIds = state.submittingIds.filter((x) => x !== "create");
      }, 600);
      saveState();
      showToast(targetStatus === "processing" ? "AI narration job queued!" : "Draft saved.");
      renderAppOnly();
    },
    generateAI(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      if (!state.user.voiceSampleReady) {
        showToast("Record or upload a 10–15s voice sample first.", true);
        return;
      }
      w.status = "processing";
      w.modifiedAt = "Just now";
      saveState();
      showToast(`AI generation started for "${w.title}"`);
      renderAppOnly();
    },
    finishAI(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "pending_approval";
      w.modifiedAt = "Just now";
      saveState();
      showToast(`"${w.title}" submitted for Admin Approval`);
      renderAppOnly();
    },
    publishWork(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "published";
      if (!state.books.some((b) => b.id === `pub-${w.id}`)) {
        state.books.unshift({
          id: `pub-${w.id}`,
          title: w.title,
          author: state.user.name || "Creator",
          genre: w.genre,
          durationSec: 480,
          rating: null,
          ratingCount: 0,
          isNew: true,
          section: "trending",
          gradient: w.gradient,
          description: w.outline,
          chapters: [{ id: "c1", title: "Chapter 1", durationSec: 480 }]
        });
      }
      saveState();
      showToast(`"${w.title}" published to Listeners!`);
      renderAll();
    },
    unpublishWork(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "ready";
      const pubId = `pub-${w.id}`;
      state.books = state.books.filter((b) => b.id !== pubId);
      state.downloads = state.downloads.filter((d) => d !== pubId);
      if (state.player.bookId === pubId) {
        state.player.bookId = null;
        state.player.playing = false;
        clearInterval(playTimer);
      }
      saveState();
      showToast(`"${w.title}" unpublished — listener playback & cache cleared safely.`);
      renderAll();
    },
    resubmitWork(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "pending_approval";
      w.feedback = null;
      saveState();
      showToast("Resubmitted for admin review");
      renderAppOnly();
    },
    adminDecision(id, approved) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = approved ? "ready" : "rejected";
      w.feedback = approved
        ? "Approved! Audio quality and voice consent verified."
        : "Rejected: Chapter intro clipping detected. Re-record in quiet room.";
      state.notifications.unshift({
        id: `n-${Date.now()}`,
        text: `"${w.title}" was ${approved ? "Approved (Ready to publish)" : "Rejected — check feedback"}.`,
        unread: true
      });
      saveState();
      showToast(approved ? "Work approved" : "Work rejected with feedback");
      renderAppOnly();
    },
    showNotifications() {
      state.notifications.forEach((n) => (n.unread = false));
      saveState();
      openModal(`
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <h3>Notifications</h3>
          <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
        </div>
        <div class="list-stack">
          ${state.notifications.map((n) => `<div class="draft-card" style="font-size:12.5px;">${n.text}</div>`).join("")}
        </div>
      `);
      renderScreen();
    },
    completeVerification() {
      state.user.verifiedCreator = true;
      closeModal();
      saveState();
      showToast("Creator identity verified!");
      renderAppOnly();
    },
    toggleVoiceConsent(val) {
      state.user.voiceConsentGiven = val;
      saveState();
    },
    togglePassphrase(val) {
      state.user.passphraseRead = val;
      saveState();
    },
    startRecording() {
      if (state.micDeniedSim) {
        showToast("Microphone denied — enable in Settings or upload WAV.", true);
        return;
      }
      state.recording = { active: true, interrupted: false, seconds: 0 };
      clearInterval(recTimer);
      recTimer = setInterval(() => {
        state.recording.seconds += 1;
        if (state.recording.seconds >= 15) {
          window.__app.stopRecording();
          showToast("15s sample complete!");
        } else {
          renderScreen();
        }
      }, 1000);
      renderScreen();
    },
    stopRecording() {
      clearInterval(recTimer);
      state.recording.active = false;
      if (state.recording.seconds < 10) {
        showToast("Sample too short (min 10s).", true);
      }
      renderScreen();
    },
    saveVoiceSample() {
      if (!state.user.passphraseRead) {
        showToast("Verify the anti-impersonation passphrase first.", true);
        return;
      }
      if (!state.user.voiceConsentGiven) {
        showToast("Check the revocable Voice Cloning Consent box first.", true);
        return;
      }
      state.user.voiceSampleReady = true;
      state.user.voiceDurationSec = state.recording.seconds || 12;
      state.recording = { active: false, interrupted: false, seconds: 0 };
      state.subscreen = null;
      saveState();
      showToast("Voice sample saved securely!");
      renderAppOnly();
    },
    handleFileUpload(input) {
      const file = input.files?.[0];
      if (!file) return;
      const ext = file.name.split(".").pop().toLowerCase();
      if (!["wav", "m4a"].includes(ext)) {
        showToast(`Unsupported ".${ext}" file. Only WAV or M4A (10–15s) accepted.`, true);
        input.value = "";
        return;
      }
      if (!state.user.voiceConsentGiven || !state.user.passphraseRead) {
        showToast("Confirm passphrase & consent before uploading.", true);
        input.value = "";
        return;
      }
      state.user.voiceSampleReady = true;
      state.user.voiceDurationSec = 12;
      state.subscreen = null;
      saveState();
      showToast(`Uploaded ${file.name} (12s validated)`);
      renderAppOnly();
    },
    deleteVoiceSample() {
      state.user.voiceSampleReady = false;
      state.user.voiceConsentGiven = false;
      state.user.passphraseRead = false;
      state.user.voiceDurationSec = 0;
      saveState();
      showToast("Voice sample & cloning consent deleted.");
      renderAppOnly();
    },
    jumpToFlag(flagId) {
      if (flagId === "R-01" || flagId === "R-08" || flagId === "R-11") {
        state.role = "listener";
        state.subscreen = null;
        state.tab = "profile";
      } else if (flagId === "R-02" || flagId === "R-12") {
        state.role = "creator";
        state.subscreen = null;
        state.tab = "draft";
        state.draftFilter = flagId === "R-02" ? "pending_approval" : "ready";
      } else if (flagId === "R-03" || flagId === "R-05") {
        state.role = "listener";
        state.subscreen = null;
        state.tab = "search";
      } else if (flagId === "R-04" || flagId === "R-10") {
        state.role = "creator";
        state.subscreen = "voice";
      } else if (flagId === "R-06") {
        state.role = "listener";
        state.subscreen = null;
        state.tab = "home";
      } else if (flagId === "R-07") {
        state.role = "creator";
        state.subscreen = null;
        state.tab = "home";
      } else if (flagId === "R-09") {
        window.__app.simAirPodsDisconnect();
        return;
      }
      saveState();
      renderAppOnly();
    },
    simAirPodsDisconnect() {
      if (!state.player.bookId) startPlayback("book-1", 0);
      state.player.playing = false;
      clearInterval(playTimer);
      saveState();
      showToast("AirPods disconnected — playback auto-paused safely (AVAudioSession).");
      renderAppOnly();
    },
    simUnpublishRace() {
      const ready = state.works.find((w) => w.status === "ready") || state.works[0];
      if (!ready) return;
      ready.status = "published";
      const pubId = `pub-${ready.id}`;
      if (!state.books.some((b) => b.id === pubId)) {
        state.books.unshift({
          id: pubId,
          title: ready.title,
          author: state.user.name,
          genre: ready.genre,
          durationSec: 480,
          rating: null,
          ratingCount: 0,
          isNew: true,
          section: "trending",
          gradient: ready.gradient,
          description: ready.outline,
          chapters: [{ id: "c1", title: "Chapter 1", durationSec: 480 }]
        });
      }
      startPlayback(pubId, 0);
      setTimeout(() => {
        window.__app.unpublishWork(ready.id);
      }, 900);
    },
    simMicDenied() {
      state.micDeniedSim = !state.micDeniedSim;
      state.role = "creator";
      state.subscreen = "voice";
      saveState();
      renderAppOnly();
    },
    simCallInterrupt() {
      state.micDeniedSim = false;
      state.role = "creator";
      state.subscreen = "voice";
      clearInterval(recTimer);
      state.recording = { active: false, interrupted: true, seconds: 11 };
      renderAppOnly();
      showToast("Incoming call interruption — 11s audio preserved!");
    },
    simGuestCap() {
      state.role = "listener";
      state.subscreen = null;
      state.user.isGuest = true;
      state.user.guestBooksPlayed = ["book-1", "book-2", "book-3", "book-4", "book-5", "book-6"];
      saveState();
      renderAppOnly();
      openGuestLimitModal();
    }
  };

  document.getElementById("roleSelect").addEventListener("change", (e) => {
    window.__app.switchRole(e.target.value);
  });
  document.getElementById("deviceSizeBtn").addEventListener("click", () => {
    state.macMode = !state.macMode;
    saveState();
    renderAppOnly();
  });
  document.getElementById("toggleInspectorBtn").addEventListener("click", () => {
    document.getElementById("workspaceRoot").classList.toggle("inspector-collapsed");
  });
  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    clearInterval(playTimer);
    clearInterval(recTimer);
    state = defaultState();
    showToast("Prototype reset to clean state");
    renderAll();
  });
  document.querySelectorAll(".audit-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.auditTab = btn.dataset.auditTab;
      renderAuditPanel();
    });
  });

  renderAll();
})();
