// Verified public catalog titles observed in Resonance App Store screenshots + reworked metadata model

window.RESONANCE_SEED = {
  books: [
    {
      id: "book-1",
      title: "Before You Loved Me",
      author: "Namir",
      genre: "Romance",
      durationSec: 720, // 12m
      rating: 4.8,
      ratingCount: 19,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #f59e0b 0%, #b45309 48%, #451a03 100%)",
      description: "An intimate two-voice audio drama tracing letters never sent across five seasons.",
      chapters: [
        { id: "c1", title: "Chapter 1: Unsent Pages", durationSec: 210 },
        { id: "c2", title: "Chapter 2: Rain on Elm Street", durationSec: 255 },
        { id: "c3", title: "Chapter 3: The Last Train", durationSec: 255 }
      ]
    },
    {
      id: "book-2",
      title: "The Voice That Stayed",
      author: "Namir",
      genre: "Fiction",
      durationSec: 540, // 9m
      rating: null, // Unrated -> Prototype renders "New", never "0.0" (Fixes R-03)
      ratingCount: 0,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #2563eb 0%, #9333ea 52%, #0f172a 100%)",
      description: "A late-night radio archivist discovers recordings of conversations that haven't happened yet.",
      chapters: [
        { id: "c1", title: "Chapter 1: Dead Air", durationSec: 270 },
        { id: "c2", title: "Chapter 2: Frequency 94.2", durationSec: 270 }
      ]
    },
    {
      id: "book-3",
      title: "The Courage to Begin",
      author: "Legend",
      genre: "Fiction",
      durationSec: 540, // 9m
      rating: null,
      ratingCount: 0,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #cbd5e1 0%, #64748b 55%, #1e293b 100%)",
      description: "Short reflections on leaving familiar routines behind and building something from scratch.",
      chapters: [
        { id: "c1", title: "Chapter 1: First Step", durationSec: 260 },
        { id: "c2", title: "Chapter 2: Quiet Momentum", durationSec: 280 }
      ]
    },
    {
      id: "book-4",
      title: "The Kingdom of Doubt",
      author: "Gupil",
      genre: "Fantasy",
      durationSec: 660, // 11m
      rating: 4.9,
      ratingCount: 34,
      isNew: true,
      section: "popular",
      gradient: "linear-gradient(155deg, #334155 0%, #1e3a8a 48%, #090d16 100%)",
      description: "A reluctant scribe is tasked with narrating the true history of a fractured citadel.",
      chapters: [
        { id: "c1", title: "Chapter 1: Ash at the Gate", durationSec: 220 },
        { id: "c2", title: "Chapter 2: The Lantern Oath", durationSec: 220 },
        { id: "c3", title: "Chapter 3: Crown of Glass", durationSec: 220 }
      ]
    },
    {
      id: "book-5",
      title: "Trusting Yourself Again",
      author: "Gupil",
      genre: "Self-Help",
      durationSec: 900, // 15m
      rating: null,
      ratingCount: 0,
      isNew: true,
      section: "popular",
      gradient: "linear-gradient(155deg, #60a5fa 0%, #6366f1 55%, #312e81 100%)",
      description: "Practical cognitive reframes for rebuilding self-trust after setbacks.",
      chapters: [
        { id: "c1", title: "Chapter 1: Quieting the Noise", durationSec: 300 },
        { id: "c2", title: "Chapter 2: Small Promises", durationSec: 300 },
        { id: "c3", title: "Chapter 3: Steady Ground", durationSec: 300 }
      ]
    },
    {
      id: "book-6",
      title: "The Start Up of Self",
      author: "Srishti",
      genre: "Non-Fiction",
      durationSec: 120, // 2m (standardized format: "2m", not "0h 2m")
      rating: 4.6,
      ratingCount: 11,
      isNew: false,
      section: "popular",
      gradient: "linear-gradient(155deg, #0ea5e9 0%, #0369a1 52%, #0c4a6e 100%)",
      description: "Treating personal growth with product-iteration clarity and weekly retrospectives.",
      chapters: [
        { id: "c1", title: "Chapter 1: Minimum Viable Habit", durationSec: 120 }
      ]
    }
  ],

  creatorWorks: [
    {
      id: "work-1",
      title: "Last Light",
      genre: "Fantasy",
      status: "pending_approval",
      modifiedAt: "Mar 18, 2026",
      outline: "A lighthouse keeper records final logs before the sea freezes.",
      gradient: "linear-gradient(155deg, #065f46 0%, #0f172a 100%)",
      feedback: null
    },
    {
      id: "work-2",
      title: "Echoes in Amber",
      genre: "Sci-Fi",
      status: "draft",
      modifiedAt: "Apr 14, 2026",
      outline: "A sound restorer unlocks 1970s orbital mission tapes.",
      gradient: "linear-gradient(155deg, #b45309 0%, #1e1b4b 100%)",
      feedback: null
    },
    {
      id: "work-3",
      title: "Midnight Monologues",
      genre: "Fiction",
      status: "ready",
      modifiedAt: "Apr 12, 2026",
      outline: "Five interconnected nocturnal stories narrated in a calm baritone.",
      gradient: "linear-gradient(155deg, #0f766e 0%, #0f172a 100%)",
      feedback: "Approved by editorial review — ready to publish."
    },
    {
      id: "work-4",
      title: "Static Between Worlds",
      genre: "Thriller",
      status: "rejected",
      modifiedAt: "Apr 10, 2026",
      outline: "Short-wave radio signals reveal a missing expedition.",
      gradient: "linear-gradient(155deg, #991b1b 0%, #1e293b 100%)",
      feedback: "Chapter 2 audio had background hum above -35 dB. Re-record voice sample or clean script."
    }
  ],

  auditFlags: [
    {
      id: "R-01",
      title: "Privacy Label Contradiction, UserDefaults Credentials & Undisclosed AI Processor",
      severity: "P0 / Critical",
      sevClass: "sev-p0",
      status: "VERIFIED (Public Docs)",
      evidence: "E-01 App Store Privacy vs. E-02 resonance-ios.vercel.app/privacy (§2, §4, §6, §12)",
      finding:
        "App Store declares 'Data Not Collected', contradicting the linked Privacy Policy which collects PII, 15s voice samples, government IDs/passports, and IP logs. Policy §6 also states credentials are stored in iOS UserDefaults (unencrypted plist) rather than Keychain, and §4 omits the external AI voice-cloning vendor.",
      prototypeFix:
        "Added explicit Guest Mode limit banner (6 books / 30d), Keychain-style session notice, Voice Cloning Consent gate, and accurate Privacy & Data Deletion controls."
    },
    {
      id: "R-02",
      title: "Draft vs. Pending Approval State Machine Collision & Low-Contrast CTA",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "VERIFIED (Screenshots 03 & 04)",
      evidence: "E-04 Author's Dashboard + E-05 Author's Drafts",
      finding:
        "Screenshot 04 classifies all 3 books under 'Draft (3)' while their cards read 'Pending admin approval' and 'Working (0)', with no 'Pending' filter tab. Screenshot 03 shows those same pending books under 'Continue Working' with '>' chevrons and clipped 'DING APPRO' thumbnail pills. The teal 'Pending Approval' button fails WCAG contrast.",
      prototypeFix:
        "Separated lifecycle into distinct tabs: All, Draft, Processing, Pending, Ready, Published, Rejected; fixed thumbnail badge fitting and accessible contrast; added simulated Admin Review & AI retry."
    },
    {
      id: "R-03",
      title: "Unrated Books Exposed as '0.0' + Inconsistent Metadata Across Feeds",
      severity: "P2 / Medium-High",
      sevClass: "sev-p2",
      status: "VERIFIED (Screenshots 01 & 05)",
      evidence: "E-03 Listener's Dashboard + E-06 Listener's Search",
      finding:
        "Search displays '0.0' for every unrated book instead of 'New'/'Unrated', formats durations inconsistently ('0h 12m' vs '12m'), and shows 'Before You Loved Me' live in Listener Search while Author Drafts shows it pending approval. Popular cards also show mismatched letterbox borders.",
      prototypeFix:
        "Rendered 'New' badge whenever ratingCount === 0, standardized duration formatting ('12m'), unified card geometry, and prevented pending/draft books from appearing in Listener feeds."
    },
    {
      id: "R-04",
      title: "Voice Recording Screen: Clipped Tips, Overlapping Tab Bar & Contradictory Limits",
      severity: "P1 / High (Upgraded from P2)",
      sevClass: "sev-p1",
      status: "VERIFIED (Screenshot 02)",
      evidence: "E-07 Author Records Audio + E-02 Privacy Policy §2",
      finding:
        "Direct visual inspection of Screenshot 02 shows Tip #3 cuts off mid-sentence ('Use your normal speaking voice, not a'), Tip #4 truncates, and the bottom tab bar physically overlaps/covers 'Upload from Files' and 'Accepts WAV files, 8-10 seconds'. Three different durations are stated (8-10s vs 10-15s vs 15s).",
      prototypeFix:
        "Replaced truncated tips with full readable copy, added safe-area bottom clearance so Upload sits cleanly above the nav bar, standardized 10-15s WAV/M4A rules, and simulated mic-denied & interruption recovery."
    },
    {
      id: "R-05",
      title: "Search Edge Cases, Debouncing & Empty-State Recovery",
      severity: "P2 / Medium",
      sevClass: "sev-p2",
      status: "SUSPECTED / SIMULATED",
      evidence: "E-06 Listener's Search Screen",
      finding:
        "Public screenshot shows a static search bar without visible genre chips, sort, or empty-state fallback. Requires runtime validation for whitespace trimming, special characters, debouncing, and offline search errors.",
      prototypeFix:
        "Implemented debounced, trimmed, case-insensitive title/author/genre search with quick-filter chips and a helpful empty state with reset action."
    },
    {
      id: "R-06",
      title: "Floating Bottom Tab Bar Clipping Scrollable Content",
      severity: "P1 / High (Upgraded from P2)",
      sevClass: "sev-p1",
      status: "VERIFIED (Screenshots 01, 02, 04, 05)",
      evidence: "E-03, E-05, E-06, E-07",
      finding:
        "Visible across 4 of 5 official screenshots: cards and actions ('Popular This Week' author names, 5th Search result 'Remembered Tomorrow', bottom Draft card, and Voice Upload link) bleed directly behind the floating translucent tab bar.",
      prototypeFix:
        "Enforced strict bottom scroll padding (104px standard, 162px when mini-player is active) so interactive elements never sit under the tab bar."
    },
    {
      id: "R-07",
      title: "Client-Selectable Admin Role Risk & Missing Prerequisite Gate",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "VERIFIED (Policy §2) / SUSPECTED",
      evidence: "E-02 Privacy Policy §2 ('User role selection (Author, Listener, or Admin)')",
      finding:
        "Privacy Policy §2 lists 'User role selection (Author, Listener, or Admin)' under user-supplied account fields, and Screenshot 03 allows 'Create Your First Book' before Voice Sample or Verification.",
      prototypeFix:
        "Surfaced a Creator Prerequisite Checklist (Verification -> Voice Sample -> Book Creation) and documented server-side Supabase RLS role enforcement in the Security tab."
    }
  ]
};
