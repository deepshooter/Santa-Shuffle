# Santa Shuffle

A Christmas Secret Santa draw for 3–50 people sharing one trusted laptop. Participants collect a QR code on the laptop and reveal their recipient privately on their phone.

## Run locally

Use Node.js 24 LTS and npm. From this directory, run:

```sh
npm ci
npm run dev
```

Open the localhost address Vite prints. Production uses HTTPS for Web Crypto. For a local production preview:

```sh
npm run build
npm run preview
```

## Pass the laptop

1. Before anyone joins, open **Settings** beside **How to play** to choose **Require envelope passwords** for the session. It starts off. Leave it off to let each person reveal with their link alone, or turn it on so everyone chooses their own 5–128 character password. The first successful join locks the choice, even if everyone is later removed. Take turns entering a unique name and optional gift hint. To correct an entry before drawing, delete that person’s ornament and have them join again.
2. Check the public participant list and confirm **Draw names**. A successful draw locks the roster. Everyone gives and receives exactly once, and nobody draws themselves. In a three-person group, knowing your own match lets you deduce the other two.
3. Choose your own name. The laptop shows your name beside your QR code. Scan with your phone camera, or use the browser’s image menu to save or share the code. The full image is a Santa Shuffle card labeled with your name. Select **Done & pass the laptop**. You can collect the same code again while the laptop session stays open.
4. On the phone, check the name on the envelope. Enter your own password if the session requires one, then tap **Reveal my match**. **Hide my match**, Escape or leaving the window hides the result. Bookmark the complete link or send it to yourself using the share sheet. Anyone with a link-only envelope can reveal its match. For a protected envelope, keep the password separate.
5. End the session once everyone has their code. Ending, refreshing or leaving clears the laptop. A new session starts with passwords off. Saved links keep their original access mode and still work while the site is available at the same address.

**Settings → Sound effects** controls the current tab on the laptop or phone. Sound starts on each time the page loads and can be changed throughout the draw. Reduced-motion mode uses a short paper sound for the shuffle.

**Settings → Appearance** switches the whole app between Day and evergreen Night. Your first visit starts in Day. The browser remembers your last selection when you refresh or reopen the app, including saved envelope links. Each browser can choose its own appearance.

## QR links and privacy

- Use a **phone-accessible HTTPS site** for a real gathering. A QR code generated on localhost points back to the scanning device’s localhost. The local preview is suitable for testing in another browser on the laptop. Once hosted, create the draw at the final site address.
- The laptop generates each QR code locally. The fragment following the URL’s `#` carries one encrypted envelope and stays out of HTTP requests. The opening screen shows the owner’s name. The recipient and their optional hint appear after reveal. Bookmarks, history, screenshots and messaging apps can retain whatever you save or share.
- **Link-only envelopes (version 4)** carry a fresh random 256-bit AES-GCM key, IV and ciphertext together in the fragment. Possession of the complete link grants access to that envelope. Each match has an independent key.
- **Password-protected envelopes** use a P-256 ECDH key pair generated at registration. PBKDF2-HMAC-SHA256 (600,000 iterations and an independent 16-byte salt) derives an AES-256-GCM wrapping key from each password. At draw time, ephemeral ECDH and HKDF-SHA256 derive the key that encrypts the recipient and optional hint. Version 2 carries a name, version 3 adds a hint. Previously saved versions 1–3 still require their original passwords.
- Both modes use the same rejection-sampled Fisher–Yates derangement and commit every envelope together. Gift hints can contain up to 100 characters.
- The app saves only your appearance choice (`day` or `night`) in local storage. The laptop keeps the draw and its password setting in memory. The app uses no database, external QR service or analytics. The public roster records whether someone marked their code collected. Someone controlling the laptop or browser could inspect the draw, and someone holding a link can try guessing its password offline. Use a trusted device and a strong phrase. Clearing fields and releasing references are best-effort cleanup.

## Source layout

| Module | Responsibility |
| --- | --- |
| `src/main.tsx` | Starts React, checks browser support and selects the host or phone screen from the URL fragment. |
| `src/game/` | Owns participant validation, password policy, draw rules and the in-memory session. The session publishes a read-only snapshot containing the phase, settings and public roster. |
| `src/host/` | Runs the shared-laptop flow. Registration, dialogs, handoff and QR display have separate components. The draw illustration, timing and animation styles live in `host/shuffle/`. |
| `src/envelopes/` | Encodes and opens portable envelopes, builds their links and renders the phone reveal. A saved envelope can open independently of its original host session. |
| `src/sound/` | Plays short cues from a bundled stereo recording and keeps the sound preference in memory. |
| `src/shared/` | Holds the shared header, icons and browser privacy lifecycle. The host clears the session on navigation. The phone hides the result and invalidates pending reveals. |
| `src/assets/` and `src/styles/` | Contain bundled artwork and site-wide styles. |

Make rule changes in the game module and exercise them through its public API in `tests/core.test.ts`. The host subscribes to the session through React’s `useSyncExternalStore`. Private keys, gift hints and envelope contents stay outside its public snapshot. Keep existing envelope versions readable when changing the format and exercise the laptop-to-phone flow in `tests/browser.mjs`.

## Local verification

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /holiday/
```

With the preview running and Google Chrome installed, run `npm run test:browser` in another terminal. Set `PREVIEW_URL` to test another local address. The browser suite uses an isolated temporary profile and fictional credentials.

The core suite runs 250 draws per group size, with a separate test for every size from 3 through 15 and for the 50-player limit. Each test checks that every player gives and receives once and draws someone else. Other tests cover reciprocal pairs, rejection sampling, Unicode inputs, wrong passwords, tampered envelopes, independent keys for identical passwords, failure injection, duplicate submissions and reset during pending operations.

The production Chrome test runs both session modes in Day and Night, decodes screenshots of the displayed QR codes, clears the laptop session and opens the saved links in a separate phone-sized browser profile. It checks appearance changes, the password toggle lock and reset, all three assignments, optional hints, password failures, hide and reload, network requests and browser storage. It also exercises keyboard navigation and participant removal. Phone checks use touch emulation.

## GitHub Pages preparation

`npm run build` produces a standalone static site in `dist/`. Vite uses the relative base `./`, so the same output works at a domain root or beneath a repository path. All screens share one URL. The production build was exercised locally at `/holiday/`.

If you prefer an explicit base, use `npm run build -- --base=/YOUR-REPOSITORY/` with the real repository name, or `--base=/` for a root site. For a future deployment, use GitHub Pages' static-artifact process to upload the contents of `dist/` after building. Publishing requires a separate action. This project includes no publishing workflow. [Vite’s GitHub Pages deployment guide](https://vite.dev/guide/static-deploy.html#github-pages)
