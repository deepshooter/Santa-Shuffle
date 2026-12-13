# Testing Santa Shuffle

[README](../README.md) · [Draw rules](DRAW_LOGIC.md) · [Release checklist](DEPLOYMENT.md#verify-a-release)

Use fictional names, hints and passwords throughout. Do not attach a real QR image, complete envelope link or private match to a test report.

## Verification record

### Production

On **13 December 2026**, the [GitHub Pages deployment](https://github.com/deepshooter/Santa-Shuffle/actions/runs/49051018747) succeeded. The live HTML, JavaScript and CSS matched the local build byte for byte. Two three-person draws covered Day with link-only access and Night with individual passwords. All six QR codes and their exported images decoded correctly. After each host session ended, the saved links reopened in Chrome with phone emulation and showed the expected recipients and gift hints.

The [release record](../CHANGELOG.md#publication-status) identifies the source and publishing commits. The [README badge](../README.md) tracks the latest Pages deployment.

### Local checks

Local checks on **13 December 2026** against application source [`5784874`](https://github.com/deepshooter/Santa-Shuffle/commit/578487459d119a1419ab465478458a3ff6f8e92e) passed. The source revision used for deployment, [`8d77d83`](https://github.com/deepshooter/Santa-Shuffle/commit/8d77d83cb28d3c6cae769b8fa4ec030f19f22ae1), added documentation only.

| Check | Observed result |
| --- | --- |
| TypeScript and Vite production build | Passed |
| Node core suite | 26 passed, including 3,500 randomized draws across 14 size cases |
| Chrome against the production preview, reduced motion | Passed in both themes and both password modes |
| Chrome against the same preview, full motion | Passed in both themes and both password modes |

The checks used installed dependencies and the underlying Node, TypeScript and Vite commands. The npm scripts below are the normal way to reproduce them. The phone checks used Chrome touch emulation. Physical cameras, iOS Safari, Android share sheets and audible sound quality still need hands-on checks for a release.

## Prerequisites

Use Node.js 24, npm and an installed Google Chrome. The browser suite uses `playwright-core` and opens the installed browser channel. From the repository root, run `npm ci` once and again when the lockfile changes.

## Core tests

```sh
npm test
```

To isolate the three-player case, use the Node test runner directly. Change `3` to any individually covered size.

```sh
node --experimental-strip-types --test --test-name-pattern="^3 players " tests/core.test.ts
```

[core.test.ts](../tests/core.test.ts) exercises the modules directly.

| Area | Coverage |
| --- | --- |
| Assignment | Separate tests for 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15 and 50 players. Every draw checks one gift each way and no self-match. |
| Randomness | Rejection of incomplete high-end buckets, bounded retries and reciprocal pairs |
| Registration | Duplicate and invisible names, Unicode normalization, password limits, roster capacity, edits, locking and public snapshots |
| Envelopes | Legacy links, protected and link-only payloads, hints, wrong passwords, damaged data, modified labels and independent keys |
| Concurrency | Duplicate submissions, injected key and sealing failures, retry, and reset during a pending join or draw |

## Browser tests

Build first. In terminal one, start the preview and leave it running.

```sh
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /holiday/
```

Check [the preview](http://127.0.0.1:4173/holiday/). In terminal two, run both modes from the repository root.

```sh
npm run test:browser
TEST_DRAW_MOTION=full npm run test:browser
```

The inline environment variable syntax above is for sh, bash or zsh. In PowerShell, set `$env:TEST_DRAW_MOTION = "full"` before running `npm run test:browser`. Use `Remove-Item Env:TEST_DRAW_MOTION` to restore the default.

[The browser suite](../tests/browser.mjs) uses isolated browser contexts and a temporary profile for persistence checks. It decodes QR pixels using jsQR, opens saved envelopes separately from the host and checks actual recipient names and hints. This catches cases where an image looks plausible but carries the wrong data.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PREVIEW_URL` | `http://127.0.0.1:4173/holiday/` | Point to another local production preview, including its trailing slash. |
| `CHROME_CHANNEL` | `chrome` | Select an installed Chromium-family channel supported by Playwright. |
| `TEST_DRAW_MOTION` | Reduced motion | Set to `full` for animation and sound timing checks. |
| `SCREENSHOT_PATH` | Unset | Optionally save a home-screen capture. Later flow runs can overwrite the same file. |

Each motion run exercises Day and Night with each access rule. Additional checks cover the first visit and browser restart, exact 500 ms gift-hint peek, long phone content, keyboard and touch interaction, dialog focus, search, full registration, QR image export and fallbacks, privacy events, network requests and storage. Sound assertions observe playback calls. Listen separately when evaluating a new clip.

## Manual checks before publishing

Use a disposable group and include the devices your gathering will use. Record browser, OS, viewport, source revision and outcome. Mark untested combinations explicitly.

- [ ] Open a fresh browser. Verify Day, sound on and passwords off. Select Night, reopen and check that the theme alone persists.
- [ ] Enable passwords. Try a mismatch, join successfully, remove everyone and confirm that changing the access rule still requires a fresh session.
- [ ] Try a long name, a non-Latin name and a masked hint. Navigate with the keyboard, zoom the page and delete an ornament after scrolling down. Confirm the dialog stays visible and focus returns to a sensible place.
- [ ] In separate draws of 11 and 12, verify that search first appears at 12. Check that **Back to names** restores the filter and **Done & pass the laptop** clears it.
- [ ] Draw on a phone-reachable HTTPS site. Scan with a real camera. Save the image through the browser menu, check its owner label and scan the saved image from another display.
- [ ] Try a phone with a short screen and the keyboard visible. Check long hints, scrolling, hide and reveal, app switching, password retry, sharing to a private destination and reopening from a bookmark.
- [ ] Turn sound off, then on. Repeat with reduced motion, a screen reader and keyboard-only navigation. Confirm that every important state is understandable without sound or animation.
- [ ] Collect the last envelope, rescan one, then end the session. Confirm that the host is empty while the saved phone link still opens. Repeat with link-only access.

## If a test fails

| Symptom | Check first |
| --- | --- |
| Connection refused or wrong page | Keep the preview running, check the port and match the base path and trailing slash to `PREVIEW_URL`. |
| Chrome executable missing | Install Chrome or point `CHROME_CHANNEL` at a supported installed channel. |
| Source change missing from preview | Rebuild `dist/`. Preview serves build output and does not compile edits on demand. |
| One animation test fails | Reproduce with the same motion setting and inspect timing, focus and viewport. Avoid raising timeouts until the failing state is understood. |
| QR decode fails | Check the complete URL length, white margin, module scale, exported image and displayed crop. Verify the direct-link fallback separately. |

Stop the preview with Ctrl+C when finished. [Report a reproducible failure](../CONTRIBUTING.md#report-a-bug).
