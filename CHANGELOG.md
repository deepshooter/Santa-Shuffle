# Changelog

[README](README.md) · [Source history](https://github.com/deepshooter/Santa-Shuffle/commits/main/) · [Publishing guide](docs/DEPLOYMENT.md)

Entries below group changes by source date. Publication is tracked separately so a checkout and a live site can be compared without guessing from the package version.

## Publication status

On **13 December 2026**, [GitHub Pages](https://deepshooter.github.io/Santa-Shuffle/) published source [`8d77d83`](https://github.com/deepshooter/Santa-Shuffle/commit/8d77d83cb28d3c6cae769b8fa4ec030f19f22ae1) in [`gh-pages` commit `50dd44a`](https://github.com/deepshooter/Santa-Shuffle/commit/50dd44a3b09467cb807382e9b8a9387a44c789ec). The [deployment succeeded](https://github.com/deepshooter/Santa-Shuffle/actions/runs/49051018747). The public HTML, JavaScript and CSS matched the local production files byte for byte.

Live Chrome checks covered a three-person link-only draw in Day and a three-person password-protected draw in Night. All six on-screen codes and exported images decoded correctly. After the host sessions ended, each link reopened in a separate phone-sized Chrome profile and showed the expected recipient and gift hint. The checks used touch emulation. Physical camera and device-specific sharing remain unverified.

The previous [publishing commit `007f98a`](https://github.com/deepshooter/Santa-Shuffle/commit/007f98aedc8bc1828f8f3430b71c055c1ac803bf) used source [`81c052a`](https://github.com/deepshooter/Santa-Shuffle/commit/81c052a2cf9a13e1ec1a7d1156aa19d9ca399516).

## Documentation

- Reworked the README and added a branded banner, Day and Night previews, a recorded shuffle and fictional phone examples.
- Added hosting and player instructions, troubleshooting, privacy boundaries, architecture diagrams, draw examples, design guidance, testing, release steps, contribution guidance and a roadmap.

## 13 December 2026

[Application changes in `5784874`](https://github.com/deepshooter/Santa-Shuffle/commit/578487459d119a1419ab465478458a3ff6f8e92e)

- Improved the circular ornament layout, clipped name display, illustrated appearance options and active step styling.
- Added a golden envelope shimmer and a brief celebration when the final envelope is collected, with reduced-motion handling.
- Improved small-screen reading of long names and gift hints, form feedback and keyboard behavior.
- Expanded tests for private field behavior, input handling, layout and the collection and reveal screens.

## 12 December 2026

[Changes after `81c052a` through `12d1c0d`](https://github.com/deepshooter/Santa-Shuffle/compare/81c052a...12d1c0d)

- Added masked gift hints with a half-second peek, improved password visibility controls and refined mobile interaction.
- Added four ornament colors, moving decorations, snowfall, Day and evergreen Night, saved appearance and an updated game guide.
- Added branded QR images labelled with their owner for saving and sharing, a fallback for restricted canvas and a link option for oversized addresses.
- Improved handling of the 50-person roster and registration after removal.

## 11 December 2026

[Initial source](https://github.com/deepshooter/Santa-Shuffle/commit/c3da9ef61a8a106d3474fc7b6480bb14f5da0dd6) through [`81c052a`](https://github.com/deepshooter/Santa-Shuffle/commit/81c052a2cf9a13e1ec1a7d1156aa19d9ca399516)

- Established shared-laptop registration, no-self assignment, QR handoff and private phone reveal.
- Added encrypted gift hints, the shuffle animation, owner-labelled reveals and the ornament roster.
- Introduced link-only access alongside participant passwords, session settings and optional sound effects.
- Separated game, host, envelope and shared modules. Added coverage for individual group sizes and portable envelopes.
