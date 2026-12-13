# Contributing to Santa Shuffle

[README](README.md) · [Architecture](docs/ARCHITECTURE.md) · [Tests](docs/TESTING.md) · [Security](SECURITY.md)

## Get started

Use Node.js 24, npm and an installed Google Chrome for the browser suite. Work in a local clone or your own fork.

```sh
git clone https://github.com/deepshooter/Santa-Shuffle.git
cd Santa-Shuffle
npm ci
npm run dev
```

Use the localhost URL printed by Vite. Pick a focused change and create a branch from the current source. For example, `git switch -c docs/clarify-handoff` creates a branch for guide edits. The publishing branch contains built files. Make source changes on a branch based on `main`.

## Report a bug

For routine issues, use the [issue tracker](https://github.com/deepshooter/Santa-Shuffle/issues). For possible vulnerabilities, follow the [private reporting guidance](SECURITY.md#report-a-concern).

A useful report includes the following.

- **Build and environment** — public site or local revision, OS, browser, device, viewport and input method.
- **Starting state** — host or phone, access rule, theme, motion setting, approximate group size and step.
- **Steps** — a short reproduction with invented names. Include whether focus changed, the page reloaded or another tab was opened.
- **Expected and observed behavior** — one sentence each. Include a cropped example only when it helps.

Never attach a real QR code, envelope link, password, hint, match, browser history or network archive. Check the address bar and background tabs before sharing a screenshot.

## Make a change

| If changing… | Start here | Preserve |
| --- | --- | --- |
| Rules or session state | [Game modules](src/game/) and [draw rules](docs/DRAW_LOGIC.md) | Valid assignments, atomic preparation, reset guards, public snapshot boundaries |
| Form, dialog, roster or QR | [Host](src/host/) and [design system](docs/DESIGN_SYSTEM.md) | Keyboard and touch access, undo through cancellation, white QR margin, visible privacy guidance |
| Envelope format or phone behavior | [Envelopes](src/envelopes/) and [security model](SECURITY.md) | Existing saved links, access mode, owner and recipient distinction, relocking |
| Theme, motion or sound | [Shared UI](src/shared/), [styles](src/styles/) and [sound](src/sound/) | Both palettes, reduced motion, separate mute control, theme-only persistence |

Follow the surrounding TypeScript style and strict compiler checks. Keep browser rendering and effects out of the draw functions. Use a regression test for a bug and an example that fails before the fix when practical. Keep secrets out of logs, error text, public snapshots and third-party requests.

## Verify and submit

1. Review `git status --short` and `git diff --check`. Keep generated `dist/`, `node_modules/`, test profiles and personal screenshots out of source commits.
2. For app changes, run `npm test` and `npm run build`. Use the [two-terminal browser instructions](docs/TESTING.md#browser-tests) for end-to-end changes. Check both motion modes and both access rules where relevant.
3. Update the player guide when controls or limits change. Update the architecture and privacy notes for format, state or storage changes. For Markdown edits, follow relative links, inspect diagrams and view images at mobile width.
4. Open a focused pull request against `main`. Describe the issue, the change and what you verified. Call out untested devices, privacy implications and any effect on previously saved envelopes. Use fictional examples for before-and-after images.

Merging source and [publishing to Pages](docs/DEPLOYMENT.md) are separate operations in this repository.
