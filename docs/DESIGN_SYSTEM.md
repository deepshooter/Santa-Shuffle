# Design system

[README](../README.md) · [Player guide](USER_GUIDE.md) · [UI checks](TESTING.md#manual-checks-before-publishing)

The interface follows a Christmas post theme. The laptop is the shared space for names and collection progress. The phone is the private space for the gift recipient and their hint. Keep that separation visible in copy, art, animation and accessibility labels.

| Day | Night |
| --- | --- |
| [![Cream form and evergreen winter village](assets/screenshots/day.png)](assets/screenshots/day.png) | [![Deep evergreen form and blue winter village](assets/screenshots/night.png)](assets/screenshots/night.png) |

## Color and type

[site.css](../src/styles/site.css) defines Day and shared layout. [night.css](../src/styles/night.css) overrides tokens and components beneath `:root[data-theme="night"]`. Use the semantic variable in a component so both palettes stay in sync.

| Role | Variable | Day | Night |
| --- | --- | --- | --- |
| Main text | `--ink` | `#203c31` | `#f4efe2` |
| Secondary text | `--muted` | `#59665c` | `#b9c8be` |
| Primary actions | `--accent` | `#234c3b` | `#b2c6a9` |
| Participant names | `--name-ink` | `#893a49` | `#f3bfae` |
| Error and removal emphasis | `--red` | `#9c463a` | `#ffb3a4` |
| Card backgrounds | `--paper` | `#fffdf7` | `#20342c` |
| Dividers | `--line` | `#d9d6c8` | `#496056` |

The base type is 16px Arial, Helvetica or the system sans-serif, with a 1.5 line height. The serif stack begins with Georgia and Times New Roman. Use serif headings for the greeting and envelope, and clear sans-serif labels for inputs, lists and buttons. Preserve the separate name color and bidirectional isolation when a name appears in a sentence.

Day is the first-visit theme. [Appearance.tsx](../src/shared/Appearance.tsx) handles the picker, browser storage and cross-tab changes. Keep the initial colors in [index.html](../index.html) consistent with the provider to avoid a flash of the wrong theme.

## Components and interaction

| Component | Behavior to preserve |
| --- | --- |
| Header and progress | **How to play** and **Settings** live above the host form. Use text, a highlighted number, a completed check mark and `aria-current="step"` to convey progress. |
| Settings | The illustrated sun and moon are labelled radio choices. Sound and session access are separate switches. Only the host has the access switch. Explain why it locks. |
| Registration | Keep the form balanced both with and without passwords. Link validation feedback to the correct field. Only the hint preview has a half-second timer. |
| Participant list | Keep ornaments circular with long names. Cycle through green, red, gold and blue. Color has no game meaning. Make the full clipped name available on focus or hover, with an independent delete control and confirmation. |
| Dialogs | Use [Modal](../src/shared/Modal.tsx) and the native modal dialog. Keep it in the current viewport when the list has scrolled. Label it with its heading, support Escape and return focus logically. |
| Collection | Show the count in words and a progress bar. Keep the QR square black on white in both themes. Place the app name and owner outside the scanner area on exports. |
| Phone | Keep the card and main action steady between sealed and open states. Allow the details area to scroll for long content, with **Scroll for more** and **Back to top** when needed. |

![Four frosted ornaments with independent name and delete controls](assets/screenshots/roster.png)

## Motion and sound

| Moment | Full motion | Reduced motion or quiet behavior |
| --- | --- | --- |
| Home | Hanging ornaments and snowfall repeat while the home screen is visible. | Keep the illustration still. |
| Participant | An interaction can start a damped swing lasting about 1.14 seconds. | Skip the swing. Keep focus and the name visible. |
| Draw | Public names on envelopes turn over and travel into a parcel over 4.9 seconds. | Show a brief static arrangement for about 500 ms. Use the short paper cue when sound is on. |
| Reveal | A golden shimmer crosses the opened envelope for 1.1 seconds. | Show the same recipient, hint and controls without shimmer. |
| Final handoff | Stars briefly surround the robin when the last new collection is marked. | Keep the completion heading, count and end action visible. |

[View the recorded shuffle](assets/animations/shuffle.gif) · [Choreography](../src/host/shuffle/shuffle.css) · [Sound timing](../src/sound/effects.ts)

The shuffle measures each address in SVG units. It tries the full name, then up to four words with an ellipsis, then up to four graphemes of the first word where segmentation is available. This changes only the illustration. Use public names for every frame.

Sound starts on for each page load. Joining, ornament interaction, paper, shuffle, collection and reveal use clips in one bundled recording. Give visible feedback even when audio is unavailable. A failed join or reveal should never play the success cue. Keep effects independent of the theme and motion settings.

## Layout and accessibility review

- The main content is capped at 1,220px. Test the two-column area around 900px and the mobile layout around 680px. The shuffle switches to a portrait stage at 600px. Check short landscape screens as well.
- Test both themes with keyboard, touch, long names, mixed text directions, increased text size, reduced motion and forced colors. Verify focus indicators and usable button labels when text is visually hidden.
- Use the same words as the app. **Owner** means the person opening the envelope. **Recipient** means the person they buy for. Never include the latter in QR alt text, export captions or pre-reveal status messages.
- For documentation captures, use fictional data and omit live QR codes, fragments and passwords. Desktop examples here use a 1280 × 800 viewport. The [phone examples](USER_GUIDE.md#reveal-on-your-phone) use 390 × 844.
