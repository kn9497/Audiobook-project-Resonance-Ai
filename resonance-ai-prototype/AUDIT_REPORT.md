# Resonance: AI Audiobook Maker — Reworked REA Technical Audit & Remediation Report

**Target Application:** Resonance: AI Audiobook Maker (iOS App Store ID: `6760544167`)  
**Listed Version:** 1.3 (Updated April 15, 2026; Initial Release March 23, 2026)  
**Developer:** Kuldeep Sharma · iOS Development Center, Chitkara University (Namir, Ramanjot Singh, Gupil, Srishti)  
**Scope & Evidence Boundary:** This audit evaluates publicly accessible artifacts only—the Apple App Store listing, the developer's Privacy Policy and Terms (`resonance-ios.vercel.app`), MWM Intelligence metadata, and direct pixel-level inspection of the 5 official App Store screenshots. No iOS binary (`.ipa`), TestFlight build, or source repository was executed.

---

## 1. Evidence Registry

| Evidence ID | Source | Verified Observation |
|---|---|---|
| **E-01** | [Apple App Store Listing](https://apps.apple.com/in/app/resonance-ai-audiobook-maker/id6760544167) | Size `20.3 MB`, iOS `17.0+`, 8 ratings (`5.0/5`), Age `9+` (Infrequent Horror/Fear, User-Generated Content). App Privacy declares **"Data Not Collected"**. Accessibility features: *"The developer has not yet indicated which accessibility features this app supports."* |
| **E-02** | [Resonance Privacy Policy](https://resonance-ios.vercel.app/privacy) (Effective Mar 17, 2026) | Explicitly documents collection of PII (name, email, UUID, age, city, IP via Supabase logs), 15s voice samples, government IDs/passports/driver's licenses, AI face-match/authenticity scores, listening/search events, and Guest limits (`6 books, 30-day expiration`). §2 includes `"User role selection (Author, Listener, or Admin)"`. §4 lists **Supabase**, **Supabase Storage (EU)**, and **Apple Vision Framework** (on-device). §6 states: *"Preferences and credentials stored in iOS UserDefaults (standard iOS encryption)"*. |
| **E-03** | Official Screenshot 01 (`Listener's Dashboard`) | Dark-slate UI with `Trending` and `Popular This Week` carousels, 4-tab floating nav (`Home`, `Search`, `Library`, `Profile`). `Trending` cards show stacked `New / Author / Genre / 12m`; `Popular` cards drop Genre, show `New | 11m`, exhibit wide gray side-bars inside cover containers, and truncate titles (`"Before You Love..."`, `"The coura"`). Bottom tab bar overlaps bottom of `Popular` cards. |
| **E-04** | Official Screenshot 03 (`Author's Dashboard`) | Notification bell, `Create Your First Book`, `Record Voice Sample`, `Continue Working` list showing 3 books (`Courage To Begin`, `Before You Loved Me`, `Last Light`), all labeled `Awaiting admin approval` with `>` chevrons and clipped thumbnail pills reading **`DING APPRO`** (truncated `"PENDING APPROVAL"`). |
| **E-05** | Official Screenshot 04 (`Author's Drafts`) | Filter pills: `All (3)`, `Draft (3)`, `Working (0)`, `Ready (0)`, `Rejected (0)`. All 3 cards inside `Draft (3)` display `"Pending admin approval"` and a low-contrast teal-on-teal button `"Pending Approval"`. Bottom card (`Courage To Begin`) is clipped by the floating tab bar. |
| **E-06** | Official Screenshot 05 (`Listener's Search Screen`) | Search bar + vertical book list (`Trusting Yourself Again`, `The Start Up of self`, `Before You Loved Me`, `The courage to Begin`). All 4 visible rows display **`0.0`** rating and `0h Xm` duration format. A 5th row (`"... Remembered Tomorrow"`) bleeds behind the floating bottom tab bar. `"Before You Loved Me"` appears live here while simultaneously shown as `"Pending admin approval"` in E-04/E-05. |
| **E-07** | Official Screenshot 02 (`Author Records Audio`) | Header has Back + `Upload` pill. Subtitle: `"10-15 second sample"`. Tip #3 cuts off mid-sentence: `"Use your normal speaking voice, not a"`. Tip #4 truncates: `"Hold your device 6-8 inches from your m..."`. Below `"OR"`, **`"Upload from Files"` and `"Accepts WAV files, 8-10 seconds, crystal clear quality"` are physically covered by the bottom tab bar**. |
| **E-08** | [Resonance Terms of Use](https://resonance-ios.vercel.app/terms) | §9 grants Resonance a *"worldwide, non-exclusive, royalty-free, perpetual, irrevocable license"* to uploaded audiobooks and voice samples. |
| **E-09** | [MWM App Intelligence](https://mwm.ai/apps/resonance-ai-audiobook-maker/6760544167) | Reports App Trust Index `46/100` (Dec 7, 2026) driven by low Maintenance (`29/100`) and Developer Account (`20/100`) sub-scores. |

---

## 2. Reworked Defect Register (What Changed vs. Prior Draft)

Compared to the preliminary AI audit, direct inspection of the Privacy Policy (`E-02`), Terms (`E-08`), and 5 official screenshots (`E-03`–`E-07`) **upgraded several suspected items to verified defects** and surfaced **new high-severity findings**:

| Bug ID | Title | Severity / Priority | Status | Root Cause / Hypothesis | Recommended Engineering Fix |
|---|---|---|---|---|---|
| **R-01a** | App Store Privacy Nutrition Label Directly Contradicts Privacy Policy | Critical / **P0** | **Verified** (`E-01`, `E-02`) | App Store Connect questionnaire submitted as "Data Not Collected" while backend collects PII, voice samples, government IDs, and usage analytics. | Update App Store Connect App Privacy declarations immediately to disclose Contact Info, User Content (audio/docs), Identifiers, and Usage Data. |
| **R-01b** | Credentials Stored in `UserDefaults` Instead of iOS Keychain | Critical / **P0** | **Verified** (`E-02` §6) | Auth/session credentials saved to `UserDefaults` (`.plist`), which is not hardware-encrypted like Keychain and can persist in unencrypted backups (OWASP MASVS-STORAGE-1). | Migrate Supabase access/refresh tokens to iOS Keychain (`SecItemAdd` with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly`) and purge legacy `UserDefaults` keys on update. |
| **R-01c** | Undisclosed AI Voice-Cloning Processor & Irrevocable Voice License | High / **P1** | **Verified** (`E-02` §4, `E-08` §9) | Privacy Policy §4 names only Supabase & Apple Vision, omitting whichever TTS/voice-cloning engine processes the 15s voice sample, while Terms §9 claims a perpetual irrevocable license. | Disclose the exact AI processor (or confirm on-device execution), add an explicit voice-cloning consent gate, and provide self-serve sample deletion. |
| **R-02** | Draft vs. Pending Approval State Collision & WCAG Contrast Failure | High / **P1** | **Verified** (`E-04`, `E-05`) | Pending-approval works are mapped into `Draft (3)`, appear under `Continue Working` with `>` chevrons, lack a `Pending` filter tab, use clipped `DING APPRO` thumbnail badges, and render light-teal text on a teal button. | Split backend enum & UI tabs (`Draft`, `Processing`, `Pending`, `Ready`, `Published`, `Rejected`), lock editing while pending, fix badge padding, and meet WCAG AA >= 4.5:1 contrast. |
| **R-03** | Unrated Books Shown as `0.0` + Metadata/Environment Inconsistency | Medium-High / **P2** | **Verified** (`E-03`, `E-06`) | Search binds `rating ?? 0.0` directly without checking `ratingCount > 0`, formats duration as `0h 12m` vs `12m`, and shows `Before You Loved Me` published in Search while pending in Author Drafts. | Render `New` / `Unrated` when `ratingCount === 0`, standardize duration formatter, unify cover `aspect-ratio: 3/4` with `scaledToFill`, and enforce `status = 'published'` RLS filter on listener queries. |
| **R-04** | Voice Recording Screen: Truncated Tips, Covered Upload CTA & Duration Mismatch | High / **P1** *(Upgraded)* | **Verified** (`E-02`, `E-07`) | Fixed-height tips container clips Tip #3 mid-sentence; floating tab bar covers `"Upload from Files"`; UI states `10-15s` vs `8-10s` vs `15s`; duplicate top-right `Upload` pill exists. | Make tips list wrap dynamically, hide tab bar or apply `safeAreaInset(edge: .bottom)` on focused recording views, standardize `10–15s WAV/M4A`, and handle mic-denied & call interruptions. |
| **R-05** | Search Edge Cases, Debouncing & Missing Empty State | Medium / **P2** | **Suspected** (`E-06`) | Static screenshot shows no genre pills or empty state; requires runtime check for whitespace trimming, special chars, and rapid-typing race conditions. | Add 150–250ms debounce, query trimming, cancellation tokens, genre chips, and an empty-state reset view. |
| **R-06** | Floating Bottom Tab Bar Overlaps Scrollable Content Across 4 Screens | High / **P1** *(Upgraded)* | **Verified** (`E-03`, `E-05`, `E-06`, `E-07`) | Floating pill tab bar uses overlay positioning without matching `contentMargins` / bottom scroll padding. | Replace custom overlay offset with SwiftUI `.safeAreaInset(edge: .bottom)` or standard `TabView` clearance (`>= 96pt`, `>= 152pt` with mini-player). |
| **R-07** | Client-Side Role Selection Risk & Unenforced Creator Prerequisites | High / **P1** | **Verified** (`E-02` §2, `E-04`) | Privacy Policy lists `Admin` inside user-selected roles; Author Dashboard permits `Create Your First Book` before verification or voice capture. | Derive `admin` / `creator` privileges exclusively from server-managed claims + Supabase RLS; surface a prerequisite checklist on Creator Studio. |
| **R-08** | Accessibility Gap: Missing App Store Nutrition Label, Dynamic Type & Contrast | High / **P1** *(New)* | **Verified** (`E-01`, `E-05`) | App Store notes accessibility features are undeclared; audiobook player lacks Dynamic Type & high-contrast verification; Screenshot 04 button fails contrast. | Add VoiceOver labels on all player controls, support Dynamic Type scaling & High-Contrast mode, and pass WCAG AA (>= 4.5:1) contrast. |
| **R-09** | iOS Media Lifecycle: Lock Screen Controls & AirPods Disconnect | High / **P1** *(New)* | **Unknown / Gap** | Missing `MPNowPlayingInfoCenter`, `MPRemoteCommandCenter`, Bluetooth route-change auto-pause, and `AVAudioSession` category conflict tests. | Wire `MPRemoteCommandCenter` + `AVAudioSession.routeChangeNotification` to auto-pause on headphone disconnect. |
| **R-10** | Voice Cloning Impersonation Risk & Irrevocable License Conflict | High / **P1** *(New)* | **Verified** (`E-02` §4, `E-08` §9) | Terms §10 relies on self-attestation against unauthorized voice cloning while §9 claims a perpetual irrevocable license conflicting with §5 deletion. | Require a read-aloud liveness passphrase during recording, narrow license to active hosting only, and provide instant self-serve voice deletion. |
| **R-11** | Age `9+` vs. Under-13 Policy Gap & Email-Only Account Deletion | High / **P1** *(New)* | **Verified** (`E-01`, `E-02` §5, §8) | App Store lists Age `9+` while Policy §8 forbids <13 data collection; Policy §5 requires emailing `resonancetheapp@gmail.com` to delete accounts. | Add an Age 9–12 parental consent gate at sign-up and provide mandatory **in-app account deletion** (App Store Guideline 5.1.1(v)). |
| **R-12** | Cross-Role Unpublish Race & Unverified `macOS` / `visionOS` Layout | Medium / **P2** *(New)* | **Verified / Gap** (`E-01`) | No teardown behavior defined if a creator unpublishes a book cached/playing on a listener device; App Store flags `macOS` as *"Not verified"*. | Listen for unpublish events/404s to stop playback & purge offline cache cleanly, and verify adaptive layout on `macOS` / `visionOS`. |

---

## 3. Reconstructed Architecture & Unknowns Requiring Binary / Repo Access

```
[iOS 17+ SwiftUI App]
  ├─ Listener UI (Guest cap: 6 books / 30d) + Audio Player (0.5x–2.0x, ±15s, Offline Cache)
  ├─ Creator UI (Verification w/ Apple Vision face match, 10–15s Voice Capture, Drafts)
  └─ Session Storage (Currently UserDefaults per Policy §6 -> MUST migrate to Keychain)
          │ HTTPS / TLS
          ▼
[Supabase Backend (EU)]
  ├─ Supabase Auth (Email/Password, UUID, Role Claims -> verify RLS prevents self-assigned Admin)
  ├─ PostgreSQL + RLS (Books, Chapters, Bookmarks, Analytics events, Draft lifecycle state machine)
  └─ Supabase Storage (Audio chapters, Cover art, Verification IDs, Voice samples)
          │
          ▼
[Undisclosed AI Voice-Cloning / TTS Worker]  <-- UNKNOWN VENDOR / QUEUE ARCHITECTURE
```

**Remaining Unknowns (Blocked Without TestFlight / `.ipa` / Source Repo):**
1. Exact third-party AI TTS / voice-cloning API and whether voice samples are deleted post-embedding.
2. Actual Supabase RLS SQL policies on `books`, `verification_documents`, and `users.role`.
3. AVAudioSession interruption handling (`AVAudioSession.interruptionNotification`), background download `URLSession`, and offline audio file protection.
4. Search implementation (PostgreSQL `ilike` vs full-text `tsvector`) and analytics deduplication rules.
