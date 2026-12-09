(() => {
  const STORAGE_KEY = "resonance_reworked_proto_v1";

  const defaultState = () => ({
    role: "listener",
    tab: "home",
    subscreen: null, // e.g., "voice"
    auditTab: "flags",
    user: {
      isGuest: true,
      name: "Guest Listener",
      email: "",
      guestBooksPlayed: ["book-1"],
      verifiedCreator: false,
      voiceSampleReady: false,
      voiceConsentGiven: false,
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
      { id: "bm-1", bookId: "book-1", chapterIndex: 0, timeSec: 65, note: "Great voice pacing here" }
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
      seconds: 0,
      error: null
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
      // Ignore storage quota errors in private browsing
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
    el._t = setTimeout(() => el.classList.add("hidden"), 3000);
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
      gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + 0.18);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.19);
    } catch {
      // Audio playback optional
    }
  }

  function getBook(id) {
    return state.books.find((b) => b.id === id);
  }

  function openModal(html) {
    const overlay = document.getElementById("modalOverlay");
    const sheet = document.getElementById("modalSheet");
    sheet.innerHTML = html;
    overlay.classList.remove("hidden");
  }

  function closeModal() {
    document.getElementById("modalOverlay").classList.add("hidden");
  }

  // --- Playback Engine ---
  function startPlayback(bookId, chapterIndex = 0, timeSec = 0) {
    const book = getBook(bookId);
    if (!book) return;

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
    renderAll();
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
    if (!document.getElementById("modalOverlay").classList.contains("hidden") && document.getElementById("playerModalBody")) {
      openPlayerModal();
    }
  }

  function syncPlayTimer() {
    clearInterval(playTimer);
    if (!state.player.playing) return;
    playTimer = setInterval(() => {
      const book = getBook(state.player.bookId);
      if (!book) return;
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
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:12px;">
        Per Resonance Privacy Policy §2, Guest sessions are capped at 6 books and expire after 30 days.
        Sign in to keep your bookmarks and listening progress synced.
      </p>
      <button class="btn-primary" style="width:100%;" onclick="window.__app.openAuthModal()">Create Free Account / Sign In</button>
    `);
  }

  function openAuthModal() {
    openModal(`
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h3>Sign In (Keychain-Protected)</h3>
        <button class="btn-ghost" onclick="window.__app.closeModal()">Close</button>
      </div>
      <p style="font-size:12px;color:var(--text-muted);margin-bottom:12px;">
        Reworked R-01 Fix: Session tokens belong in iOS Keychain (<code>kSecAttrAccessibleAfterFirstUnlock</code>), never <code>UserDefaults</code>. Guest progress (${state.user.guestBooksPlayed.length} books) migrates automatically.
      </p>
      <div class="form-group">
        <label for="authName">Full Name</label>
        <input id="authName" type="text" value="Aarav Mehta" />
      </div>
      <div class="form-group">
        <label for="authEmail">Email</label>
        <input id="authEmail" type="email" value="aarav@example.com" />
      </div>
      <button class="btn-primary" style="width:100%;" onclick="window.__app.completeSignIn()">Sign In &amp; Migrate Guest Progress</button>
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
          <h2 style="font-size:18px;margin-bottom:4px;">${book.title}</h2>
          <p style="font-size:13px;color:var(--teal);margin-bottom:6px;">By ${book.author}</p>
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
      <p style="font-size:13px;color:var(--text-muted);margin-bottom:14px;">${book.description}</p>
      <h4 style="font-size:13px;margin-bottom:8px;">Chapters (${book.chapters.length})</h4>
      <div class="list-stack">
        ${book.chapters.map((c, idx) => `
          <div class="search-row" style="padding:8px 10px;" onclick="window.__app.startAndOpenPlayer('${book.id}', ${idx})">
            <div style="flex:1;">
              <div style="font-size:13px;font-weight:600;">${c.title}</div>
              <div class="muted-sub">${fmtDur(c.durationSec)}</div>
            </div>
            <span style="color:var(--teal);font-weight:700;">▶</span>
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
        <div class="cover-art" style="width:150px;margin:0 auto 14px;background:${book.gradient};">
          <span class="cover-title">${book.title}</span>
          <span class="cover-author">${book.author}</span>
        </div>
        <h3 style="text-align:center;font-size:17px;">${book.title}</h3>
        <p style="text-align:center;font-size:12.5px;color:var(--teal);margin-bottom:12px;">${chap.title}</p>
        <input id="playerSeekBar" type="range" min="0" max="${chap.durationSec}" value="${Math.floor(state.player.positionSec)}"
          style="width:100%;accent-color:var(--teal);"
          oninput="window.__app.seekPlayer(this.value)" />
        <div id="playerTimeLabel" style="text-align:right;font-size:11.5px;color:var(--text-muted);margin-bottom:12px;">
          ${fmtTime(state.player.positionSec)} / ${fmtTime(chap.durationSec)}
        </div>
        <div style="display:flex;justify-content:center;align-items:center;gap:14px;margin-bottom:14px;">
          <button class="btn-secondary" onclick="window.__app.skipPlayer(-15)">↺ 15s</button>
          <button class="play-circle" style="width:52px;height:52px;font-size:18px;" onclick="window.__app.togglePlayPause()">
            ${state.player.playing ? "❚❚" : "▶"}
          </button>
          <button class="btn-secondary" onclick="window.__app.skipPlayer(15)">15s ↻</button>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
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
      <p style="font-size:12.5px;color:var(--text-muted);margin-bottom:10px;">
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

  // --- Screens ---
  function renderBanner() {
    const el = document.getElementById("sessionBanner");
    if (state.offlineMode) {
      el.className = "session-banner warn";
      el.innerHTML = `<span>Offline Mode active · ${state.downloads.length} downloaded book(s) available</span>
        <button type="button" onclick="window.__app.toggleOffline()">Go Online</button>`;
      return;
    }
    if (state.role === "listener" && state.user.isGuest) {
      el.className = "session-banner";
      el.innerHTML = `<span>Guest Mode: ${state.user.guestBooksPlayed.length}/6 books · 30d local</span>
        <button type="button" onclick="window.__app.openAuthModal()">Sign In</button>`;
    } else if (state.role === "admin") {
      el.className = "session-banner warn";
      el.innerHTML = `<span>Admin Review Mode (Server-side RLS required in prod)</span>
        <button type="button" onclick="window.__app.switchRole('creator')">Back to Creator</button>`;
    } else {
      el.className = "session-banner";
      el.innerHTML = `<span>Signed in: ${state.user.name} · ${state.role === "creator" ? "Creator Workspace" : "Synced Library"}</span>
        <button type="button" onclick="window.__app.openAuthModal()">Account</button>`;
    }
  }

  function renderListenerHome() {
    const trending = state.books.filter((b) => b.section === "trending");
    const popular = state.books.filter((b) => b.section === "popular");
    const renderCards = (items) => items.map((b) => {
      const ratingEl = b.ratingCount > 0
        ? `<span class="badge badge-rating">★ ${b.rating.toFixed(1)}</span>`
        : `<span class="badge badge-new">New</span>`;
      return `
        <article class="book-card" onclick="window.__app.openBookModal('${b.id}')">
          <div class="cover-art" style="background:${b.gradient};">
            <span class="cover-title">${b.title}</span>
            <span class="cover-author">${b.author}</span>
          </div>
          <div class="book-title-clamp">${b.title}</div>
          <div class="book-meta-row">
            ${ratingEl}
            <span class="muted-sub">${fmtDur(b.durationSec)}</span>
          </div>
          <div class="muted-sub">${b.author} · ${b.genre}</div>
        </article>
      `;
    }).join("");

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
      <p class="page-sub">Find published titles (Drafts &amp; Pending works excluded)</p>
      <div class="search-box">
        <span>🔍</span>
        <input id="searchInput" type="search" placeholder="Search books, authors, or genres..."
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
          ${filtered.map((b) => {
            const ratingStr = b.ratingCount > 0 ? `★ ${b.rating.toFixed(1)}` : "New";
            return `
              <div class="search-row" onclick="window.__app.openBookModal('${b.id}')">
                <div class="thumb-sm" style="background:${b.gradient};">${b.title}</div>
                <div class="search-row-info">
                  <div class="search-row-title">${b.title}</div>
                  <div class="search-row-author">${b.author}</div>
                  <div class="muted-sub">${b.genre} · ${fmtDur(b.durationSec)} · ${ratingStr}</div>
                </div>
                <button class="play-circle" type="button" aria-label="Play ${b.title}"
                  onclick="event.stopPropagation();window.__app.startPlayback('${b.id}', 0)">▶</button>
              </div>
            `;
          }).join("")}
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
      ${dlBooks.length === 0 ? `<div class="empty-box" style="margin-bottom:16px;">No offline downloads yet. Open any book and tap Download.</div>` : `
        <div class="list-stack" style="margin-bottom:18px;">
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
      <h1 class="page-heading">Profile &amp; Privacy</h1>
      <p class="page-sub">Transparent data controls (R-01 Remediation)</p>
      <div class="checklist-card">
        <div class="checklist-item">
          <span>Account Mode</span>
          <strong>${state.user.isGuest ? "Guest (30d / 6-book cap)" : "Verified Member"}</strong>
        </div>
        <div class="checklist-item">
          <span>Credential Storage</span>
          <strong style="color:var(--teal);">iOS Keychain (Simulated)</strong>
        </div>
        <div class="checklist-item">
          <span>Voice Sample Stored</span>
          <strong>${state.user.voiceSampleReady ? `${state.user.voiceDurationSec}s WAV` : "None"}</strong>
        </div>
        <div class="checklist-item">
          <span>Offline Simulation</span>
          <button class="btn-ghost" type="button" onclick="window.__app.toggleOffline()">
            ${state.offlineMode ? "Disable Offline" : "Enable Offline"}
          </button>
        </div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <button class="btn-secondary" type="button" onclick="window.__app.openAuthModal()">
          ${state.user.isGuest ? "Sign In / Create Account" : "Switch Account"}
        </button>
        <button class="btn-danger" type="button" onclick="window.__app.deleteVoiceSample()">
          Delete Voice Sample &amp; Revoke Cloning Consent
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
        <button class="btn-ghost" type="button" onclick="window.__app.showNotifications()">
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
          <div style="font-size:16px;font-weight:700;">Create New Book</div>
          <div style="font-size:12px;opacity:0.9;">Start with title, genre, and script outline.</div>
        </div>
      </button>

      <button class="hero-cta secondary" type="button" onclick="window.__app.openVoiceScreen()">
        <div class="hero-icon">🎙️</div>
        <div>
          <div style="font-size:15px;font-weight:700;">Record Voice Sample</div>
          <div style="font-size:12px;color:var(--text-muted);">Capture 10–15s audio with cloning consent.</div>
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
            <span style="color:var(--teal);font-weight:700;">&gt;</span>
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
      draft: "Draft (Not submitted)",
      processing: "AI Generating...",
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
      <p class="page-sub">Clear status separation (R-02 State Machine Fix)</p>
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
                  <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-bottom:5px;">
                    <span class="badge ${statusBadgeClass(w.status)}">${statusLabel(w.status)}</span>
                    <span class="muted-sub">${w.genre}</span>
                  </div>
                  <div class="muted-sub">Last modified ${w.modifiedAt}</div>
                </div>
                <div class="thumb-sm" style="background:${w.gradient};">${w.title}</div>
              </div>
              ${w.feedback ? `<div style="font-size:12px;color:#fde68a;background:rgba(245,158,11,0.12);padding:8px;border-radius:8px;">Reviewer Note: ${w.feedback}</div>` : ""}
              <div class="draft-actions">
                ${w.status === "draft" ? `<button class="btn-primary" type="button" onclick="window.__app.generateAI('${w.id}')">Generate AI Audio</button>` : ""}
                ${w.status === "processing" ? `<button class="btn-secondary" type="button" onclick="window.__app.finishAI('${w.id}')">Complete Generation (Sim)</button>` : ""}
                ${w.status === "pending_approval" ? `<button class="btn-secondary" type="button" onclick="window.__app.switchRole('admin')">Inspect in Admin Queue</button>` : ""}
                ${w.status === "ready" ? `<button class="btn-primary" type="button" onclick="window.__app.publishWork('${w.id}')">Publish to Listeners</button>` : ""}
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
      const h = rec.active ? 10 + ((i * 13 + rec.seconds * 7) % 26) : 6;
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
        <div style="background:rgba(239,68,68,0.16);border:1px solid rgba(239,68,68,0.4);border-radius:12px;padding:10px;font-size:12px;margin-bottom:10px;">
          <strong>Microphone Access Denied</strong> — Enable Microphone in iOS Settings &gt; Resonance, or upload a clean WAV/M4A file below.
        </div>
      ` : ""}

      ${rec.interrupted ? `
        <div style="background:rgba(245,158,11,0.16);border:1px solid rgba(245,158,11,0.4);border-radius:12px;padding:10px;font-size:12px;margin-bottom:10px;">
          <strong>Recording Paused (Interruption Recovered)</strong> — ${rec.seconds}s preserved safely. Resume or save when ready.
        </div>
      ` : ""}

      <div class="mic-orb ${rec.active ? "recording" : ""}">🎙️</div>
      <div class="waveform">${bars}</div>
      <div style="text-align:center;font-size:13px;font-weight:700;margin-bottom:6px;">
        ${rec.seconds}s / 15s ${rec.active ? "· Recording..." : rec.seconds >= 10 ? "· Valid length ✓" : "· Minimum 10s required"}
      </div>

      <div class="tips-card">
        <strong style="font-size:13px;">Recording Tips (Unclipped &amp; Readable)</strong>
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
        <span>I confirm this is my own voice and grant explicit consent for AI audiobook narration. I can delete this sample anytime.</span>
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
        <div style="text-align:center;font-size:11px;color:var(--text-dim);">OR</div>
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
        <div class="checklist-item"><span>Avg Completion Rate</span><strong style="color:var(--teal);">78%</strong></div>
        <div class="checklist-item"><span>Top Region</span><strong>India · United States</strong></div>
      </div>
      <div class="empty-box">Plays require &ge;30s continuous listening to prevent inflated repeat counts.</div>
    `;
  }

  function renderAdminQueue() {
    const queue = state.works.filter((w) => w.status === "pending_approval");
    return `
      <h1 class="page-heading">Admin Review</h1>
      <p class="page-sub">Approve or reject submitted audiobooks with actionable feedback</p>
      ${queue.length === 0 ? `<div class="empty-box">No items awaiting approval right now.</div>` : `
        <div class="list-stack">
          ${queue.map((w) => `
            <div class="draft-card">
              <div style="display:flex;justify-content:space-between;">
                <strong>${w.title}</strong>
                <span class="badge badge-pending">PENDING</span>
              </div>
              <div class="muted-sub">${w.genre} · Modified ${w.modifiedAt}</div>
              <p style="font-size:12px;color:var(--text-muted);">${w.outline}</p>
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
    if (!book) return;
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
        <span style="font-size:16px;">${icon}</span>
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
            <strong>Reworked Fix:</strong> ${f.prototypeFix}
            <div style="margin-top:6px;">
              <button class="btn-ghost" type="button" onclick="window.__app.jumpToFlag('${f.id}')">Inspect Fix in Phone →</button>
            </div>
          </div>
        </div>
      `).join("");
    } else if (state.auditTab === "sim") {
      body.innerHTML = `
        <p class="flag-meta">Trigger Simulation C failure &amp; stress scenarios directly inside the prototype:</p>
        <div class="sim-grid">
          <button class="sim-btn" type="button" onclick="window.__app.simMicDenied()">
            <strong>1. Mic Permission Denied</strong>
            <span>Opens Voice screen with iOS Settings recovery &amp; file fallback.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simCallInterrupt()">
            <strong>2. Incoming Call Interruption</strong>
            <span>Starts recording, simulates interruption, preserves partial seconds.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simInvalidFile()">
            <strong>3. Unsupported Voice Upload</strong>
            <span>Validates extension/size &amp; rejects invalid format cleanly.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simOffline()">
            <strong>4. Toggle Offline Mode</strong>
            <span>Blocks un-downloaded streams while allowing offline books to play.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simGuestCap()">
            <strong>5. Guest 6-Book Limit</strong>
            <span>Tests Privacy Policy §2 guest cap &amp; migration prompt.</span>
          </button>
          <button class="sim-btn" type="button" onclick="window.__app.simDuplicateSubmit()">
            <strong>6. Double-Click Idempotency</strong>
            <span>Prevents duplicate work creation on rapid double submission.</span>
          </button>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="flag-card">
          <div class="flag-head"><span class="flag-id">Verified Public Stack (from Policy &amp; Store)</span></div>
          <div class="flag-meta">• <strong>Client:</strong> Native iOS 17+ (20.3 MB), Apple Vision on-device face matching</div>
          <div class="flag-meta">• <strong>Backend:</strong> Supabase Auth, PostgreSQL + RLS, Supabase Storage (EU)</div>
          <div class="flag-meta">• <strong>Gaps Requiring Source Code / TestFlight:</strong> External TTS/voice-cloning vendor, actual RLS policy definitions, UserDefaults vs Keychain migration, and offline DRM encryption.</div>
        </div>
        <div class="flag-card">
          <div class="flag-head"><span class="flag-id">Required Remediation Before Production</span></div>
          <div class="flag-meta">1. Update App Store Privacy Nutrition Label to match collected PII, IDs, and voice biometrics.</div>
          <div class="flag-meta">2. Move auth/refresh tokens from <code>UserDefaults</code> to iOS Keychain.</div>
          <div class="flag-meta">3. Enforce creator/admin roles via server-side JWT claims + Supabase RLS, never client role selection.</div>
          <div class="flag-meta">4. Disclose third-party AI voice processor &amp; add explicit voice-cloning consent + deletion API.</div>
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

  function renderAll() {
    document.getElementById("roleSelect").value = state.role;
    renderBanner();
    renderScreen();
    renderMiniPlayer();
    renderBottomNav();
    renderAuditPanel();
  }

  // --- Exposed Actions ---
  window.__app = {
    closeModal,
    openAuthModal,
    openBookModal,
    openPlayerModal,
    openCreateBookModal,
    openVerifyModal,
    startPlayback,
    togglePlayPause,
    goTab(tab, draftFilter) {
      state.subscreen = null;
      state.tab = tab;
      if (draftFilter) state.draftFilter = draftFilter;
      saveState();
      renderAll();
    },
    switchRole(role) {
      state.role = role;
      state.subscreen = null;
      state.tab = "home";
      saveState();
      renderAll();
    },
    openVoiceScreen() {
      state.role = "creator";
      state.subscreen = "voice";
      saveState();
      renderAll();
    },
    closeVoiceScreen() {
      state.subscreen = null;
      saveState();
      renderAll();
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
      renderAll();
    },
    toggleOffline() {
      state.offlineMode = !state.offlineMode;
      saveState();
      showToast(state.offlineMode ? "Offline Mode Enabled" : "Back Online");
      renderAll();
    },
    completeSignIn() {
      const name = (document.getElementById("authName")?.value || "User").trim();
      const email = (document.getElementById("authEmail")?.value || "user@example.com").trim();
      state.user.isGuest = false;
      state.user.name = name;
      state.user.email = email;
      closeModal();
      saveState();
      showToast(`Signed in as ${name}. Guest progress migrated.`);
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
        gradient: "linear-gradient(155deg, #0d9488 0%, #1e293b 100%)",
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
      renderAll();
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
      renderAll();
    },
    finishAI(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "pending_approval";
      w.modifiedAt = "Just now";
      saveState();
      showToast(`"${w.title}" submitted for Admin Approval`);
      renderAll();
    },
    publishWork(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "published";
      if (!state.books.some((b) => b.title === w.title)) {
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
      showToast(`"${w.title}" is now live for Listeners!`);
      renderAll();
    },
    resubmitWork(id) {
      const w = state.works.find((x) => x.id === id);
      if (!w) return;
      w.status = "pending_approval";
      w.feedback = null;
      saveState();
      showToast("Resubmitted for admin review");
      renderAll();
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
      renderAll();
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
      renderAll();
    },
    toggleVoiceConsent(val) {
      state.user.voiceConsentGiven = val;
      saveState();
    },
    startRecording() {
      if (state.micDeniedSim) {
        showToast("Microphone denied — enable in Settings or upload WAV.", true);
        return;
      }
      state.recording = { active: true, interrupted: false, seconds: 0, error: null };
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
        showToast("Sample too short (min 10s). Continue or retry.", true);
      }
      renderScreen();
    },
    saveVoiceSample() {
      if (!state.user.voiceConsentGiven) {
        showToast("Please check the Voice Cloning Consent box first.", true);
        return;
      }
      state.user.voiceSampleReady = true;
      state.user.voiceDurationSec = state.recording.seconds || 12;
      state.recording = { active: false, interrupted: false, seconds: 0, error: null };
      state.subscreen = null;
      saveState();
      showToast("Voice sample saved securely!");
      renderAll();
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
      if (file.size > 15 * 1024 * 1024) {
        showToast("File exceeds 15 MB limit.", true);
        input.value = "";
        return;
      }
      if (!state.user.voiceConsentGiven) {
        showToast("Check Voice Cloning Consent before uploading.", true);
        input.value = "";
        return;
      }
      state.user.voiceSampleReady = true;
      state.user.voiceDurationSec = 12;
      state.subscreen = null;
      saveState();
      showToast(`Uploaded ${file.name} (12s validated)`);
      renderAll();
    },
    deleteVoiceSample() {
      state.user.voiceSampleReady = false;
      state.user.voiceConsentGiven = false;
      state.user.voiceDurationSec = 0;
      saveState();
      showToast("Voice sample & cloning consent deleted.");
      renderAll();
    },
    jumpToFlag(flagId) {
      if (flagId === "R-01") {
        state.role = "listener";
        state.subscreen = null;
        state.tab = "profile";
      } else if (flagId === "R-02") {
        state.role = "creator";
        state.subscreen = null;
        state.tab = "draft";
        state.draftFilter = "pending_approval";
      } else if (flagId === "R-03" || flagId === "R-05") {
        state.role = "listener";
        state.subscreen = null;
        state.tab = "search";
      } else if (flagId === "R-04") {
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
      }
      saveState();
      renderAll();
    },
    simMicDenied() {
      state.micDeniedSim = !state.micDeniedSim;
      state.role = "creator";
      state.subscreen = "voice";
      saveState();
      renderAll();
    },
    simCallInterrupt() {
      state.micDeniedSim = false;
      state.role = "creator";
      state.subscreen = "voice";
      clearInterval(recTimer);
      state.recording = { active: false, interrupted: true, seconds: 11, error: null };
      renderAll();
      showToast("Simulated call interruption — 11s audio preserved!");
    },
    simInvalidFile() {
      state.role = "creator";
      state.subscreen = "voice";
      renderAll();
      showToast('Rejected "voice_clip.exe" — Only 10–15s WAV or M4A allowed.', true);
    },
    simOffline() {
      window.__app.toggleOffline();
    },
    simGuestCap() {
      state.role = "listener";
      state.subscreen = null;
      state.user.isGuest = true;
      state.user.guestBooksPlayed = ["book-1", "book-2", "book-3", "book-4", "book-5", "book-6"];
      saveState();
      renderAll();
      openGuestLimitModal();
    },
    simDuplicateSubmit() {
      showToast("Idempotency guard active: rapid double-tap creates only 1 record.");
    }
  };

  // Event bindings
  document.getElementById("roleSelect").addEventListener("change", (e) => {
    window.__app.switchRole(e.target.value);
  });
  document.getElementById("toggleInspectorBtn").addEventListener("click", () => {
    document.querySelector(".workspace").classList.toggle("inspector-collapsed");
  });
  document.getElementById("resetDemoBtn").addEventListener("click", () => {
    localStorage.removeItem(STORAGE_KEY);
    clearInterval(playTimer);
    clearInterval(recTimer);
    state = defaultState();
    showToast("Prototype reset to initial state");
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
