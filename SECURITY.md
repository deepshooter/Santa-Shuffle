# Security and privacy

[Player guide](docs/USER_GUIDE.md) · [Architecture](docs/ARCHITECTURE.md) · [Report a concern](#report-a-concern)

Santa Shuffle is for a group sharing a **trusted laptop**. The public list identifies everyone in the draw. Any person at the laptop can select any name and obtain its QR code. The app has no account or identity check.

## Choose the access rule

| What someone has | Link-only, default | Password required |
| --- | --- | --- |
| Access to the name list | Can select any code | Can select any code |
| A complete URL or QR image | Can see the owner and reveal the match | Can see the owner on current envelopes. Revealing requires that owner's password. |
| The password alone | No password is used | Still needs the envelope |
| A saved copy after the host ends the session | Still opens | Still requires the original password |

A password helps if a code is seen or forwarded. It cannot protect the draw from someone who controls the device or the code it runs. Choose a unique, memorable phrase. Five characters is the input minimum. A person with a saved envelope can try password guesses offline, with no server to limit attempts.

```mermaid
flowchart TD
    A["Check the name on your envelope"] --> E{"Access rule?"}
    E -->|Link only| F["Tap Reveal my match"]
    E -->|Password| G["Enter your password"]
    G --> F
    F --> H{"Opens?"}
    H -->|Yes| I["Show recipient and hint"]
    H -->|No| J["Stay sealed and offer a retry"]
```

## What goes where

```mermaid
flowchart LR
    Host["Shared browser memory"] -->|One QR or saved link| Phone["Personal browser"]
    Site["HTTPS host"] -->|App files| Host
    Site -->|App files| Phone
    Host -->|Day or Night| Local["Laptop theme"]
    Phone -->|Day or Night| Personal["Phone theme"]
    Phone -->|If saved or shared| Copies["Bookmarks, photos or messages"]
```

| Information | Where it lives | When it clears |
| --- | --- | --- |
| Public names, IDs, collection flags, access rule | Host tab memory | Reset, page exit or reload |
| Gift hints and prepared key material | Private host session records while joining | Removed on deletion or reset. On successful draw, records release these values after sealing. |
| Envelope strings | Host memory and any copies collected | Reset clears the host's list. Owners control saved copies. |
| Registration password and confirmation | Shared laptop form | If validation fails, both fields keep their values masked for correction. They clear when a valid entry starts processing, the window loses focus or the session resets. |
| Envelope password | Personal device | The field clears as soon as you try to reveal the match, even if unlocking fails. Hiding the envelope or leaving the window also clears it. |
| Open match and hint | Phone's current view | Hide, Escape, losing focus, leaving, opening settings or sharing |
| Appearance | `localStorage` key `santa-shuffle.theme` with `day` or `night` | Changed by the user or cleared with browser data |
| Sound setting | Current page memory | Reload restores sound on |

The host receives ordinary requests for the site and its files. The URL fragment after `#` stays in the browser during these requests. App code on that page **can read it**. The app generates QR codes locally, sets a no-referrer policy and has no draw API, analytics integration or remote recovery service.

Browsers, extensions, password managers, synchronized history, screenshots, clipboards and messaging services can keep copies outside the app's control. Masking an input helps with onlookers. It cannot prevent device-level capture. Use headphones if a screen reader might announce private content.

## Envelope formats

The source of truth is [crypto.ts](src/envelopes/crypto.ts). The URL fragment contains a version prefix and unpadded base64url data. Encoding alone provides no secrecy. Current envelopes include the owner's UTF-8 name in readable form, so the receiver can check the label before opening. This label is not proof of identity.

| Version | Owner label | Encrypted content | Access |
| --- | --- | --- | --- |
| v1 | Absent | Recipient | Password, legacy reader only |
| v2 | Present | Recipient | Password |
| v3 | Present | Recipient and gift hint | Password |
| v4 | Present | Recipient and optional gift hint | Complete link, key included |

**Link-only.** Each envelope gets a new random 32-byte AES key and 12-byte nonce. The key travels in the same fragment as the AES-GCM ciphertext. The version and owner are bound as additional authenticated data. A holder of this link has all the material needed to open that envelope. The format provides no independent proof of who sent it.

**Password-protected.** At registration the browser generates a P-256 ECDH pair. PBKDF2-HMAC-SHA-256 with 600,000 iterations and a fresh 16-byte salt derives an AES-256-GCM wrapping key. The browser wraps the private key using a fresh 12-byte IV and the session and participant UUIDs as context. The session can prepare the draw with the public key without retaining the password.

At draw time, a fresh ephemeral ECDH pair and HKDF-SHA-256 derive the content key for each protected envelope. The phone uses the password to unwrap the private key and derive the same content key. The encrypted match uses AES-256-GCM with a fresh 12-byte nonce and a 128-bit tag. The authenticated context binds the owner in v2 and v3 and includes the v3 prefix for hinted matches.

The reader bounds the fragment at 1,800 characters and checks prefix, encoding, lengths and structure before attempting to unlock. A readable owner label does not guarantee the payload will authenticate. A damaged link and a wrong password can produce the same unlock error.

## Limits and safeguards

- If a join fails, finish the entry or clear all fields before passing the laptop. Anyone at the keyboard can use the eye button to show a masked value. Switching windows hides an active QR code and clears registration passwords, but a pending name and masked hint can remain.
- Leaving or refreshing the host page discards the session. The app also resets when the browser restores a cached host page. Backgrounding a phone hides its result and invalidates an unfinished reveal.
- Removing references and clearing byte buffers where practical is best-effort cleanup. JavaScript cannot guarantee erasure of every copy in memory.
- With three people, knowing a single assignment determines the other two. The [draw rules](docs/DRAW_LOGIC.md) allow reciprocal pairs in larger groups.
- There is no expiration, revocation, password reset or server backup. Even a new draw leaves old copies usable while compatible code is served at their address.

## Report a concern

Use the repository's [Security tab](https://github.com/deepshooter/Santa-Shuffle/security) to look for a private reporting option. If it is unavailable, contact the maintainer privately through a verified channel or request a private contact in a public issue without disclosing the vulnerability.

Include the affected source revision, browser and device, expected behavior, actual impact and a minimal reproduction with invented data. Keep real envelope links, QR images, passwords, names and private hints out of reports and logs. No independent security audit is claimed.
