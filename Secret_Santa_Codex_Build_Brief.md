# Secret Santa — Shared-Laptop MVP

## Codex build brief

**Prepared:** 10 December 2026  
**Purpose:** A complete implementation brief for a simple, festive Secret Santa activity in one room, using one shared laptop.  
**Current deliverable:** This planning document. Build and test the app locally when instructed to implement it. Prepare it for GitHub Pages, but do not publish or deploy it without a separate explicit request.

---

## 1. Product goal

Build a cheerful Christmas web app for a group gathered in the same room. Everyone uses the same laptop, one person at a time.

There are two rounds:

1. **Join privately:** Each participant enters their name and chooses a private password for this event.
2. **Reveal privately:** After the group draws names once, each participant returns to the laptop, selects their name, and enters their password to see whom they should buy a gift for.

The organiser can coordinate the activity and see the participant list, but the app provides no way to view everybody’s matches. An organiser who participates follows exactly the same join and reveal flow as everyone else.

The experience should feel like passing around a box of sealed Christmas envelopes. Keep the interface simple, spacious and playful. The technical protection belongs behind the interface.

This brief replaces the earlier ideas involving email, WhatsApp, PDFs, individual links, multiple devices or a database. Retain the earlier festive visual direction; use the temporary, browser-only architecture described here.

## 2. Non-negotiable requirements

| Area | Requirement |
| --- | --- |
| Setting | One room, one shared laptop, one browser tab. |
| Registration | Name, event password and password confirmation. No email or phone number. |
| Draw | One successful draw per session. Each participant gives to exactly one other person and receives from exactly one person. Nobody draws themselves. |
| Reveal | Select your name and unlock only your own assignment with your event password. |
| Organiser access | Public roster and participation progress only. No match list, master password, recovery key or privileged reveal. |
| Data | Temporary browser memory only. No app persistence and no submission of participant data to a server. |
| End of session | Ending, refreshing or navigating away loses the session. There is no recovery or backup. |
| Hosting | A static frontend compatible with GitHub Pages. |
| Visual direction | Forest green, warm red, gold and cream; Christmas gifts, ribbons and envelopes; elegant and playful. |
| Scope | Build locally when implementation is requested. No deployment as part of this brief. |

**“One-time” means one temporary game session.** A participant may unlock the same assignment again while that session remains open. Reopening never changes their recipient.

## 3. Privacy promise and its boundary

### What the app should protect

The normal app interface must never expose the complete assignment list. Another participant or the organiser cannot simply select someone’s name and see their result without that person’s event password.

Use real encryption for the assignments and password-protected private keys. A password form in front of a plaintext JavaScript object is insufficient.

Do not persist participant details, passwords, keys or matches in application storage. Do not send them to analytics, logging services, APIs or the hosting provider. The browser must temporarily process passwords and assignments in memory to perform registration, drawing and revealing.

### What this version cannot promise

A person who controls the laptop, browser or website code could modify the program, capture typed passwords, or inspect the draw while it runs. This design does not provide a cryptographic guarantee against a malicious device operator. It also cannot prevent someone watching the screen, taking a screenshot, guessing a weak password, or participants sharing their results.

JavaScript cannot guarantee secure erasure from browser memory, operating-system memory or browser extensions. Releasing references and clearing fields is best-effort cleanup. Do not describe this as “zero knowledge,” “unhackable” or “guaranteed invisible even to the laptop owner.”

The intended setting is a trusted shared laptop and people who respect each other’s private turn. The app gives the organiser no special access through its own interface.

Use a concise privacy explanation in the UI, with further detail available in an accessible “How privacy works” disclosure:

> Your match is locked with your event password. This app keeps the session only in temporary browser memory and does not upload participant details. Use a trusted laptop and view your result privately.

The application’s data promise does not describe the hosting provider’s ordinary access logs. GitHub Pages serves the site files; keep participant data out of all requests and URLs. See [GitHub Pages documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

## 4. Exact user journey

### Screen 1 — Add participants

Open on a welcoming desktop layout with a festive illustration and headline on the left, and a white registration card on the right.

**Headline:** “A little mystery. A lot of joy.”  
**Supporting copy:** “Gather around, join one at a time, and keep your Christmas match a surprise.”

Registration form:

- **Your name**
- **Event password**
- **Confirm event password**
- Primary button: **Join the draw**

Password helper text:

> Choose a password just for this game. A few memorable words work well. Don’t reuse your email or work password. Remember it: there is no password recovery.

The participant types privately. Password fields are masked by default. Any visibility toggle must return to masked after submission, clearing or handoff.

On submission, show a short busy state while preparing the participant’s encrypted key. Add them only after the operation succeeds. Then clear the form, remove all password references the app retains, and show a simple confirmation such as “You’re in, Avinash. Please pass the laptop.”

The public roster shows names, coloured initials and the participant count. It must never contain passwords, recipient names or cryptographic internals.

Before drawing, participants can correct a display name or remove an entry. A correction must preserve the participant’s unique ID and remain unique within the roster. Removing an entry discards its in-memory key material. A forgotten password before the draw is handled by removing that entry and joining again.

When everybody has joined, the person coordinating selects **Draw names**. Show a compact confirmation of the final participant count and the fact that the roster will be locked. Do not require an organiser account or organiser password.

### Screen 2 — Draw names

Lock the roster and disable duplicate actions while the draw is running. Show a restrained festive animation and “Preparing your surprises…”

Create the complete assignment and encrypt every result before making any result available. A successful draw displays only:

> The surprises are ready. Come to the laptop one at a time to reveal yours.

There is no reveal-all button, downloadable pairing list, preview of assignments or “organiser copy.”

Once the draw succeeds, the roster cannot change and the same session cannot be redrawn. If preparation fails before completion, discard partial results and return to a retryable state without exposing any result.

### Screen 3 — Private reveal

Show a neutral selection screen with the participant names and a clear **Choose your name** label. A small “Viewed” indicator may show progress; it must never reveal who someone drew.

After choosing a name, display that name prominently above the masked password field. The primary action is **Reveal my match**. Include **Back** to clear the form and return to the neutral screen.

On successful unlock, open a festive envelope and show one result:

> Avinash, you’re buying a gift for…  
> **[Recipient name]**  
> Keep it a surprise!

Use a large, immediately visible **Hide & pass the laptop** button. The Escape key performs the same action. Hiding must remove the recipient from the rendered content and accessibility tree, clear the password and decrypted values, and return to the neutral selection screen.

The app should also hide an open result when the page loses focus or becomes hidden. Returning to the page must not automatically reopen it. See the lifecycle requirements below.

Wrong password message:

> Couldn’t unlock this match. Check your name and event password, then try again.

Do not reveal intermediate cryptographic errors or distinguish a wrong password from a damaged encrypted result in user-facing copy.

### End the activity

Provide a secondary **End session** action on the neutral screen. Confirm:

> End this session? All names and encrypted matches will be removed from this page. They cannot be recovered.

After confirmation, invalidate pending work, clear the session’s application state and show an empty start screen with a short completion notice. Do not automatically end the session when everyone has viewed their match; someone may need to check theirs again.

## 5. Input rules and draw rules

These are implementation defaults for this MVP, not additional setup options the group must configure.

| Item | Default |
| --- | --- |
| Group size | 4–50 participants. Disable drawing below 4. |
| Display name | 1–60 Unicode code points after trimming and collapsing unnecessary whitespace. Render as plain text. |
| Duplicate names | Compare a separately normalised, case-insensitive key. Ask people with identical names to add an initial or surname. Preserve a friendly display form. |
| Participant ID | A random UUID, independent of name and roster position. |
| Event password | 10–128 Unicode code points. Allow spaces and Unicode. Recommend a memorable phrase; do not require a mixture of character categories. |
| Password handling | Preserve exactly what the person entered. Do not trim, case-fold or normalise it. Confirmation must match exactly. |
| Reveal retries | Allow correction and retry. Disable concurrent submissions. A temporary UI delay may discourage rapid guessing, but is not a security boundary. |
| Password recovery | None. After drawing, the app cannot recover or reset an individual’s password. |
| Self-assignment | Never allowed. |
| Reciprocal pairs | Allowed. Do not add a “no mutual pairs” rule in this MVP. |
| Exclusions | None. No couples, teams, previous-year exclusions or custom rules. |

Four is the minimum because, with only three participants and no self-assignment, knowing your own result determines the whole assignment. Four or more avoids that automatic three-person inference, but cannot prevent deductions from shared information or collusion.

If a password is forgotten after drawing, explain that the locked result cannot be recovered. The group can choose to end the entire activity and begin a new session, understanding that any previously revealed assignments belong to the discarded draw. Do not offer a hidden recovery mechanism.

## 6. Visual design brief

### Mood

Recreate the earlier colourful, playful Christmas feeling with a polished, calm layout. Use warm paper-like backgrounds, forest-green buttons, muted-red highlights and gold accents. Keep ample space around the form and reveal card.

The design should feel like thoughtfully illustrated Christmas stationery: wrapped presents, a ribbon, a wax-sealed envelope and a few small stars. Avoid visual clutter, autoplay music, busy snowfall, neon colours or a generic administration dashboard.

### Colour tokens

| Token | Hex | Use |
| --- | --- | --- |
| Ink | `#203C31` | Main text and headings |
| Forest green | `#224D3D` | Primary buttons, brand and gift illustration |
| Muted red | `#B95745` | Festive highlights and italic headline accent |
| Warm gold | `#DBBB7C` | Ribbons, small stars and decorative details |
| Paper | `#FAFBF7` | Page background |
| White | `#FFFFFF` | Form and result cards |
| Muted text | `#6D766F` | Secondary copy, subject to contrast checks |
| Border | `#E3E8DE` | Dividers and gentle card outlines |
| Envelope paper | `#F9F4E8` | Reveal envelope |
| Envelope edge | `#EDE3C8` | Envelope outline |
| Wax seal | `#B95E4B` | Envelope seal |

Use pale sage, peach, lilac, blue and gold for participant initial badges. Suggested backgrounds: `#EDF1E5`, `#F7E9E1`, `#EEEAF7`, `#E8EEF2`, `#F5EFD8`. Keep their text dark enough to read.

Gold and other pale colours are decorative accents, not body text on a light background. Adjust foreground shades where necessary to meet contrast requirements.

### Typography and components

- Use a local serif stack such as Georgia for the brand and large headings, with an Arial/Helvetica/system sans-serif stack for forms and body copy. No remote font request is necessary.
- Set the hero headline around 44–66 px on laptops, responsive to available width. Make “A lot of joy.” italic and muted red. Body copy should generally be at least 16 px.
- Use rounded white cards, approximately 20 px corner radii, subtle borders and soft shadows.
- Add a thin diagonal green-and-red ribbon across the top of the main card. Reuse it as a small brand detail, not on every element.
- Use local SVG or CSS illustrations for presents, foliage, stars and the envelope. Decorative graphics should not enter the accessibility tree.
- An envelope-opening transition and a brief burst of confetti may celebrate an individual reveal. Respect `prefers-reduced-motion`; the result must be usable without animation.
- Keep the recipient name large and legible. Long names must wrap without breaking the card.

### Layout and accessibility

Design primarily for **1366 × 768** and **1440 × 900** laptop viewports, while remaining usable at **1280 × 720**, browser zoom and narrower widths. Registration can use two columns; the private reveal should use one centred card.

Support keyboard operation, visible focus, labelled fields, understandable errors and focus restoration after dialogs. Do not rely on colour alone for status. Never put a recipient into a page title, notification, tooltip, URL or hidden accessibility announcement. Avoid automatically speaking the recipient through a live region; a person using a screen reader should use a private audio output and encounter the visible result through normal navigation.

## 7. Technical architecture

Use **Vite + React + TypeScript**, ordinary CSS and the browser’s **Web Crypto API**. Keep dependencies small. Use a single URL with in-memory screen state; a router is unnecessary.

GitHub Pages hosts static HTML, CSS and JavaScript. It does not need to participate in registration, drawing or revealing. See [GitHub Pages overview](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages).

Application state must live only in the running page. Keep cryptographic records in a small in-memory session module or carefully scoped refs. Keep view state minimal. Avoid putting passwords, unlocked private keys or complete plaintext assignments into React state, debug stores or developer-tool integrations.

Do not use:

- A backend, database, API endpoint, server function or server-side rendering.
- `localStorage`, `sessionStorage`, IndexedDB, cookies or persistent state middleware for any game data.
- Service workers, offline caches or saved session snapshots in this MVP.
- Analytics, session replay, remote error reporting or runtime third-party scripts.
- Email, phone numbers, WhatsApp, PDFs, file export, clipboard sharing, QR codes or participant links.
- Accounts, an organiser dashboard, wish lists, gift budgets, dates or extra game configuration.

Bundle assets locally. The production app should make no application-initiated network requests after its static assets have loaded. Development tooling may use its normal local development connection. Never include participant data in query strings, fragments, request bodies, resource names or console logs.

Treat names as untrusted text. Render them through normal React escaping; do not use HTML injection or interpret markup in names.

## 8. In-memory data model

Keep one random session ID and a session generation counter. A participant record can contain:

| Field | Purpose |
| --- | --- |
| `id` | Random participant UUID |
| `displayName` / `nameKey` | Display and duplicate detection |
| `publicKey` | Encrypt this participant’s result during the draw; may be released afterward |
| `wrappedPrivateKey` | Password-encrypted private key bytes |
| `salt`, `iv`, `kdfIterations`, `cryptoVersion` | Parameters required to unlock the wrapped key |
| `encryptedRecipientId` | Encrypted UUID of the participant’s recipient, created during drawing |
| `hasViewed` | Optional public progress flag |

Do not retain raw passwords, a password verifier, a common decryption key, unwrapped private keys, or a persistent plaintext giver-to-recipient map.

The currently displayed recipient is a temporary exception: the name must exist while the participant is viewing it. Keep it out of longer-lived session records and clear it when hiding or ending.

Suggested internal phases are `setup`, `drawing`, `ready`, `unlocking` and `revealed`. They are implementation states, not five separate product pages. End-session returns to an empty setup state.

## 9. Cryptographic implementation

This is a proposed browser implementation for the privacy scope in section 3. It is not a claim of an independently audited cryptographic protocol. Use the platform primitives; do not invent a cipher.

### Why a key pair per participant

The app needs to encrypt someone’s assignment later, after their registration password has been cleared. A public key lets it do that. The private key remains encrypted with that participant’s event password until their reveal turn.

Keeping a decrypted shared key or a plaintext password until the draw would undermine this design.

### Registration

1. Validate the name, password and confirmation. Allocate a participant UUID.
2. Generate an **RSA-OAEP** key pair with **SHA-256**, a **2048-bit modulus** and public exponent **65537**. The private key is initially extractable only so it can be wrapped.
3. Generate a fresh **16-byte salt** and **12-byte IV** using `crypto.getRandomValues`.
4. Import the password bytes as temporary PBKDF2 input. Derive a **nonextractable AES-256-GCM key** using **PBKDF2-HMAC-SHA256** with **600,000 iterations**.
5. Wrap the private key using `crypto.subtle.wrapKey("pkcs8", ...)`, AES-GCM and a **128-bit authentication tag**. Bind the session and participant IDs as additional authenticated data using an unambiguous, versioned encoding.
6. Commit only the public key, wrapped private key and required parameters to the in-memory participant record.
7. Clear password fields and release references to password strings, password-derived keys and the unwrapped private key. Overwrite mutable temporary byte buffers where practical.

Use `wrapKey`/`unwrapKey` rather than manually exporting private-key bytes when possible. Web Crypto documents password-derived wrapping and private-key export requirements in [wrapKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/wrapKey), [deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey) and [generateKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey).

The 600,000-iteration starting point follows the PBKDF2-HMAC-SHA256 work-factor guidance in the [OWASP Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html), checked on 10 December 2026. That guidance concerns password hashing; it does not certify this whole application design. Benchmark responsiveness on the intended laptop, show a busy state, and never fall back to retaining plaintext secrets. A slow derivation does not make a weak password safe against offline guessing.

### Drawing

Freeze the roster before drawing. Shuffle a copy of its IDs using Fisher–Yates with cryptographically random, unbiased integer selection. For `randomBelow(n)`, use rejection sampling over `crypto.getRandomValues`; do not use `Math.random()` or biased modulo reduction.

Reject the entire candidate permutation if any participant is assigned to themselves, then shuffle again from a fresh copy. This gives a uniform choice among valid derangements when the underlying shuffle is uniform. A generous bound such as 1,000 attempts may return a retryable error rather than use a biased fallback. Do not shuffle and simply assign everyone to the next person: that restricts the possible assignments to one cycle.

For each giver, encrypt **only the recipient’s 36-byte UUID string** with that giver’s RSA public key. Do not encrypt a full name or arbitrary JSON directly with RSA-OAEP, because its payload size is limited. Use a versioned OAEP label bound to the session ID and giver ID, and use the identical label when decrypting. The public roster already maps IDs to display names.

Collect encrypted outputs temporarily. Commit them all together only after every encryption succeeds. Immediately release the plaintext pairing arrays and temporary references. Never render, log or cache the complete plaintext assignment. On any failure, discard partial outputs; nothing is ready to reveal until the whole draw commits.

RSA-OAEP is supported by the browser’s [SubtleCrypto.encrypt API](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt).

### Revealing

1. Identify the selected participant’s in-memory record.
2. Derive the same AES key from the entered password and stored parameters.
3. Unwrap the private key as **nonextractable**, with only the decryption usage required.
4. Decrypt that participant’s encrypted recipient ID with the matching OAEP label.
5. Validate that the result is a recognised participant UUID and is not the giver’s own ID. Resolve its display name from the roster and display only this result.
6. Clear the password and release temporary keys and decrypted buffers. Keep the recipient display only until Hide, loss of focus or end-session.

A failed unwrap or invalid result produces the generic unlock error. There is no recovery key, plaintext fallback or password reset after drawing.

## 10. Session lifecycle and asynchronous work

Implement these behaviours as part of privacy, not as visual polish:

- **Hide / Escape:** Immediately obscure and remove the visible recipient, clear password inputs and temporary result state, invalidate any pending reveal, and return to the neutral screen.
- **Window blur / hidden tab:** Hide any result and clear active password fields. Invalidate a pending unlock so it cannot reveal after focus has left. Returning requires another password entry.
- **Navigation / refresh:** Begin with an empty session on a new page load. On `pagehide`, use the same session-reset routine as End session, incrementing the session generation counter before clearing records and sensitive references. If a page returns through the back-forward cache, run that reset again on `pageshow` when `event.persisted` is true. Pending registration, draw or reveal work must not restore cleared state. The Back button must not resurrect a result or session.
- **End session:** Increment a session generation counter before clearing records. Every pending registration, draw and reveal must check its captured generation after awaited work and before committing any state.
- **Late results:** A stale crypto promise must never add a participant after reset, repopulate a cleared session, or display a recipient after Hide. Use an additional reveal-operation token for cancelled unlocks.
- **Registration handoff:** Clear both password fields, local form values and visibility toggles after success. Only one submission may be active.

A synchronous visual privacy shield can obscure the result immediately while state cleanup occurs. It must also prevent the old recipient from remaining accessible in the DOM or accessibility tree.

Show a persistent, unobtrusive reminder: **“Keep this tab open until everyone has checked their match. Refreshing ends the session.”** A browser exit warning may help, but browsers do not guarantee it will appear. Do not depend on it for correctness.

Use password-field autocomplete hints appropriate to a temporary event password and avoid account-like save prompts where possible. Browsers and password managers may override hints; do not promise that the site controls their behaviour. Recommend an event-only password and a trusted laptop.

If Web Crypto or the required secure context is unavailable, show a clear unsupported-environment message. Test through HTTPS or the local development server, not by assuming a double-clicked `file://` page will work. Do not add an insecure fallback. See [Web Crypto deriveKey requirements](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey).

## 11. GitHub Pages preparation

Create a normal static build with `npm run build`; the expected Vite output is `dist/`. Provide `npm run dev` and `npm run preview` instructions in the README.

Make asset paths compatible with both a root site and a repository project site. A project at `https://USERNAME.github.io/REPOSITORY/` normally needs the Vite base path `/REPOSITORY/`; a root site uses `/`. Document how to configure the actual repository name rather than hardcoding an invented one.

Use screen state on the same page so GitHub Pages does not need server route rewrites. Keep all assets bundled with the build.

The README should describe a later deployment using GitHub Pages and link to the [official Vite static deployment guide](https://vite.dev/guide/static-deploy.html). At this stage, prepare and verify the build only. Do not create a live deployment, modify an existing published site, enable Pages or push a publishing workflow. If a deployment workflow is supplied as a file for future use, make it manual-only and clearly explain how to invoke it later.

## 12. Verification and acceptance criteria

Use meaningful tests for the draw, cryptographic flow and session lifecycle. Avoid spending effort on tests that simply mirror CSS or implementation details.

### Functional and cryptographic checks

- With 4, 5, 10 and 50 participants, every successful draw assigns exactly one distinct recipient to each giver, covers every participant exactly once as a recipient, and contains no self-assignment. Repeat across many generated draws.
- Validate the shuffle and derangement logic by inspection and targeted tests; do not claim that a small statistical sample proves randomness.
- Correct passwords unlock the intended result. Wrong passwords and another participant’s password fail when the participants use different passwords. Altered ciphertext or mismatched labels fail safely.
- Same-password participants still receive independent salts and key pairs. The UI should encourage private, event-only phrases without attempting to compare passwords.
- Registration is committed only after wrapping succeeds. Drawing commits all assignments together. Inject failures to verify no partial successful state is exposed.
- Double-clicking Join, Draw or Reveal does not create duplicate records, duplicate draws or overlapping unlocks.
- A participant can reopen their own result during the same session and always sees the same recipient.
- Names are normalised for duplicate checks, Unicode names work, long names wrap, and HTML-looking input displays literally.

### Privacy and lifecycle checks

- The organiser has no privileged access. No screen, export, debug log or hidden DOM element exposes the full matching list.
- Hide and Escape remove the recipient from both visual content and the accessibility tree.
- Backgrounding or blurring the page locks it. Returning does not reopen a result.
- Hide during a pending unlock cannot reveal later. Ending during registration, drawing or unlocking cannot repopulate the session.
- Refresh and a back-forward-cache restoration start empty. Ending clears the app’s session records and permits a clean new session.
- Inspect production network activity and browser storage: participant details and secrets never enter requests, URLs, application persistence or logs. Ordinary static asset caching is distinct from storing game state.
- Password inputs clear after handoff and failed/cancelled operations as appropriate. The app never creates a recovery copy.

### UI and build checks

- Verify the full laptop flow with at least four fictional participants and distinct test passwords. Never put real participant details in committed fixtures or screenshots.
- Check the target laptop sizes, keyboard-only use, visible focus, readable contrast, long names and reduced motion.
- Verify the neutral handoff screen reveals no prior recipient, including during transitions.
- Build successfully and preview the production output. Check a non-root base path to catch broken GitHub Pages assets.
- Confirm that the build contains no backend dependency, required remote service, embedded credential, persistence layer or automatic publishing action.

## 13. Expected implementation deliverables

When Codex is asked to implement this brief, produce:

1. The complete static app source and local festive assets.
2. A readable separation between UI, in-memory session management, random assignment and cryptographic helpers.
3. Focused automated tests for the core behaviours above, plus a short record of browser checks.
4. A README explaining local setup, build commands, the two-round laptop flow, the privacy boundary, session loss, and future GitHub Pages configuration.
5. A production build that works locally and is ready for later deployment.

If an earlier Secret Santa project is available, reuse suitable colours, illustrations and component styling. Remove incompatible backend, database, persistent-state, messaging and organiser-access code. This document must also be sufficient to build from a new empty project.

Do not build optional features from the earlier discussion. Do not make publication part of completion. Do not call the app fully private against a person controlling the device.

## 14. Prompt to give Codex

Copy this document into the project and use:

```text
Read Secret_Santa_Codex_Build_Brief.md and implement the app described in it.

Build a simple Secret Santa experience for people in one room using one shared
laptop. They join with a name and private event password, draw names once, then
return individually to unlock their own recipient and hide the result before
passing the laptop.

Follow the specified forest-green, warm-red, gold and cream Christmas design,
with playful gifts, ribbons and an envelope reveal. Keep the interface simple.

Use Vite, React, TypeScript, local assets and browser Web Crypto. Keep all game
state in temporary page memory. Implement the actual per-participant encryption
and lifecycle protections in the brief. Provide no organiser match view, recovery
key, backend, database, email, WhatsApp, persistent storage or sharing links.

Build and test locally. Include the README and meaningful tests. Make the static
build compatible with a GitHub Pages repository base path, but do not publish,
deploy, enable Pages or modify any existing live website.

Use the brief's implementation defaults for routine choices. If the project has
an existing festive UI, preserve its suitable visual elements while replacing
any architecture that conflicts with the brief. Report completed work, checks
performed and any remaining limitations accurately.
```

## 15. Technical references

These references support platform capabilities and implementation choices. They do not imply that the proposed app has already been implemented, tested or independently audited.

- [GitHub Pages: what it is and how static hosting works](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages)
- [Vite: deploying a static site, including GitHub Pages base paths](https://vite.dev/guide/static-deploy.html)
- [MDN: SubtleCrypto.generateKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/generateKey)
- [MDN: SubtleCrypto.deriveKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey)
- [MDN: SubtleCrypto.wrapKey](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/wrapKey)
- [MDN: SubtleCrypto.encrypt](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/encrypt)
- [OWASP: Password Storage Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)

---

**MVP success:** A group can complete the activity on one laptop, enjoy a festive reveal, and leave without the app having saved or uploaded their game data. Each result requires the corresponding participant’s event password; the organiser has no special reveal capability.
