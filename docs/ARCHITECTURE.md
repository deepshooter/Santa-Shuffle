# Application architecture

[README](../README.md) · [Draw logic](DRAW_LOGIC.md) · [Security and privacy](../SECURITY.md) · [Tests](TESTING.md)

Santa Shuffle is a client-side React application. A static server serves the same document to the laptop and the phone. Each host tab owns an independent game. A phone receives everything it needs for one match in a URL fragment, plus the owner's password when enabled. There is no connection back to the laptop.

## Entry and routing

[The HTML entry](../index.html) paints the stored theme before React loads. [main.tsx](../src/main.tsx) checks for a secure context, Web Crypto and `crypto.randomUUID`. An unsupported browser gets a message explaining the HTTPS or localhost requirement.

```mermaid
flowchart TD
    Entry["Load app and theme"] --> Route{"Envelope link?"}
    Route -->|No| Host["HostGame"]
    Host -->|Public snapshot| UI["Registration, shuffle and handoff"]
    Host -->|Commands| Game["Session"]
    Game --> Rules["drawRecipients"]
    Game --> Seal["prepareKey and seal"]
    Game -->|One selected envelope| QR["ScanCard and local QR image"]
    Route -->|Yes| Phone["PhoneEnvelope"]
    Phone --> Open["Read and unlock"]
    Phone --> Details["Show match"]
```

The router listens for `hashchange` and `pageshow`. Any fragment beginning with `#envelope=` selects the phone screen, including malformed ones. A changed envelope gets a new component instance keyed by the complete fragment. Invalid envelopes show a recovery message. [links.ts](../src/envelopes/links.ts) builds the address from `location.origin`, `location.pathname` and the fragment, dropping the query string.

## From entry to reveal

```mermaid
sequenceDiagram
    participant Player
    participant Host as Host browser
    participant Session as In-memory session
    participant Phone as Personal browser
    Player->>Host: Select a session rule before registration
    loop Once per player
        Player->>Host: Enter name, optional hint and required fields
        Host->>Session: Validate and join
        opt Passwords enabled
            Session->>Session: Prepare key and wrap private key
        end
        Session-->>Host: Publish updated public roster
    end
    Host->>Session: Confirm draw
    Session->>Session: Assign recipients and seal every envelope
    Session-->>Host: Publish ready state
    Player->>Host: Choose own name
    Host->>Session: Request one envelope by ID
    Session-->>Host: Return saved fragment
    Host-->>Phone: QR code or complete URL
    Player->>Host: Mark collected
    Player->>Phone: Reveal with password if required
    Phone->>Phone: Open locally and show recipient and hint
```

Collection and reveal are independent. A phone may open its copy after the laptop has closed. The participant's **Done** action is the only indication of collection. There is no callback from the phone.

## Source map

| Boundary | Responsibility and entry points |
| --- | --- |
| [game](../src/game/) | [session.ts](../src/game/session.ts) owns input rules, private records, phases, public snapshots and sealed results. [draw.ts](../src/game/draw.ts) operates only on IDs and random indices. |
| [host](../src/host/) | [HostGame](../src/host/HostGame.tsx) coordinates the form, dialogs, focus and handoff. [RegistrationPanel](../src/host/RegistrationPanel.tsx) and [OrnamentRoster](../src/host/OrnamentRoster.tsx) implement joining. [DrawShuffle](../src/host/shuffle/DrawShuffle.tsx) receives public names only. |
| [Handoff](../src/host/Handoff.tsx) | Owns the search, focus return and completion view. [ScanCard](../src/host/ScanCard.tsx) requests an image from [envelopeQrImage.ts](../src/host/envelopeQrImage.ts). |
| [envelopes](../src/envelopes/) | [crypto.ts](../src/envelopes/crypto.ts) owns key preparation, formats and opening. [PhoneEnvelope](../src/envelopes/PhoneEnvelope.tsx) manages lock state. [EnvelopeDetails](../src/envelopes/EnvelopeDetails.tsx) handles overflow. |
| [shared](../src/shared/) | Common header, icons, native dialog wrapper, masked inputs, appearance selection and [privacy events](../src/shared/usePagePrivacy.ts). |
| [sound](../src/sound/) and [assets](../src/assets/) | Bundled art and short audio cues. [effects.ts](../src/sound/effects.ts) owns sound playback and the in-memory preference. |
| [styles](../src/styles/) | Base layout and Night overrides. The shuffle keeps its own [animation CSS](../src/host/shuffle/shuffle.css). |

## Session transitions

```mermaid
stateDiagram-v2
    [*] --> setup
    setup --> joining: Valid entry
    joining --> setup: Commit entry or report failure
    setup --> drawing: Confirm with at least three
    drawing --> setup: Preparation failed
    drawing --> ready: Commit all envelopes
    ready --> ready: Select or mark collected
    ready --> setup: Reset
    joining --> setup: Reset invalidates pending join
    drawing --> setup: Reset invalidates pending draw
```

- **Setup** accepts registration, removal and drawing. The UI uses delete and rejoin for corrections. The session exposes `rename` internally, but the roster offers no edit button. The first successful join locks the password rule through a separate flag, independent of roster size.
- **Joining** prevents duplicate submissions during key preparation. A failed registration returns to setup without adding an entry.
- **Drawing** computes the assignment once and awaits all sealing operations with `Promise.all`. Failure returns to setup with no partial collection screen. A successful commit drops the original hints and prepared key references.
- **Ready** exposes one stable fragment per ID. Repeated calls to `markCollected` for the same ID have no additional effect. All-collected is a view derived from the roster. It is still possible to rescan.
- **Reset** can interrupt any phase. It advances a generation counter, clears records and sealed envelopes, creates a new session ID and restores the default access rule. An operation from the prior generation cannot commit later.

The shuffle timer controls presentation only. The host waits for the game and the visual sequence to finish. The [assignment algorithm](DRAW_LOGIC.md) never reads animation positions or timing.

## State and privacy boundaries

React reads `Session.getSnapshot` via `useSyncExternalStore`. A stable, frozen snapshot contains `phase`, `requiresPasswords`, `canChangePasswords` and a frozen roster of `{ id, name, collected }`. Private session records also contain the normalized comparison key, hint and prepared key material. These fields and the sealed map stay outside the snapshot.

The host handles transient form, dialog and selection state. A hidden or blurred page dismisses an exposed code. A page exit, cached-page restore or disposal clears the game. The phone uses its own operation counter. Locking during decryption invalidates that request, and a result renders only when the page is visible and focused.

The only persistent application setting is the [appearance key](../src/shared/Appearance.tsx). The provider also listens for changes in other tabs of the same origin. Blocked storage leaves a working in-memory choice.

## QR rendering and compatibility

[The image generator](../src/host/envelopeQrImage.ts) creates a QR matrix locally at correction level M with four modules of white margin. A labelled PNG contains an owner header above the square. CSS shows the square during play. If canvas output is unavailable, the generator can provide a labelled SVG. If the URL will not fit in a QR code, the host offers a direct link.

The full versioned format and access properties are in [Security and privacy](../SECURITY.md#envelope-formats). Preserve existing readers when changing the writer. A saved URL may outlive many releases, so routing, compatible decoding and the public base path are all part of the user experience.
