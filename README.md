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

1. Take turns entering a unique name and private envelope password. Use 5–128 characters and remember the phrase. You can also leave a private gift hint for whoever draws your name. To correct a name or replace a forgotten password before drawing, use the trash icon on that person’s ornament and have them join again.
2. Check the public participant list and confirm **Draw names**. A successful draw locks the roster. Everyone gives and receives exactly once, and nobody draws themselves. In a three-person group, knowing your own match lets you deduce the other two.
3. Choose your own name. The laptop shows your name beside your QR code. Scan with your phone camera, or keep a clear photo of the whole code. Select **Done & pass the laptop**. You can collect the same code again while the laptop session stays open.
4. On the phone, check that the envelope is addressed to you and enter your envelope password. **Hide my match**, Escape or leaving the window locks the envelope. Bookmark the complete link, copy it or use the phone’s share sheet to send it to yourself (for example in WhatsApp). Sharing sends the encrypted link. Keep the password separate. A screenshot of the revealed name is a plaintext record.
5. End the session once everyone has their code. Ending, refreshing or leaving clears the laptop. Existing links remain usable with their passwords while the site stays available at this address. There is no revocation, automatic messaging, central backup or password recovery.

## QR links and privacy

- Use a **phone-accessible HTTPS site** for a real gathering. A QR code generated on localhost points back to the scanning device’s localhost. The local preview is suitable for testing in another browser on the laptop. Once hosted, create the draw at the final site address.
- The QR is generated on the laptop with a bundled encoder. Each link includes one encrypted envelope after the URL’s `#`. Browsers keep that fragment out of HTTP requests. Opening the link loads a static page that decrypts locally. Anyone opening a new link can see the envelope owner’s display name. The gift recipient stays encrypted until the owner enters their password. Bookmarks, history, screenshots and messaging apps can retain whatever you choose to save or share.
- Registration creates a P-256 ECDH key pair. A one-time PBKDF2-HMAC-SHA256 derivation (600,000 iterations, independent 16-byte salt) produces an AES-256-GCM key to wrap the private key. The wrap uses a fresh 12-byte IV and authenticates the session and participant UUIDs. The laptop keeps the public key and wrapped private key for the draw.
- The draw uses rejection-sampled Fisher–Yates derangements. For each participant, a fresh ephemeral ECDH key pair and HKDF-SHA256 produce a one-envelope AES-256-GCM key. It encrypts the assigned display name and optional gift hint. Hints are limited to 100 characters to keep the QR scannable. A hint travels inside the encrypted version 3 payload. Envelopes without a hint use version 2. All envelopes commit together. Compact elliptic-curve keys keep even Unicode names practical to scan. The versioned fragment carries the wrapped private key, ephemeral public key, ciphertext and public parameters. Opening it requires the participant’s password. Version 2 authenticates the visible owner label with the ciphertext. Older version 1 links still open with their original password and a generic heading.
- The app uses no database, external QR service, analytics or application storage. The public roster only records whether someone marked their code collected. Someone controlling the laptop or browser could inspect the draw, and someone holding a link can try guessing its password offline. Use a trusted device and a strong phrase. Clearing fields and releasing references are best-effort cleanup.

UI and lifecycle code live in `src/main.tsx` and `src/Envelope.tsx`. The session, assignment and encryption modules are `src/session.ts`, `src/draw.ts` and `src/crypto.ts`. All artwork and runtime dependencies are bundled locally.

## Local verification

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /holiday/
```

With the preview running and Google Chrome installed, run `npm run test:browser` in another terminal. Set `PREVIEW_URL` to test another local address. The browser suite uses an isolated temporary profile and fictional credentials.

The core suite exercises 1,250 draws across sizes 3, 4, 5, 10 and 50, reciprocal pairs, rejection sampling, Unicode inputs, wrong passwords, tampered envelopes, independent keys for identical passwords, failure injection, duplicate submissions and reset during pending operations.

The production Chrome test registers three fictional participants with five-character passwords, decodes the actual displayed QR images with an independent decoder, clears the laptop session, and opens the saved links in a separate phone-sized browser profile. It checks all three assignments, password failure, cancellation, hide and reload, requests and browser storage. It also exercises laptop keyboard navigation, participant removal and lifecycle resets. This is a browser simulation, not a physical camera check.

## GitHub Pages preparation

`npm run build` produces a standalone static site in `dist/`. Vite uses the relative base `./`, so the same output works at a domain root or beneath a repository path. All screens share one URL. The production build was exercised locally at `/holiday/`.

If you prefer an explicit base, use `npm run build -- --base=/YOUR-REPOSITORY/` with the real repository name, or `--base=/` for a root site. For a future deployment, use GitHub Pages' static-artifact process to upload the contents of `dist/` after building. Publishing requires a separate action. This project includes no publishing workflow. [Vite’s GitHub Pages deployment guide](https://vite.dev/guide/static-deploy.html#github-pages)
