# Resonance AI --- Reworked Prototype

An interactive prototype demonstrating proposed improvements to the
Resonance AI audiobook application. The work is based on a **Reverse
Engineer Anything (REA)** review of the original app's user experience,
creator workflow, metadata presentation, and privacy-related
disclosures.

> **Project status:** This is a prototype for review and demonstration.
> A visible prototype change does not, by itself, prove that the
> corresponding native iOS or backend control is implemented or
> production-ready.

## Project goals

-   Make audiobook discovery and book information easier to understand.
-   Make listening and creator workflows clearer.
-   Demonstrate responses to common interruptions and edge cases.
-   Make privacy-related controls and audit findings easier to inspect.
-   Connect each identified issue to a proposed improvement.

## Main areas

### 1. Landing page

Introduces Resonance AI and summarizes its listening, discovery, and
creator features.

### 2. Categories and book discovery

-   Browse titles by category, including Romance, Fiction, Fantasy,
    Self-Help, and Non-Fiction.
-   Show a **New** label for books without ratings instead of displaying
    a misleading `0.0`.
-   Display real ratings separately from unrated status.
-   Use more consistent book metadata and duration formatting.

### 3. Audiobook details and listening

The prototype demonstrates book descriptions, ratings, chapter
information, playback, download controls, and a persistent mini-player.

The product overview also highlights listening features such as
playback-speed controls, timestamped notes, offline downloads, and
playback continuity. These capabilities should be tested in the target
iOS build before being treated as verified native functionality.

### 4. Guest access and account controls

-   Show a guest-use limit of up to six books within 30 days.
-   Provide a sign-in flow and a demonstration of guest-progress
    migration.
-   Present account and privacy controls.
-   Show voice-sample deletion and consent-revocation controls.

### 5. Creator workflow

The reworked workflow separates content into distinct lifecycle states:

-   Draft
-   Processing
-   Pending
-   Ready
-   Published
-   Rejected

This addresses the original screen-level inconsistency where books
labelled **Pending admin approval** were counted under **Draft**. The
prototype also demonstrates simulated admin review and an AI retry
action.

### 6. Stress simulator

The simulator demonstrates selected edge cases, including:

-   AirPods disconnection during playback.
-   Microphone permission denial and recovery.
-   An incoming call during voice recording.
-   Larger accessibility text.
-   Guest book-limit enforcement.
-   An unpublish race condition.

These are prototype simulations, not proof that the same scenarios have
been tested against production services or native iOS APIs.

### 7. Audit and security review

The audit interface groups findings, priorities, evidence references,
and proposed fixes. The reviewed areas include:

-   App Store privacy information versus the linked privacy policy.
-   Credential storage and session handling.
-   Creator and admin role enforcement.
-   Voice-sample collection, consent, and deletion.
-   Third-party AI voice-processing disclosure.
-   Accessibility and account-management controls.

## Key issues addressed in the prototype

  -----------------------------------------------------------------------
  Original finding                    Prototype change
  ----------------------------------- -----------------------------------
  Unrated books displayed as `0.0`    Display a **New** label when a book
                                      has no ratings

  Inconsistent book metadata and      Use more consistent metadata
  duration formatting                 presentation

  Pending books were grouped under    Separate Draft, Processing,
  Draft                               Pending, Ready, Published, and
                                      Rejected states

  Guest access limits were not clear  Display a six-book / 30-day guest
                                      limit

  Voice-cloning consent and deletion  Present consent and voice-sample
  needed clearer handling             deletion controls

  Privacy and credential-storage      Demonstrate privacy disclosures and
  concerns                            a Keychain-style session model

  Failure and interruption cases      Add a stress simulator for selected
  needed review                       edge cases
  -----------------------------------------------------------------------

## Demonstration flow

Use this order for a short walkthrough:

1.  **Landing page** --- introduce the product and its purpose.
2.  **Categories** --- show category filtering and the corrected
    unrated-book label.
3.  **How It Works** --- explain listening features and creator
    verification.
4.  **Interactive App** --- open a book, show playback and
    account/privacy controls.
5.  **Stress Simulator** --- demonstrate selected interruption and
    failure scenarios.
6.  **Audit Fixes** --- show the original findings and the proposed
    prototype changes.

## Running the prototype

The demonstration was accessed locally at:

`http://localhost:4173/`

The exact install and start commands are not included because the
project's package manager and scripts have not been confirmed. Check the
repository's `package.json` and project instructions for the correct
commands.

## Verification status and limitations

The prototype is intended to make the proposed changes visible and
testable during a review. The following require verification in the
actual iOS application and backend:

-   Real iOS Keychain storage and token migration.
-   Server-side authentication, role checks, and database access
    policies.
-   Actual voice-sample storage, third-party processing, consent
    records, and deletion.
-   Real audio playback, offline downloads, AirPods behaviour, and
    interruption recovery.
-   Creator status transitions and admin review persistence.
-   Accessibility behaviour on supported iOS devices.

Treat labels such as **simulated**, **proposed**, or **prototype**
literally. Do not present them as completed production security fixes
without implementation evidence and testing.

## Suggested acceptance checks

-   An unrated title shows **New**, not `0.0`.
-   A book awaiting approval appears under **Pending**, not **Draft**.
-   Book status, filter counts, and detail views remain consistent after
    refresh.
-   Guest limits are clearly communicated and enforced by the real
    service.
-   Voice consent is explicit, and deletion is confirmed across relevant
    storage and processing systems.
-   Permission denial, calls, and audio-device disconnection do not
    silently lose user progress.
-   Security controls are enforced by native code and backend services,
    not only by interface state.

------------------------------------------------------------------------

**Purpose:** REA findings, prototype demonstration, and discussion of
remediation priorities with the iOS development team.
