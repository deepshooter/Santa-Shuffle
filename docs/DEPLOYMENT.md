# GitHub Pages deployment

[README](../README.md) · [Live site](https://deepshooter.github.io/Santa-Shuffle/) · [Publication record](../CHANGELOG.md#publication-status) · [Testing](TESTING.md)

This is a manual release guide. Building, previewing and committing documentation are local or source-repository activities. The publication step is separate.

## Where the files go

| Location | Purpose |
| --- | --- |
| [`main`](https://github.com/deepshooter/Santa-Shuffle/tree/main) | Application source, tests and Markdown documentation |
| `dist/` | Generated Vite output on the build machine. Ignored on the source branch. |
| [`gh-pages`](https://github.com/deepshooter/Santa-Shuffle/tree/gh-pages) | Static publishing branch with `index.html`, `assets/` and `.nojekyll` at the root |
| [https://deepshooter.github.io/Santa-Shuffle/](https://deepshooter.github.io/Santa-Shuffle/) | Public project address, including the case-sensitive repository path |

[The Vite configuration](../vite.config.ts) uses `base: './'`. Generated asset paths work beneath the project URL and at a domain root. The same HTML loads the host or phone screen. Everything after `#` is interpreted in the browser. No server rewrite or database is needed.

**Keep the public address stable.** The app includes the current origin and path in each QR code. A rename, domain move or change to the reader can break old bookmarks. Test saved envelopes from earlier builds before changing those parts.

## Prepare locally

Use a reviewed source revision and a clean checkout. Check for uncommitted changes so the build can be traced to its commit. Install Node.js 24, npm and Google Chrome.

```sh
git status --short --branch
git rev-parse --short HEAD
npm ci
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /holiday/
```

In another terminal, run the [browser checks](TESTING.md#browser-tests).

```sh
npm run test:browser
TEST_DRAW_MOTION=full npm run test:browser
```

Stop preview with Ctrl+C. To rehearse the public path, run `npm run preview -- --host 127.0.0.1 --port 4173 --strictPort --base /Santa-Shuffle/` and open [the project-path preview](http://127.0.0.1:4173/Santa-Shuffle/). Keep phone-camera checks for a reachable HTTPS site.

## Check the Pages source

In the repository's **Settings → Pages**, confirm the configured publishing source before releasing. For the branch-based approach described here, the source is **Deploy from a branch**, branch **gh-pages**, folder **/ (root)**. The Markdown in `docs/` belongs to the source repository. Selecting it as the site would omit the built app.

The source tree contains no publishing workflow. If the repository has since switched to an Actions-based publishing source, review that workflow before proceeding. GitHub describes the options in [Configuring a publishing source](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site). Vite documents a separate workflow-based approach in its [static deployment guide](https://vite.dev/guide/static-deploy.html#github-pages).

## Stage a release in a separate checkout

These commands assume a verified build, write access to the existing `gh-pages` branch and a POSIX shell with `rsync`. Run them from the root of the source checkout in the same shell. First check that `git remote get-url origin` points to `deepshooter/Santa-Shuffle`. The temporary clone uses that address so it works with either SSH or HTTPS.

```sh
source_revision=$(git rev-parse --short HEAD) &&
  release_dir=$(mktemp -d) &&
  site="$release_dir/site" &&
  git clone --single-branch --branch gh-pages "$(git remote get-url origin)" "$site" &&
  git -C "$site" log -1 --oneline
```

Record the previous publishing commit for rollback. Stop if the clone failed or the destination is unexpected. Copy the new assets alongside older versions. Browsers with a cached `index.html` may still request the previous JavaScript and CSS filenames.

```sh
test -n "$site" && test -d "$site/.git" &&
  test "$(git -C "$site" branch --show-current)" = gh-pages &&
  test -f dist/index.html && test -d dist/assets &&
  rsync -a dist/assets/ "$site/assets/" &&
  cp dist/index.html "$site/index.html" &&
  touch "$site/.nojekyll" &&
  git -C "$site" add --all -- .nojekyll index.html assets &&
  git -C "$site" diff --cached --name-status
```

Check that the staged filenames match the new build and that no files are marked `D` for deletion. Inspect `git -C "$site" diff --cached -- index.html` and verify that every referenced asset exists in the checkout. If the staged list is empty, the same build is already published on the branch. Skip the commit and push.

Handle any cleanup of older assets separately after checking cached-page and rollback needs. If a future build generates additional root files, review and copy those deliberately. Exclude source code, documentation, temporary profiles, screenshots and personal test data.

## Publish only when ready

The following commands commit the reviewed files and update the **live publishing branch**. Run them only for an approved release after the staging step has succeeded. If the branch has moved, review the newer release and stage again from a fresh checkout. Avoid force pushes.

```sh
git -C "$site" commit -m "Publish Santa Shuffle from source $source_revision" &&
  git -C "$site" push origin HEAD:gh-pages
```

Check the [Pages deployment history](https://github.com/deepshooter/Santa-Shuffle/actions/workflows/pages/pages-build-deployment) for the new publishing commit. The README badge follows that workflow on `gh-pages`. Verify the public files and app behavior separately.

## Verify a release

- [ ] Open the [project URL](https://deepshooter.github.io/Santa-Shuffle/) in a fresh browser. Confirm the JavaScript and CSS names match the released `index.html` and all assets load over HTTPS.
- [ ] Use a three-person fictional group and a real phone. Check both access rules in separate sessions, QR scanning, image export, bookmarking and reopening after ending the host session.
- [ ] Open disposable links from the preceding build. Confirm the owner, access rule, recipient and optional hint still match.
- [ ] Try both themes, muted audio, reduced motion and a small screen. Follow the [manual test checklist](TESTING.md#manual-checks-before-publishing).
- [ ] Record the date, source commit, publishing commit and device checks in the [changelog](../CHANGELOG.md#publication-status). Add the deployment run and live test results to the [verification record](TESTING.md#verification-record).

## Roll back

If a release fails, first compare the served asset names with the intended build. Check the Pages publishing source, deployment result and browser cache. A missing asset or wrong base path can produce a blank page.

For a confirmed bad publishing commit, create a fresh checkout of `gh-pages`. Inspect the history, choose the exact offending commit and review the effect of `git revert --no-commit <publishing-commit>` there. Verify the restored files and reader compatibility, commit the revert and push normally to `gh-pages` when approved. Repeat the release checks and record the rollback. A rollback to a reader that predates a new envelope version may strand users who already saved new links. In that case, prefer a corrected compatible build.
