import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import jsQR from "jsqr";
import { chromium } from "playwright-core";

const url = process.env.PREVIEW_URL || "http://127.0.0.1:4173/holiday/";
const fullMotion = process.env.TEST_DRAW_MOTION === "full";
const reducedMotion = fullMotion ? "no-preference" : "reduce";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
});

const usesNightTheme = locator => locator.evaluate(el => getComputedStyle(el).colorScheme === "dark");
const themeKey = "santa-shuffle.theme";

async function decodeQrPng(page, src) {
  const pixels = await page.evaluate(async (source) => {
    const image = new Image();
    image.src = source;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(480, image.naturalWidth);
    canvas.height = Math.round(canvas.width * image.naturalHeight / image.naturalWidth);
    const ctx = canvas.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      bytes: Array.from(ctx.getImageData(0, 0, canvas.width, canvas.height).data),
      width: canvas.width,
      height: canvas.height,
    };
  }, src);
  return jsQR(Uint8ClampedArray.from(pixels.bytes), pixels.width, pixels.height)?.data;
}

async function checkRememberedTheme() {
  const profile = await mkdtemp(join(tmpdir(), "santa-theme-"));
  const openProfile = () => chromium.launchPersistentContext(profile, {
    channel: process.env.CHROME_CHANNEL || "chrome", headless: true, colorScheme: "dark",
  });
  async function select(page, name) {
    await page.getByRole("button", { name: "Settings", exact: true }).click();
    await page.getByRole("radio", { name, exact: true }).check();
    await page.getByRole("button", { name: "Done", exact: true }).click();
  }
  let context;
  try {
    context = await openProfile();
    const first = await context.newPage();
    await first.goto(url);
    assert.equal(await usesNightTheme(first.locator(".register")), false);
    assert.equal(await first.evaluate(() => localStorage.length), 0);
    await select(first, "Night");
    // Check the initial paint independently of the React bundle.
    const startup = await context.newPage();
    await startup.route("**/*.js", route => route.fulfill({ contentType: "text/javascript", body: "" }));
    await startup.goto(url);
    assert.equal(await startup.locator("#root").innerHTML(), "");
    assert.ok(await usesNightTheme(startup.locator("html")));
    assert.equal(await startup.locator('meta[name="theme-color"]').getAttribute("content"), "#18362c");
    await startup.close();
    await first.reload();
    assert.ok(await usesNightTheme(first.locator(".register")));
    await context.close();

    context = await openProfile();
    const reopened = await context.newPage();
    await reopened.goto(url);
    assert.ok(await usesNightTheme(reopened.locator(".register")));
    const tab = await context.newPage();
    await tab.goto(url);
    assert.ok(await usesNightTheme(tab.locator(".register")));
    await select(tab, "Day");
    await reopened.waitForFunction(() => document.documentElement.dataset.theme === "day");
    await tab.reload();
    assert.equal(await usesNightTheme(tab.locator(".register")), false);
    assert.deepEqual(await tab.evaluate(() => Object.entries(localStorage)), [[themeKey, "day"]]);
  } finally {
    await context?.close();
    await rm(profile, { recursive: true, force: true });
  }
  console.log("Passed first visit, remembered Night after browser restart, and switch back to Day across tabs and reload.");
}

// Observe the native playback calls and decoded samples in the test profile only.
function observeSound() {
  window.playedSounds = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, offset, duration) {
    start.apply(this, arguments);
    const data = this.buffer.getChannelData(0);
    const rate = this.buffer.sampleRate;
    let peak = 0;
    for (let i = Math.ceil(offset * rate); i < Math.floor((offset + duration) * rate); i += 8) {
      peak = Math.max(peak, Math.abs(data[i]));
    }
    const cue = { offset, duration, peak, ended: false };
    window.playedSounds.push(cue);
    this.addEventListener("ended", () => { cue.ended = true; });
  };
}
async function runFlow(requiresPasswords, night) {
  const colorScheme = requiresPasswords ? "dark" : "light";
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    colorScheme,
    reducedMotion,
  });
  await context.addInitScript(observeSound);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const requests = [],
    logs = [],
    faults = [];
  page.on("request", (r) => {
    if (r.url().startsWith("http")) requests.push(r.url());
  });
  page.on("pageerror", (e) => faults.push(e.message));
  page.on("console", (m) => logs.push(m.text()));
  await page.goto(url, { waitUntil: "networkidle" });
  const homeSurface = () => page.locator(".register").evaluate(el => getComputedStyle(el).backgroundColor);
  const initialSurface = await homeSurface();
  assert.equal(await usesNightTheme(page.locator(".register")), false);
  await page.emulateMedia({ colorScheme: requiresPasswords ? "light" : "dark" });
  assert.equal(await homeSurface(), initialSurface);
  await page.emulateMedia({ colorScheme });
  const button = (name) => page.getByRole("button", { name, exact: true });
  for (const [selector, pseudo, animation] of [
    [".ornaments .round-bauble", null, "ornament-sway"],
    [".ornaments .drop-bauble", null, "ornament-sway"],
    [".village-snow", "::before", "village-flurry"],
    [".village-snow", "::after", "village-flurry"],
  ]) {
    const [name, iterations] = await page.locator(selector).evaluate((el, part) => {
      const style = getComputedStyle(el, part);
      return [style.animationName, style.animationIterationCount];
    }, pseudo);
    assert.equal(name, fullMotion ? animation : "none");
    if (fullMotion) assert.equal(iterations, "infinite");
  }
  assert.ok(await button("Draw names").isDisabled());
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
    [375, 667],
    [320, 740],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    const settingsBounds = await button("Settings").boundingBox();
    const helpBounds = await button("How to play").boundingBox();
    assert.ok(settingsBounds.x >= helpBounds.x + helpBounds.width);
    assert.ok(settingsBounds.x + settingsBounds.width <= width);
    if (width === 375) {
      const joinBounds = await button("Join the draw").boundingBox();
      assert.ok(joinBounds.y + joinBounds.height <= height, "Join is visible on a short phone");
      const eyeBounds = await button("Show gift hint").boundingBox();
      assert.ok(eyeBounds.width >= 44 && eyeBounds.height >= 44);
    }
  }
  if (process.env.SCREENSHOT_PATH)
    await page.screenshot({
      path: process.env.SCREENSHOT_PATH,
      fullPage: true,
    });
  await page.keyboard.press("Tab");
  assert.ok(
    await button("How to play").evaluate(
      (e) => e === document.activeElement && e.matches(":focus-visible"),
    ),
  );
  await page.setViewportSize({ width: 320, height: 568 });
  await page.keyboard.press("Enter");
  const guide = page.getByRole("dialog", { name: "How to play" });
  await guide.waitFor();
  assert.equal(await guide.getByRole("listitem").count(), 4);
  assert.ok(await guide.getByRole("heading", { name: "How to play" }).evaluate(el => el === document.activeElement));
  assert.ok(await guide.evaluate(el => el.scrollTop === 0 && el.scrollWidth <= el.clientWidth));
  assert.ok(await guide.getByText(/before anyone joins/).isVisible());
  await page.keyboard.press("Escape");
  await page.setViewportSize({ width: 1366, height: 768 });
  assert.ok(
    await button("How to play").evaluate((e) => e === document.activeElement),
  );
  assert.ok(requests.every((r) => r.startsWith(url)));
  const staticRequests = requests.length;
  const names = ["Holly", "<b>雪</b> May Li Yu Evergreen", "P".repeat(60)];
  const hints = ["A jasmine tea sampler 🍵", "", "<b>A pocket sketchbook</b>"];
  const passwords = ["frost", "🍪star", " hol "];
  const settings = button("Settings");
  const settingsDialog = page.getByRole("dialog", { name: "Session settings" });
  const toggle = settingsDialog.getByRole("switch", { name: "Require envelope passwords" });
  const soundToggle = settingsDialog.getByRole("switch", { name: "Sound effects" });
  assert.equal(await page.getByRole("switch").count(), 0);
  await page.keyboard.press("Tab");
  assert.ok(await settings.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  await settingsDialog.waitFor();
  assert.equal(await usesNightTheme(settingsDialog), false);
  assert.equal(await toggle.isChecked(), false);
  assert.ok(await soundToggle.isChecked());
  assert.equal(await page.evaluate(() => window.playedSounds.length), 0);
  assert.equal(await page.locator("#password,#confirm").count(), 0);
  await page.keyboard.press("Space");
  assert.ok(await toggle.isChecked());
  if (!requiresPasswords) {
    await toggle.uncheck();
    await soundToggle.uncheck();
  }
  const dayOption = settingsDialog.getByRole("radio", { name: "Day" });
  const nightOption = settingsDialog.getByRole("radio", { name: "Night" });
  assert.ok(await dayOption.isChecked());
  await dayOption.focus();
  await dayOption.press("ArrowRight");
  assert.ok(await nightOption.isChecked());
  assert.ok(await usesNightTheme(settingsDialog));
  assert.notEqual(await homeSurface(), initialSurface);
  if (!night) await dayOption.check();
  const selectedSurface = await homeSurface();
  await page.emulateMedia({ colorScheme: colorScheme === "dark" ? "light" : "dark" });
  assert.equal(await homeSurface(), selectedSurface);
  assert.equal(await usesNightTheme(settingsDialog), night);
  await page.keyboard.press("Escape");
  assert.ok(await settings.evaluate((el) => el === document.activeElement));
  const hint = page.getByLabel("Gift hint (optional)", { exact: true });
  assert.equal(await hint.getAttribute("type"), "password");
  await hint.fill(hints[0]);
  await hint.press("Tab");
  assert.ok(await button("Show gift hint").evaluate(el => el === document.activeElement));
  await page.keyboard.press("Enter");
  assert.equal(await hint.getAttribute("type"), "text");
  assert.equal(await hint.inputValue(), hints[0]);
  await button("Hide gift hint").press("Space");
  assert.equal(await hint.getAttribute("type"), "password");
  await button("Show gift hint").press("Enter");
  await page.keyboard.press("Tab");
  assert.equal(await hint.getAttribute("type"), "password");
  await button("Show gift hint").click();
  await settings.click();
  assert.equal(await hint.getAttribute("type"), "password");
  await settingsDialog.getByRole("button", { name: "Done" }).click();
  await button("Show gift hint").click();
  await page.keyboard.press("Escape");
  assert.equal(await hint.getAttribute("type"), "password");
  await button("Show gift hint").click();
  await page.evaluate(() => window.dispatchEvent(new Event("blur")));
  assert.equal(await hint.getAttribute("type"), "password");
  assert.equal(await hint.inputValue(), hints[0]);
  if (requiresPasswords) {
    await page.locator("#name").fill("Holly");
    await page.locator("#password").fill(passwords[0]);
    await page.locator("#confirm").fill(passwords[0]);
    await button("Show password").click();
    await page.locator("#password").clear();
    assert.equal(await page.locator("#password").getAttribute("type"), "password");
    await page.locator("#password").fill(passwords[0]);
    await button("Show password").click();
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal(await page.locator("#name").inputValue(), "Holly");
    assert.equal(await page.locator("#password").getAttribute("type"), "password");
    assert.equal(await page.locator("#password").inputValue(), "");
    assert.equal(await page.locator("#confirm").inputValue(), "");
    await page.locator("#password").fill(passwords[0]);
    await page.locator("#confirm").fill("mistyped");
    await button("Show password").click();
    await button("Join the draw").click();
    await page.locator("#confirm[aria-invalid=true]:focus").waitFor();
    assert.equal(await page.locator("#password").getAttribute("type"), "password");
    assert.equal(await page.locator("#password").inputValue(), passwords[0]);
    await page.locator("#confirm").fill(passwords[0]);
    assert.equal(await page.getByRole("alert").count(), 0);
    await hint.fill("🎁".repeat(101));
    await button("Show gift hint").click();
    await button("Join the draw").click();
    await page.locator("#gift-hint[aria-invalid=true]:focus").waitFor();
    assert.equal(await hint.getAttribute("type"), "password");
    assert.equal(await hint.inputValue(), "🎁".repeat(101));
    assert.equal(await page.locator("#confirm").inputValue(), passwords[0]);
  }
  async function join(page, name, i, protectedEntry = requiresPasswords) {
    await page.locator("#name").fill(name);
    const hint = page.getByLabel("Gift hint (optional)", { exact: true });
    assert.equal(await hint.getAttribute("type"), "password");
    await hint.fill(hints[i]);
    if (i === 0) await page.getByRole("button", { name: "Show gift hint", exact: true }).click();
    if (protectedEntry) {
      await page.getByLabel("Envelope password", { exact: true }).fill(passwords[i]);
      await page.getByLabel("Confirm envelope password", { exact: true }).fill(passwords[i]);
      await page.locator("#confirm").press("Enter");
    } else {
      assert.equal(await page.locator("#password,#confirm").count(), 0);
      await page.getByRole("button", { name: "Join the draw" }).click();
    }
    await page
      .getByRole("button", { name: "Delete " + name, exact: true })
      .waitFor();
    if (protectedEntry) assert.equal(await page.locator("#password").inputValue(), "");
    assert.equal(await hint.inputValue(), "");
    assert.equal(await hint.getAttribute("type"), "password");
  }
  const snowfall = await page.locator(".village-snow").elementHandle();
  const start = performance.now();
  for (const [i, name] of names.entries()) {
    await join(page, name, i);
    assert.ok(await snowfall.evaluate(el => el.isConnected), "Joining should keep the snowfall running");
    if (i === 0) {
      if (requiresPasswords) await page.waitForFunction(() => window.playedSounds.some(c => c.offset >= 6.5 && c.peak > .03));
      await settings.click();
      assert.ok(await toggle.isDisabled());
      await (night ? dayOption : nightOption).check();
      await (night ? nightOption : dayOption).check();
      assert.equal(await page.locator(".count").textContent(), "1 joined");
      assert.ok(await soundToggle.isEnabled());
      assert.equal(await soundToggle.isChecked(), requiresPasswords);
      assert.equal(await toggle.isChecked(), requiresPasswords);
      await settingsDialog.getByRole("button", { name: "Done" }).click();
    }
    assert.equal(await button("Draw names").isEnabled(), i + 1 >= 3);
    if (i === 1) await page.getByText("Add 1 more person to draw names.").waitFor();
  }
  const registrationMs = Math.round((performance.now() - start) / names.length);
  async function openDeleteDialog(page, trigger, touch = false) {
    await trigger.evaluate((el) =>
      Promise.all(el.closest(".bauble-hanger").getAnimations().map((a) => a.finished)),
    );
    await trigger.evaluate((el) => el.scrollIntoView({ block: "center" }));
    const before = await page.evaluate(() => scrollY);
    assert.ok(before > 0, "The roster must be scrolled down for this check");
    // Send the pointer directly so the test driver cannot scroll the trigger first.
    const rect = await trigger.boundingBox();
    const x = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    if (touch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    const modal = page.getByRole("dialog", { name: "Delete participant?" });
    const offset = await modal.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      const viewport = window.visualViewport;
      return {
        x: rect.left + rect.width / 2 - viewport.offsetLeft - viewport.width / 2,
        y: rect.top + rect.height / 2 - viewport.offsetTop - viewport.height / 2,
        scroll: scrollY,
      };
    });
    assert.ok(Math.abs(offset.x) <= 1 && Math.abs(offset.y) <= 1);
    assert.equal(offset.scroll, before);
    return before;
  }
  const ornament = page.locator(".ornament-slot").first();
  const ornamentSizes = await page.locator(".bauble-face").evaluateAll(els =>
    els.map(el => [el.offsetWidth, el.offsetHeight]));
  assert.ok(ornamentSizes.every(([width, height]) => width === height && width === ornamentSizes[0][0]));
  const longLabel = button("Swing ornament for " + names[2]);
  await longLabel.focus();
  assert.ok(await longLabel.evaluate(el => getComputedStyle(el, "::after").visibility === "visible"));
  assert.equal(
    await ornament.locator(".bauble-face").evaluate(el => getComputedStyle(el, "::after").animationName),
    fullMotion ? "bauble-glint" : "none",
  );
  await ornament.locator(".bauble-name").hover();
  await ornament.locator(".bauble-name").press("Enter");
  assert.equal(
    await ornament.locator(".bauble-hanger").evaluate(el => el.getAnimations().length > 0),
    fullMotion,
  );
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.equal(await page.locator(".count").textContent(), "3 joined");
  const deleteButton = button("Delete " + names[2]);
  const rosterScroll = await openDeleteDialog(page, deleteButton);
  await button("Cancel").click();
  assert.ok(await deleteButton.evaluate((el) => el === document.activeElement));
  assert.equal(await page.evaluate(() => scrollY), rosterScroll);
  assert.equal(await page.locator(".ornament-slot").count(), 3);
  await deleteButton.click();
  await button("Delete participant").click();
  assert.ok(await button("Swing ornament for " + names[1]).evaluate(
    (el) => el === document.activeElement,
  ));
  assert.ok(await button("Draw names").isDisabled());
  await join(page, names[2], 2);
  if (!requiresPasswords) await page.setViewportSize({ width: 390, height: 844 });
  await page.locator("#name").fill("Unfinished guest");
  await hint.fill("A private wish");
  assert.equal(await page.locator(".notice").count(), 0);
  await button("Draw names").click();
  const unfinished = page.getByRole("dialog", { name: "One entry is unfinished" });
  await unfinished.waitFor();
  assert.ok(!(await unfinished.innerText()).includes("A private wish"));
  assert.ok(await button("Back to form").evaluate(el => el === document.activeElement));
  await button("Back to form").click();
  assert.ok(await page.locator(requiresPasswords ? "#password" : "#name").evaluate(el => el === document.activeElement));
  assert.equal(await hint.inputValue(), "A private wish");
  assert.equal(await hint.getAttribute("type"), "password");
  await page.locator("#name").clear();
  await hint.clear();
  await button("Draw names").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Draw names" })
    .click();
  const shuffle = page.locator(".shuffle-scene");
  await shuffle.waitFor();
  assert.equal(await usesNightTheme(shuffle), night);
  assert.equal(await shuffle.locator(".shuffle-mail").count(), names.length);
  assert.equal(await shuffle.locator("text").first().textContent(), names[0]);
  const tags = await shuffle.locator("text").evaluateAll((labels) =>
    labels.map((el) => ({
      name: el.textContent,
      width: el.getComputedTextLength(),
    })),
  );
  assert.ok(tags.every((tag) => tag.width <= 118));
  assert.equal(tags[2].name, "PPPP…");
  const shortenedWords = tags[1].name.slice(0, -1).split(" ");
  assert.ok(tags[1].name.endsWith("…") && shortenedWords.length <= 4);
  assert.deepEqual(
    shortenedWords,
    names[1].split(" ").slice(0, shortenedWords.length),
  );
  assert.equal(await page.locator(".match-qr,.choices,.recipient").count(), 0);
  const cards = shuffle.locator(".shuffle-mail");
  const stageRatio = await shuffle.locator("svg").first().evaluate(svg =>
    svg.viewBox.baseVal.width / svg.viewBox.baseVal.height,
  );
  assert.equal(stageRatio < 1.5, !requiresPasswords);
  if (fullMotion) {
    assert.ok(
      await cards.evaluateAll(els => els.every(el =>
        el.getAnimations().length > 0 && getComputedStyle(el).offsetPath !== "none",
      )),
    );
  } else {
    assert.equal(
      await cards.first().evaluate((el) => el.getAnimations().length),
      0,
    );
  }
  if (requiresPasswords) {
    await page.waitForFunction(full => window.playedSounds.some(c => c.peak > .03 &&
      (full ? c.duration > 4.5 : c.offset >= 5 && c.offset < 5.46)), fullMotion);
    if (fullMotion) {
      await settings.click();
      await soundToggle.uncheck();
      await page.waitForFunction(() => window.playedSounds.find(c => c.duration > 4.5)?.ended, null, { timeout: 1000 });
      await soundToggle.check();
      await settingsDialog.getByRole("button", { name: "Done" }).click();
    }
  } else {
    assert.equal(await page.evaluate(() => window.playedSounds.length), 0);
  }
  await page.getByRole("heading", { name: "Choose your name" }).waitFor();
  assert.equal(await usesNightTheme(page.locator(".handoff-card")), night);
  assert.equal(await page.getByRole("searchbox").count(), 0);
  const choose = async (i) => {
    await page
      .locator(".choices button")
      .filter({
        has: page
          .getByText(names[i], { exact: true })
          .locator("xpath=self::strong"),
      })
      .click();
  };
  await page.setViewportSize({ width: 320, height: 740 });
  await choose(2);
  const back = button("Back to names");
  await back.waitFor();
  assert.ok(await page.locator("h1").evaluate(el => el === document.activeElement));
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await back.click();
  await page.getByText("0 of 3 collected", { exact: true }).waitFor();
  assert.equal(await page.locator(".choices button:focus strong").textContent(), names[2]);
  assert.equal(await page.locator(".match-qr").count(), 0);
  await page.setViewportSize({ width: 1366, height: 768 });
  for (const control of [settings, button("How to play")]) {
    await choose(2);
    await control.click();
    await page.getByRole("dialog").waitFor();
    assert.equal(await page.locator(".match-qr").count(), 0);
    if (await guide.isVisible()) {
      assert.equal(await usesNightTheme(guide), night);
      assert.equal(await guide.getByText(/before anyone joins/).count(), 0);
      assert.equal(await guide.getByText(/enter the password you chose/).count(), requiresPasswords ? 1 : 0);
      assert.equal(await guide.getByText(/Anyone with this link can reveal your match/).count(), requiresPasswords ? 0 : 1);
    }
    await page.keyboard.press("Escape");
    await page.getByRole("heading", { name: "Choose your name" }).waitFor();
    assert.ok(await control.evaluate(el => el === document.activeElement));
    await page.getByText("0 of 3 collected", { exact: true }).waitFor();
  }
  const links = [];
  // Inspect the actual lettering painted into each export, including wrapped names.
  await page.evaluate(() => {
    window.exportLettering = [];
    const fillText = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (...args) {
      window.exportLettering.push(args[0]);
      return fillText.apply(this, args);
    };
  });
  for (let i = 0; i < names.length; i++) {
    await choose(i);
    const qr = page.getByRole("img", { name: /Private envelope QR/ });
    await qr.waitFor();
    assert.equal(await usesNightTheme(page.locator(".scan-card")), night);
    assert.equal(await page.locator(".qr-frame").evaluate(el => getComputedStyle(el).backgroundColor), "rgb(255, 255, 255)");
    const namedHeading = page.locator("h1 .participant-name");
    assert.equal(await namedHeading.textContent(), names[i]);
    assert.ok(
      await namedHeading.evaluate(
        (el) =>
          getComputedStyle(el).color !==
          getComputedStyle(el.parentElement).color,
      ),
    );
    const snapshot = await page.locator("main").ariaSnapshot();
    await page
      .getByRole("heading", {
        name: names[i] + ", this is your QR code.",
        exact: true,
      })
      .waitFor();
    for (const name of names.filter((name) => name !== names[i]))
      assert.ok(!snapshot.includes(name));
    assert.equal(await page.locator(".recipient,#unlock").count(), 0);
    // Decode the rendered QR so theme colors, overlays, and sizing are exercised.
    const screenshot = await qr.screenshot();
    const decoded = await decodeQrPng(page, "data:image/png;base64," + screenshot.toString("base64"));
    assert.ok(
      decoded &&
        (requiresPasswords ? [2, 3] : [4]).some((v) =>
          decoded.startsWith(url + "#envelope=v" + v + "."),
        ),
    );
    const exported = await qr.evaluate(img => ({
      src: img.currentSrc,
      hasHeader: img.naturalHeight > img.naturalWidth,
      displaysSquare: img.clientWidth === img.clientHeight,
    }));
    assert.ok(exported.hasHeader && exported.displaysSquare);
    assert.match(exported.src, /^data:image\/png;base64,/);
    assert.equal(await decodeQrPng(page, exported.src), decoded);
    const lettering = await page.evaluate(() => window.exportLettering.splice(0));
    assert.ok(lettering.includes("Santa Shuffle"));
    const caption = lettering.indexOf("SECRET SANTA ENVELOPE FOR");
    assert.ok(caption >= 0);
    assert.equal(lettering.slice(caption + 1).join("").replaceAll(" ", ""), names[i].replaceAll(" ", ""));
    for (const hint of hints.filter(Boolean))
      assert.ok(!snapshot.includes(hint));
    links.push(decoded);
    if (i === 0) await page.keyboard.press("Escape");
    else if (i === 1)
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else await button("Done & pass the laptop").click();
    await page.getByRole("heading", { name: "Choose your name" }).waitFor();
    assert.equal(await qr.count(), 0);
  }
  await choose(2);
  await button("Done & pass the laptop").click();
  await page.getByText("1 of 3 collected", { exact: true }).waitFor();
  assert.equal(await page.locator(".choices small").count(), 1);
  await button("End session").click();
  await page.getByRole("dialog").getByText("2 envelopes are still marked uncollected.").waitFor();
  await button("Cancel").click();
  await page.setViewportSize({ width: 390, height: 700 });
  for (const i of [0, 1]) {
    await choose(i);
    await button("Done & pass the laptop").evaluate(el => el.scrollIntoView({ block: "end" }));
    await button("Done & pass the laptop").click();
  }
  await page.getByText("3 of 3 collected", { exact: true }).waitFor();
  await page.getByRole("heading", { name: "All envelopes collected" }).waitFor();
  assert.equal(await page.locator(".collection-stars i").first().evaluate(el => getComputedStyle(el).animationName),
    fullMotion ? "collection-sparkle" : "none");
  assert.ok(await page.locator(".courier-vignette").evaluate(el => el.getBoundingClientRect().top >= 0));
  await page.setViewportSize({ width: 1366, height: 768 });
  await choose(0);
  await button("Back to names").click();
  assert.equal(await page.locator(".collection-stars").count(), 0);
  assert.equal(await page.locator(".choices small").count(), 3);
  await button("End session").click();
  await page.getByRole("dialog").getByText("Everyone has marked their envelope collected.").waitFor();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "End session" })
    .click();
  await button("Join the draw").waitFor();
  assert.ok(await page.locator("#join-heading").evaluate(el => el === document.activeElement));
  assert.equal(await homeSurface(), selectedSurface);
  await settings.click();
  assert.ok(await toggle.isEnabled());
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await soundToggle.isChecked(), requiresPasswords);
  if (!requiresPasswords) assert.equal(await page.evaluate(() => window.playedSounds.length), 0);
  await settingsDialog.getByRole("button", { name: "Done" }).click();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  assert.equal(page.url(), url);
  assert.deepEqual(
    requests.slice(staticRequests).map((raw) => new URL(raw).pathname),
    [],
  );
  assert.deepEqual(
    await page.evaluate(async () => [
      Object.entries(localStorage),
      sessionStorage.length,
      document.cookie,
      (await indexedDB.databases()).length,
      (await caches.keys()).length,
      (await navigator.serviceWorker.getRegistrations()).length,
    ]),
    [[[themeKey, night ? "night" : "day"]], 0, "", 0, 0, 0],
  );
  assert.deepEqual(logs, []);
  assert.deepEqual(faults, []);
  // Open saved QR links AFTER the host is reset, in a different browser profile.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    colorScheme,
    isMobile: true,
    hasTouch: true,
    reducedMotion,
  });
  await mobile.addInitScript(observeSound);
  const phone = await mobile.newPage();
  const network = [];
  phone.on("request", (r) => network.push(r.url()));
  const results = [];
  const reveal = phone.getByRole("button", { name: "Reveal my match" });
  for (const fragment of ["#envelope=v4.AUEA", "#envelope=v2.AUEA", "#envelope=v99.missing"]) {
    await phone.goto(url + fragment);
    await phone.getByRole("heading", { name: "This envelope link can’t be read" }).waitFor();
    assert.equal(await usesNightTheme(phone.locator("main")), false);
    assert.equal(await phone.locator("main button, main input").count(), 0);
  }
  const phoneSettings = phone.getByRole("button", { name: "Settings", exact: true });
  const preferences = phone.getByRole("dialog", { name: "Envelope settings" });
  await phoneSettings.tap();
  await preferences.getByRole("radio", { name: "Night" }).check();
  assert.ok(await usesNightTheme(phone.locator(".phone-card")));
  await preferences.getByRole("button", { name: "Done" }).tap();
  async function openSavedLink(i) {
    if (requiresPasswords) await phone.locator("#unlock").fill(passwords[i]);
    await reveal.click();
  }
  const envelopeLayout = () => phone.locator(".phone-card").evaluate(card => {
    const bounds = card.getBoundingClientRect();
    return {
      width: bounds.width,
      height: bounds.height,
      top: bounds.top + window.scrollY,
      controls: [".primary", ".quiet", ".save-note"].map(selector =>
        card.querySelector(selector).getBoundingClientRect().top - bounds.top,
      ),
    };
  });
  for (const [i, link] of links.entries()) {
    await phone.goto(link);
    await phone
      .getByRole("heading", {
        name: "An envelope for " + names[i],
        exact: true,
      })
      .waitFor();
    const locked = await phone.locator("main").ariaSnapshot();
    for (const hint of hints.filter(Boolean)) assert.ok(!locked.includes(hint));
    for (const name of names.filter((name) => name !== names[i]))
      assert.ok(!locked.includes(name));
    await reveal.waitFor();
    await phoneSettings.tap();
    await preferences.getByRole("radio", { name: night ? "Night" : "Day" }).check();
    if (i === 0) {
      const sound = preferences.getByRole("switch", { name: "Sound effects" });
      assert.ok(await sound.isChecked());
      if (!requiresPasswords) await sound.uncheck();
    }
    await preferences.getByRole("button", { name: "Done" }).tap();
    assert.equal(await usesNightTheme(phone.locator(".phone-card")), night);
    const sealedLayout = await envelopeLayout();
    assert.equal(await phone.locator("#unlock").count(), requiresPasswords ? 1 : 0);
    if (requiresPasswords) {
      assert.ok(await phone.locator("#unlock").evaluate(el => {
        const panel = el.closest(".envelope-panel").getBoundingClientRect();
        const input = el.getBoundingClientRect();
        return input.top >= panel.top && input.bottom <= panel.bottom;
      }));
    }
    assert.equal(await phone.locator(".recipient,.choices").count(), 0);
    if (i === 0 && requiresPasswords) {
      const unlock = phone.getByLabel("Envelope password", { exact: true });
      const showPassword = phone.getByRole("button", { name: "Show password" });
      assert.equal(await unlock.getAttribute("type"), "password");
      await unlock.fill(passwords[0]);
      await showPassword.tap();
      assert.equal(await unlock.getAttribute("type"), "text");
      await phone.getByRole("button", { name: "Hide password" }).tap();
      assert.equal(await unlock.getAttribute("type"), "password");
      assert.equal(await unlock.inputValue(), passwords[0]);
      await phone.locator("#unlock").fill(passwords[1]);
      await phone.locator("#unlock").press("Enter");
      await phone.getByRole("alert").waitFor();
      assert.deepEqual(await envelopeLayout(), sealedLayout);
      assert.equal(await phone.evaluate(() => window.playedSounds.length), 0);
      assert.ok(await phone.locator("#unlock").evaluate(el => el === document.activeElement));
      await phone.locator("#unlock").fill(passwords[0]);
      assert.equal(await phone.getByRole("alert").count(), 0);
      await showPassword.tap();
      await phone.evaluate(() => {
        document.querySelector("#unlock").form.requestSubmit();
        window.dispatchEvent(new Event("blur"));
      });
      await phone.waitForTimeout(400);
      assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
      assert.equal(await unlock.getAttribute("type"), "password");
      assert.equal(await unlock.inputValue(), "");
    }
    await openSavedLink(i);
    await phone.locator(".recipient").waitFor();
    assert.equal(await phone.locator(".envelope-shimmer").evaluate(el => getComputedStyle(el).animationName),
      fullMotion ? "letter-shimmer" : "none");
    assert.equal(await usesNightTheme(phone.locator(".recipient")), night);
    assert.deepEqual(await envelopeLayout(), sealedLayout);
    if (i === 0 && !requiresPasswords) {
      assert.equal(await phone.evaluate(() => window.playedSounds.length), 0);
    } else {
      await phone.waitForFunction(() => window.playedSounds.some(c => c.offset >= 8.2 && c.peak > .03));
    }
    await phone
      .getByText(names[i] + ", you’re buying a gift for…", { exact: true })
      .waitFor();
    const name = await phone.locator(".recipient").textContent();
    const giftHint = hints[names.indexOf(name)];
    const note = phone.locator(".gift-note p");
    assert.deepEqual(await note.allTextContents(), giftHint ? [giftHint] : []);
    results.push(name);
    assert.notEqual(name, names[i]);
    if (i === 1) {
      await phoneSettings.tap();
      assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
      await preferences.getByRole("radio", { name: night ? "Day" : "Night" }).check();
      await preferences.getByRole("button", { name: "Done" }).tap();
      assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
      await openSavedLink(i);
      await phone.locator(".recipient").waitFor();
      await phone.evaluate(() => window.dispatchEvent(new Event("blur")));
    } else if (i === 2) await phone.reload();
    else await phone.getByRole("button", { name: "Hide my match" }).click();
    await reveal.waitFor();
    assert.deepEqual(await envelopeLayout(), sealedLayout);
    if (i === 0) assert.ok(await reveal.evaluate(el => el === document.activeElement));
    assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
    await phone.reload();
    // The second envelope switched to the other theme in its privacy check.
    assert.equal(await usesNightTheme(phone.locator(".phone-card")), i === 1 ? !night : night);
    await phone.evaluate(() => Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async data => {
        window.shareAtOpen = { url: data.url, privateElements: document.querySelectorAll(".recipient,.gift-note").length };
      },
    }));
    await openSavedLink(i);
    assert.equal(await phone.locator(".recipient").textContent(), name);
    assert.deepEqual(await note.allTextContents(), giftHint ? [giftHint] : []);
    await phone.getByRole("button", { name: "Share envelope link" }).click();
    assert.deepEqual(await phone.evaluate(() => window.shareAtOpen), { url: link, privateElements: 0 });
  }
  assert.deepEqual(new Set(results), new Set(names));
  // Some browser automation events report the full navigation URL. Inspect
  // server-visible components and referrers separately from the local fragment.
  assert.ok(
    network.every((raw) => {
      const u = new URL(raw);
      return (
        u.origin === new URL(url).origin &&
        u.search === "" &&
        u.pathname.startsWith(new URL(url).pathname)
      );
    }),
  );
  assert.deepEqual(
    await phone.evaluate(() => [
      Object.entries(localStorage),
      sessionStorage.length,
      document.cookie,
    ]),
    [[[themeKey, night ? "night" : "day"]], 0, ""],
  );
  await phone.goto(url);
  await phone.getByRole("button", { name: "Settings", exact: true }).tap();
  await phone.getByRole("dialog", { name: "Session settings" }).getByRole("button", { name: "Done" }).tap();
  const mobileHint = phone.getByLabel("Gift hint (optional)", { exact: true });
  await mobileHint.fill("A chessboard");
  await phone.getByRole("button", { name: "Show gift hint" }).tap();
  assert.equal(await mobileHint.getAttribute("type"), "text");
  await phone.getByRole("button", { name: "Hide gift hint" }).tap();
  assert.equal(await mobileHint.getAttribute("type"), "password");
  assert.equal(await mobileHint.inputValue(), "A chessboard");
  await join(phone, "Robin", 0, false);
  const nameButton = phone.getByRole("button", { name: "Swing ornament for Robin" });
  await nameButton.getByText("Robin").tap();
  assert.equal(
    await phone.locator(".bauble-hanger").evaluate(el => el.getAnimations().length > 0),
    fullMotion,
  );
  for (const target of [nameButton, nameButton.getByText("Robin")]) {
    assert.equal(
      await target.evaluate((el) => getComputedStyle(el).webkitTapHighlightColor),
      "rgba(0, 0, 0, 0)",
    );
  }
  assert.equal(await phone.evaluate(() => getSelection().toString()), "");
  await openDeleteDialog(phone, phone.getByRole("button", { name: "Delete Robin" }), true);
  await phone.getByRole("button", { name: "Delete participant" }).tap();
  assert.ok(await phone.locator("#roster-heading").evaluate(
    (el) => el === document.activeElement,
  ));
  await mobile.close();
  await join(page, "Holly", 0, false);
  await page.reload();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  assert.equal(await usesNightTheme(page.locator(".register")), night);
  await join(page, "Holly", 0, false);
  await page.goto("about:blank");
  await page.evaluate(() => history.back());
  await page.locator(".count").waitFor();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  await join(page, "Holly", 0, false);
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  console.log(
    `Passed ${night ? "night" : "day"} / ${requiresPasswords ? "password" : "link-only"} session, QR reveals, keyboard, handoffs, layout, reset, requests and storage. Average registration including UI: ` +
      registrationMs +
      " ms.",
  );
  await context.close();
}
async function checkNameSearch() {
  const page = await browser.newPage({viewport: { width: 320, height: 740 }, reducedMotion: "reduce"});
  const names = ["Holly", "Mira", "Éva Patel", "Noel", "Ivy", "Robin", "雪", "Holly May", "Ravi", "Nina", "Sam", "Straße"];
  const search = page.getByRole("searchbox", {name: "Find your name"});
  for (const groupSize of [11, 12]) {
    await page.goto(url);
    if (groupSize === 12) {
      await page.getByRole("button", { name: "Settings" }).click();
      await page.getByRole("radio", { name: "Night" }).check();
      await page.getByRole("button", { name: "Done" }).click();
    }
    for (const name of names.slice(0, groupSize)) {
      await page.locator("#name").fill(name);
      await page.getByRole("button", {name: "Join the draw"}).click();
    }
    const draw = page.getByRole("button", {name: "Draw names"});
    const drawBounds = await draw.boundingBox();
    const listBounds = await page.locator(".ornament-rail").boundingBox();
    assert.ok(drawBounds.y + drawBounds.height <= listBounds.y);
    await draw.click();
    await page.getByRole("dialog").getByRole("button", {name: "Draw names"}).click();
    await page.getByRole("heading", {name: "Choose your name"}).waitFor();
    assert.equal(await page.locator(".choices button").count(), groupSize);
    assert.equal(await search.count(), groupSize === 12 ? 1 : 0);
  }
  await search.fill("holly");
  assert.equal(await page.locator(".choices button").count(), 2);
  await search.fill("missing");
  await page.getByText("No names match your search.").waitFor();
  await page.getByRole("button", {name: "Clear name search"}).click();
  assert.ok(await search.evaluate(el => el === document.activeElement));
  assert.equal(await page.locator(".choices button").count(), 12);
  await search.fill("STRASSE");
  assert.deepEqual(await page.locator(".choice-label strong").allTextContents(), ["Straße"]);
  await search.fill("E\u0301VA   pat");
  await page.getByRole("button", {name: "Éva Patel", exact: true}).click();
  await page.getByRole("button", {name: "Back to names"}).click();
  assert.equal(await search.inputValue(), "E\u0301VA   pat");
  assert.equal(await page.locator(".choices button:focus strong").textContent(), "Éva Patel");
  await page.keyboard.press("Enter");
  await page.locator(".match-qr").waitFor();
  await page.keyboard.press("Escape");
  assert.equal(await search.inputValue(), "");
  await search.fill("Éva");
  await page.getByRole("button", {name: "Éva Patel", exact: true}).click();
  await page.getByRole("button", {name: "Done & pass the laptop"}).click();
  assert.equal(await search.inputValue(), "");
  assert.equal(await page.locator(".choices button").count(), 12);
  await page.getByText("1 of 12 collected", {exact: true}).waitFor();
  await page.close();
}
async function checkFullRegistration() {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto(url);
  await button("Settings").click();
  await page.getByRole("switch", { name: "Require envelope passwords" }).check();
  await button("Done").click();
  async function join(name) {
    await page.locator("#name").fill(name);
    await page.locator("#password").fill("frost");
    await page.locator("#confirm").fill("frost");
    await page.locator("#confirm").press("Enter");
    await button("Delete " + name).waitFor();
  }
  for (let i = 1; i <= 50; i++) await join("Guest " + i);
  const form = page.locator(".register form");
  assert.equal(await form.locator(":enabled").count(), 0);
  assert.ok(await button("Draw names").evaluate(el => el === document.activeElement));
  await button("Delete Guest 50").click();
  await button("Delete participant").click();
  assert.equal(await form.locator(":disabled").count(), 0);
  await join("Replacement");
  assert.equal(await page.locator(".count").textContent(), "50 joined");
  await page.close();
  console.log("Passed full roster, keyboard focus, and registration after a removal.");
}

async function checkQrRecovery() {
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } });
  const reader = await browser.newPage();
  const names = ["Mira & Jo", "Robin", "Éva"];
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto(url);
  for (const name of names) {
    await page.locator("#name").fill(name);
    await page.locator("#name").press("Enter");
  }
  await button("Draw names").click();
  await page.getByRole("dialog").getByRole("button", { name: "Draw names" }).click();
  await page.evaluate(() => {
    HTMLCanvasElement.prototype.toDataURL = () => { throw new DOMException("Unavailable", "SecurityError"); };
  });
  const qr = page.locator("img.match-qr");
  const links = [];
  for (const owner of names.slice(0, 2)) {
    await button(owner).click();
    const src = await qr.getAttribute("src");
    assert.match(src, /^data:image\/svg\+xml/);
    const labels = await reader.evaluate(src => {
      const xml = new DOMParser().parseFromString(decodeURIComponent(src.slice(src.indexOf(",") + 1)), "image/svg+xml");
      return Array.from(xml.querySelectorAll("text"), label => label.textContent);
    }, src);
    assert.deepEqual(labels, ["Santa Shuffle", "SECRET SANTA ENVELOPE FOR", owner]);
    const link = await decodeQrPng(reader, src);
    assert.ok(link?.startsWith(url + "#envelope="));
    const screenshot = await qr.screenshot();
    assert.equal(await decodeQrPng(reader, "data:image/png;base64," + screenshot.toString("base64")), link);
    links.push(link);
    await button("Done & pass the laptop").click();
    await page.evaluate(() => { HTMLCanvasElement.prototype.getContext = () => null; });
  }
  // The preview serves the same app at this address, with its usual relative assets.
  await page.evaluate(() => history.replaceState(null, "", new URL("winter".repeat(410), location.href)));
  await button(names[2]).click();
  assert.equal(await qr.count(), 0);
  const link = await page.getByRole("link", { name: "Open my envelope in a new tab" }).getAttribute("href");
  assert.equal(link.split("#")[0], page.url());
  links.push(link);
  await button("Done & pass the laptop").click();
  await page.getByRole("heading", { name: "All envelopes collected" }).waitFor();
  await page.close();
  const recipients = [];
  for (const [i, saved] of links.entries()) {
    await reader.goto(saved);
    await reader.getByRole("heading", { name: "An envelope for " + names[i] }).waitFor();
    await reader.getByRole("button", { name: "Reveal my match" }).click();
    const match = await reader.locator(".recipient").textContent();
    assert.notEqual(match, names[i]);
    recipients.push(match);
  }
  assert.deepEqual(new Set(recipients), new Set(names));
  await reader.close();
  console.log("Passed labelled QR exports with restricted canvas and collection by link beyond QR capacity.");
}

async function checkLongEnvelope() {
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true, reducedMotion: "reduce",
  });
  const button = name => page.getByRole("button", { name, exact: true });
  await page.goto(url);
  await button("Settings").tap();
  await page.getByRole("switch", { name: "Require envelope passwords" }).check();
  await button("Done").tap();
  const owner = "Christopher Alexander Michael Joseph Montgomery Singh";
  const gift = "A hardcover edition of The Hobbit with illustrations, or a small magnetic chess set for travelling.";
  for (const name of [owner, "W".repeat(60), "M".repeat(60)]) {
    await page.locator("#name").fill(name);
    await page.locator("#gift-hint").fill(gift);
    await page.locator("#password").fill("frost");
    await page.locator("#confirm").fill("frost");
    await button("Join the draw").tap();
    await button("Delete " + name).waitFor();
  }
  await page.locator("#password").fill("unused");
  await button("Draw names").tap();
  await button("Discard entry and draw names").tap();
  await button(owner).tap();
  const link = await decodeQrPng(page, await page.locator(".match-qr").getAttribute("src"));
  assert.ok(link?.startsWith(url + "#envelope="));
  await page.goto(link);
  const unlock = page.locator("#unlock");
  const position = await button("Reveal my match").boundingBox();
  const field = await unlock.boundingBox();
  assert.ok(field.y > 0 && field.y + field.height <= position.y && position.y + position.height <= 568);
  await unlock.fill("frost");
  await button("Reveal my match").tap();
  await button("Scroll for more").waitFor();
  assert.deepEqual(await button("Hide my match").boundingBox(), position);
  await button("Scroll for more").tap();
  await button("Back to top").waitFor();
  assert.equal(await page.locator(".gift-note p").textContent(), gift);
  assert.ok(await page.locator(".gift-note p").evaluate(el => {
    const viewport = el.closest(".envelope-scroll").getBoundingClientRect();
    const hint = el.getBoundingClientRect();
    return hint.top >= viewport.top && hint.bottom <= viewport.bottom;
  }));
  await button("Back to top").tap();
  await button("Scroll for more").waitFor();
  await button("Hide my match").tap();
  assert.equal(await page.locator(".recipient,.gift-note").count(), 0);
  assert.equal(await unlock.inputValue(), "");
  assert.deepEqual(await button("Reveal my match").boundingBox(), position);
  // After scrolling to the controls on a short screen, the reveal must bring
  // the match into view while keeping the privacy button within reach.
  await page.emulateMedia({ reducedMotion });
  await page.setViewportSize({ width: 844, height: 390 });
  await unlock.fill("frost");
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await button("Reveal my match").tap();
  await page.locator(".recipient").waitFor();
  assert.ok(await page.locator(".recipient").evaluate(el => el.getBoundingClientRect().top >= 0));
  assert.equal(await page.locator(".recipient").evaluate(el => getComputedStyle(el).animationName),
    fullMotion ? "letter-shimmer" : "none");
  assert.ok(await button("Hide my match").evaluate(el => el.getBoundingClientRect().bottom <= innerHeight));
  await page.close();
  console.log("Passed small-screen password, long recipient and gift hint, scroll controls and stable card size.");
}

async function checkGiftHintPeek() {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.clock.pauseAt(new Date("2026-01-01T00:01:00Z"));
  await page.goto(url);
  const hint = page.getByLabel("Gift hint (optional)", { exact: true });
  const show = page.getByRole("button", { name: "Show gift hint", exact: true });
  await hint.fill("Chess");
  await show.tap();
  await page.getByText("Your hint will hide again in half a second.", { exact: true }).waitFor();
  await page.clock.fastForward(250);
  await hint.press("End");
  await hint.pressSequentially("board");
  await page.clock.fastForward(249);
  assert.equal(await hint.getAttribute("type"), "text");
  await page.clock.fastForward(1);
  assert.equal(await hint.getAttribute("type"), "password");
  assert.equal(await hint.inputValue(), "Chessboard");

  await show.tap();
  await page.clock.fastForward(250);
  await hint.press("Escape");
  assert.equal(await hint.getAttribute("type"), "password");
  await show.tap();
  await page.clock.fastForward(250);
  assert.equal(await hint.getAttribute("type"), "text", "A new peek gets its own half second");
  await hint.press("Tab");
  assert.equal(await hint.getAttribute("type"), "password");
  await show.tap();
  await hint.clear();
  await hint.pressSequentially("Book");
  assert.equal(await hint.getAttribute("type"), "password");

  await page.getByRole("button", { name: "Settings" }).tap();
  await page.getByRole("switch", { name: "Require envelope passwords" }).check();
  await page.getByRole("button", { name: "Done", exact: true }).tap();
  const password = page.getByLabel("Envelope password", { exact: true });
  await password.fill("frost");
  await show.tap();
  await page.getByRole("button", { name: "Show password", exact: true }).tap();
  await page.clock.fastForward(3000);
  assert.equal(await password.getAttribute("type"), "text", "Only gift hints have a peek timer");
  await page.close();
}
try {
  await checkRememberedTheme();
  await checkGiftHintPeek();
  await checkLongEnvelope();
  for (const night of [false, true]) {
    await runFlow(false, night);
    await runFlow(true, night);
  }
  await checkNameSearch();
  await checkFullRegistration();
  await checkQrRecovery();
} finally {
  await browser.close();
}
