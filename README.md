# Santa Shuffle

[![Santa Shuffle — A little mystery. A lot of joy.](docs/assets/santa-shuffle.png)](https://deepshooter.github.io/Santa-Shuffle/)

[![React 19, TypeScript and Vite 7](docs/assets/stack.svg)](package.json)
[![GitHub Pages deployment status](https://github.com/deepshooter/Santa-Shuffle/actions/workflows/pages/pages-build-deployment/badge.svg?branch=gh-pages)](https://github.com/deepshooter/Santa-Shuffle/actions/workflows/pages/pages-build-deployment)

**[Play now](https://deepshooter.github.io/Santa-Shuffle/)** · [How to play](docs/USER_GUIDE.md) · [FAQ](docs/FAQ.md) · [Run locally](#run-locally)

A Secret Santa draw for **3–50 people** sharing one trusted laptop. Everyone gives one gift and receives one. Nobody draws themselves.

## Highlights

- **Personal QR envelopes.** Scan your code and bookmark the link on your phone. You can reopen it after the gathering.
- **Gift hints.** Leave a suggestion for the person buying your gift. It appears when they reveal your name.
- **Privacy for your group.** Choose link-only access or individual passwords for everyone. The draw stays in the laptop's memory until the session ends. No accounts or database are required.
- **Day and Night themes.** Each browser remembers its own choice. The animations follow your device's reduced-motion setting.
- **Optional sound.** Enjoy the paper shuffle and chimes, or mute them in **Settings**.

## Pass the laptop

1. **Pick the rules.** Open **Settings** before anyone joins. Leave passwords off for a trusted group or require each person to choose their own. The first successful join locks this choice.
2. **Join one at a time.** Enter a unique name and an optional gift hint. Check that everyone has an ornament, then confirm **Draw names**.
3. **Collect your envelope.** Choose your own name, scan the code and save the complete link on your phone. Select **Done & pass the laptop**.
4. **Reveal in private.** Check the name on the envelope, enter your password if prompted and tap **Reveal my match**. You'll see whom you're buying for and any hint they left.
5. **Finish together.** Make sure everyone has saved their link before choosing **End session**. Refreshing or leaving the host page also clears the draw.

**Anyone with a link-only QR code or URL can reveal that match.** Anyone at the laptop can select any name. Use passwords if you need an extra check. Ending the session cannot revoke saved links. Read [what stays private](SECURITY.md) before hosting.

## A look inside

| Day on the shared laptop | Evergreen Night on the shared laptop |
| --- | --- |
| [![Day with the winter village, join form and empty participant list](docs/assets/screenshots/day.png)](docs/assets/screenshots/day.png) | [![Night with an evergreen form and blue winter scene](docs/assets/screenshots/night.png)](docs/assets/screenshots/night.png) |

<details>
<summary>Watch the five-second shuffle animation</summary>

![Six named envelopes turn over and fly into a wrapped gift as a robin flies past](docs/assets/animations/shuffle.gif)

The animation uses the public list. The order of the envelopes gives away no matches. The app also supports reduced motion.

</details>

<details>
<summary>See a private phone reveal with a gift hint</summary>

| Mira opens her envelope | Mira learns she is buying for Noor |
| --- | --- |
| ![Sealed envelope addressed to Mira](docs/assets/screenshots/sealed.png) | ![Noor would like a pocket sketchbook](docs/assets/screenshots/revealed.png) |

</details>

## Run locally

Use Node.js 24 and npm. From the repository root, install the locked dependencies and start Vite.

```sh
npm ci
npm run dev
```

Open the localhost address Vite prints. To try the production build under a project path, stop the development server and run the following.

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /holiday/
```

Open [the local preview](http://127.0.0.1:4173/holiday/). With Google Chrome installed, run `npm run test:browser` in a second terminal. The [testing guide](docs/TESTING.md) covers full motion, phone emulation and manual checks.

**Testing with a real phone?** A laptop's localhost link points back to the phone when scanned there. Start a fresh draw at a reachable HTTPS address for a real two-device test.

## Documentation

| I want to… | Read |
| --- | --- |
| Host a draw or collect my own envelope | [Player and host guide](docs/USER_GUIDE.md) · [FAQ and troubleshooting](docs/FAQ.md) |
| Understand passwords, shared devices and saved links | [Security and privacy](SECURITY.md) |
| Follow the data from registration to reveal | [Architecture](docs/ARCHITECTURE.md) · [Draw rules and examples](docs/DRAW_LOGIC.md) |
| Work on the interface or interactions | [Design system](docs/DESIGN_SYSTEM.md) |
| Change code and verify it | [Contributing](CONTRIBUTING.md) · [Testing](docs/TESTING.md) |
| Prepare, publish or roll back a build | [GitHub Pages deployment](docs/DEPLOYMENT.md) · [Vite's Pages guide](https://vite.dev/guide/static-deploy.html#github-pages) |
| Find what changed or what could come next | [Changelog](CHANGELOG.md) · [Roadmap](docs/ROADMAP.md) |

The [original build brief](Secret_Santa_Codex_Build_Brief.md) records the starting design. The current app supports both link-only and password-protected envelopes and uses a phone for the private reveal.
