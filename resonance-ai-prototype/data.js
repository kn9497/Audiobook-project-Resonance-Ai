window.RESONANCE_SEED = {
  books: [
    {
      id: "book-1",
      title: "Before You Loved Me",
      author: "Namir",
      genre: "Romance",
      durationSec: 720,
      rating: 4.8,
      ratingCount: 19,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #033049 0%, #0e7490 55%, #164e63 100%)",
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
      durationSec: 540,
      rating: null,
      ratingCount: 0,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #1e3a8a 0%, #4338ca 55%, #033049 100%)",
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
      durationSec: 540,
      rating: null,
      ratingCount: 0,
      isNew: true,
      section: "trending",
      gradient: "linear-gradient(155deg, #065f46 0%, #0f766e 55%, #033049 100%)",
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
      durationSec: 660,
      rating: 4.9,
      ratingCount: 34,
      isNew: true,
      section: "popular",
      gradient: "linear-gradient(155deg, #033049 0%, #1d4ed8 55%, #0f172a 100%)",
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
      durationSec: 900,
      rating: null,
      ratingCount: 0,
      isNew: true,
      section: "popular",
      gradient: "linear-gradient(155deg, #047857 0%, #0369a1 55%, #033049 100%)",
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
      durationSec: 120,
      rating: 4.6,
      ratingCount: 11,
      isNew: false,
      section: "popular",
      gradient: "linear-gradient(155deg, #0c4a6e 0%, #0284c7 55%, #033049 100%)",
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
      gradient: "linear-gradient(155deg, #065f46 0%, #033049 100%)",
      feedback: null
    },
    {
      id: "work-2",
      title: "Echoes in Amber",
      genre: "Sci-Fi",
      status: "draft",
      modifiedAt: "Apr 14, 2026",
      outline: "A sound restorer unlocks 1970s orbital mission tapes.",
      gradient: "linear-gradient(155deg, #b45309 0%, #033049 100%)",
      feedback: null
    },
    {
      id: "work-3",
      title: "Midnight Monologues",
      genre: "Fiction",
      status: "ready",
      modifiedAt: "Apr 12, 2026",
      outline: "Five interconnected nocturnal stories narrated in a calm baritone.",
      gradient: "linear-gradient(155deg, #0f766e 0%, #033049 100%)",
      feedback: "Approved by editorial review — ready to publish."
    },
    {
      id: "work-4",
      title: "Static Between Worlds",
      genre: "Thriller",
      status: "rejected",
      modifiedAt: "Apr 10, 2026",
      outline: "Short-wave radio signals reveal a missing expedition.",
      gradient: "linear-gradient(155deg, #991b1b 0%, #033049 100%)",
      feedback: "Chapter 2 audio had background hum above -35 dB. Re-record voice sample or clean script."
    }
  ],

  auditFlags: [
    {
      id: "R-01",
      title: "Privacy Label Contradiction & UserDefaults Credential Exposure",
      severity: "P0 / Critical",
      sevClass: "sev-p0",
      status: "FIXED IN PROTOTYPE",
      evidence: "App Store 'Data Not Collected' vs. Privacy Policy §2, §4, §6, §12",
      finding:
        "App Store declares 'Data Not Collected' while Policy §2 collects PII, IDs, and voice samples, and §6 stores credentials in iOS UserDefaults instead of Keychain.",
      prototypeFix:
        "Surfaces accurate privacy disclosure, Keychain session badge, Guest 6-book/30d cap, and revocable voice storage."
    },
    {
      id: "R-02",
      title: "Draft vs. Pending Approval State Collision & Clipped 'DING APPRO' Pills",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Screenshots 03 & 04 (Author Dashboard & Drafts)",
      finding:
        "Pending-approval books sit inside Draft (3) and Continue Working with clipped 'DING APPRO' cover pills and low-contrast teal buttons.",
      prototypeFix:
        "Separated All / Draft / Working / Pending / Ready / Rejected tabs, locked pending editing, and upgraded button contrast."
    },
    {
      id: "R-03",
      title: "Unrated Books Shown as '0.0' & Pending-to-Live Data Leak",
      severity: "P2 / Medium-High",
      sevClass: "sev-p2",
      status: "FIXED IN PROTOTYPE",
      evidence: "Screenshots 01 & 05",
      finding:
        "Search displays '0.0' for unrated books, mixes '0h 12m' vs '12m', and shows 'Before You Loved Me' live while pending in Author Drafts.",
      prototypeFix:
        "Shows 'New' when ratingCount === 0, unifies 3:4 cover geometry & '12m' duration format, and isolates unpublished works."
    },
    {
      id: "R-04",
      title: "Voice Recording: Cut-off Tip #3, Tab Bar Covering Upload & Duration Mismatch",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Screenshot 02 + Policy §2",
      finding:
        "Tip #3 cuts off mid-sentence ('not a'), 'Upload from Files' is covered by the tab bar, and 3 durations (8-10s, 10-15s, 15s) conflict.",
      prototypeFix:
        "Full wrapped tips, single clear 10–15s WAV/M4A upload above the nav bar, and interruption recovery."
    },
    {
      id: "R-05",
      title: "Search Edge Cases, Debouncing & Empty-State Recovery",
      severity: "P2 / Medium",
      sevClass: "sev-p2",
      status: "FIXED IN PROTOTYPE",
      evidence: "Screenshot 05",
      finding:
        "No visible topic chips, query trimming, debounce protection, or empty-state reset.",
      prototypeFix:
        "Added 150ms debounced trimmed matching across title/author/genre, topic chips, and reset button."
    },
    {
      id: "R-06",
      title: "Floating Bottom Tab Bar Clipping Content Across 4 Screens",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Screenshots 01, 02, 04, 05",
      finding:
        "Cards and links bleed underneath the bottom navigation bar across Home, Voice, Drafts, and Search.",
      prototypeFix:
        "Enforced strict bottom safe-area scroll padding (108px / 168px with mini-player)."
    },
    {
      id: "R-07",
      title: "Client-Selectable 'Admin' Role & Missing Creator Prerequisite Gate",
      severity: "P1 / High",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Privacy Policy §2 + Screenshot 03",
      finding:
        "Policy §2 lists 'Admin' under user role selection; Creator Studio allows creating books before verification or voice capture.",
      prototypeFix:
        "Removed Admin from user signup; enforced server-RLS notice + Creator Prerequisite Checklist."
    },
    {
      id: "R-08",
      title: "Accessibility Gap: Missing Nutrition Label, Dynamic Type & Contrast",
      severity: "P1 / High (NEW)",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "App Store Accessibility section + Screenshot 04 button contrast",
      finding:
        "No accessibility features declared on App Store; audiobook player & truncated cards lack Dynamic Type and high-contrast verification.",
      prototypeFix:
        "Added live Dynamic Type (Large Text) & High-Contrast toggles in Profile, WCAG AA+ contrast, and semantic ARIA labels."
    },
    {
      id: "R-09",
      title: "iOS Media Lifecycle: Lock Screen Controls & AirPods Disconnect",
      severity: "P1 / High (NEW)",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Missing from prior audit simulation & player architecture",
      finding:
        "Audio player lacked tests for MPNowPlayingInfoCenter Lock Screen controls, AirPods disconnect auto-pause, and AVAudioSession switching.",
      prototypeFix:
        "Added Lock Screen control bar during playback + live 'Simulate AirPods Disconnect' auto-pause handler."
    },
    {
      id: "R-10",
      title: "Voice Cloning Impersonation & Undisclosed AI Vendor / Perpetual License",
      severity: "P1 / High (NEW)",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "Privacy Policy §4 vs. Terms of Use §9",
      finding:
        "No anti-impersonation liveness passphrase when recording voice samples, while Terms §9 claims an irrevocable perpetual license.",
      prototypeFix:
        "Added mandatory read-aloud liveness passphrase + explicit revocable consent & instant deletion."
    },
    {
      id: "R-11",
      title: "Age 9+ vs Under-13 Policy Gap & Email-Only Account Deletion",
      severity: "P1 / High (NEW)",
      sevClass: "sev-p1",
      status: "FIXED IN PROTOTYPE",
      evidence: "App Store 9+ Rating vs. Policy §5 (email delete) & §8 (under-13)",
      finding:
        "Age 9–12 users fall between App Store 9+ and Policy §8 (<13); account deletion requires emailing instead of in-app deletion (Guideline 5.1.1(v)).",
      prototypeFix:
        "Added Age Gate / Parental Approval check in Sign-Up and an immediate In-App Account Deletion flow in Profile."
    },
    {
      id: "R-12",
      title: "Cross-Role Unpublish Race & Unverified macOS / visionOS Layout",
      severity: "P2 / Medium (NEW)",
      sevClass: "sev-p2",
      status: "FIXED IN PROTOTYPE",
      evidence: "App Store macOS/visionOS compatibility + Creator unpublish feature",
      finding:
        "Unpublishing a book while cached/playing on a listener device can cause stale audio or crash; macOS layout is marked 'Not verified'.",
      prototypeFix:
        "Added Creator Unpublish action that gracefully stops listener playback/cache with notice, plus iPhone/macOS viewport toggle."
    }
  ]
};
