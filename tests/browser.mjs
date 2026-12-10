import assert from "node:assert/strict";
import jsQR from "jsqr";
import { chromium } from "playwright-core";

const url = process.env.PREVIEW_URL || "http://127.0.0.1:4173/holiday/";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
});
try {
  const context = await browser.newContext({
    viewport: { width: 1366, height: 768 },
    reducedMotion:
      process.env.TEST_DRAW_MOTION === "full" ? "no-preference" : "reduce",
  });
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
  const button = (name) => page.getByRole("button", { name, exact: true });
  assert.ok(await button("Draw names").isDisabled());
  for (const [width, height] of [
    [1440, 900],
    [1280, 720],
    [390, 844],
    [1366, 768],
  ]) {
    await page.setViewportSize({ width, height });
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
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
  await page.keyboard.press("Enter");
  await page.getByRole("dialog").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(
    await button("How to play").evaluate((e) => e === document.activeElement),
  );
  assert.ok(requests.every((r) => r.startsWith(url)));
  const staticRequests = requests.length;
  const names = ["Holly", "<b>雪</b> May Li Yu Evergreen", "P".repeat(60)];
  const hints = ["A jasmine tea sampler 🍵", "", "<b>A pocket sketchbook</b>"];
  const passwords = ["frost", "🍪star", " hol "];
  async function join(name, i) {
    await page.locator("#name").fill(name);
    await page.getByLabel("Gift hint", { exact: false }).fill(hints[i]);
    await page
      .getByLabel("Envelope password", { exact: true })
      .fill(passwords[i]);
    await page
      .getByLabel("Confirm envelope password", { exact: true })
      .fill(passwords[i]);
    await page.locator("#confirm").press("Enter");
    await button("Delete " + name).waitFor();
    assert.equal(await page.locator("#password").inputValue(), "");
    assert.equal(await page.locator("#gift-hint").inputValue(), "");
  }
  const start = performance.now();
  for (const [i, name] of names.entries()) {
    await join(name, i);
    assert.equal(await button("Draw names").isEnabled(), i + 1 >= 3);
  }
  const registrationMs = Math.round((performance.now() - start) / names.length);
  const ornament = page.locator(".ornament-slot").first();
  await ornament.locator(".bauble-name").hover();
  await ornament.locator(".bauble-name").press("Enter");
  assert.equal(await page.getByRole("dialog").count(), 0);
  assert.equal(await page.locator(".count").textContent(), "3 joined");
  await button("Delete " + names[2]).click();
  await button("Cancel").click();
  assert.equal(await page.locator(".ornament-slot").count(), 3);
  await button("Delete " + names[2]).click();
  await button("Delete participant").click();
  assert.ok(await button("Draw names").isDisabled());
  await join(names[2], 2);
  await button("Draw names").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Draw names" })
    .click();
  const shuffle = page.locator(".shuffle-scene");
  await shuffle.waitFor();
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
  if (process.env.TEST_DRAW_MOTION === "full") {
    assert.ok(
      await cards.first().evaluate((el) => el.getAnimations().length > 0),
    );
  } else {
    assert.equal(
      await cards.first().evaluate((el) => el.getAnimations().length),
      0,
    );
  }
  await page.getByRole("heading", { name: "Choose your name" }).waitFor();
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
  const links = [];
  for (let i = 0; i < names.length; i++) {
    await choose(i);
    const qr = page.getByRole("img", { name: /Private envelope QR/ });
    await qr.waitFor();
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
    const pixels = await qr.evaluate(async (image) => {
      await image.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = Math.round(
        image.getBoundingClientRect().width,
      );
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      return {
        bytes: Array.from(
          ctx.getImageData(0, 0, canvas.width, canvas.height).data,
        ),
        size: canvas.width,
      };
    });
    const decoded = jsQR(
      Uint8ClampedArray.from(pixels.bytes),
      pixels.size,
      pixels.size,
    );
    assert.ok(
      decoded &&
        [2, 3].some((v) =>
          decoded.data.startsWith(url + "#envelope=v" + v + "."),
        ),
    );
    for (const hint of hints.filter(Boolean))
      assert.ok(!snapshot.includes(hint));
    links.push(decoded.data);
    if (i === 0) await page.keyboard.press("Escape");
    else if (i === 1)
      await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    else await button("Done & pass the laptop").click();
    await page.getByRole("heading", { name: "Choose your name" }).waitFor();
    assert.equal(await qr.count(), 0);
  }
  await button("End session").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "End session" })
    .click();
  await button("Join the draw").waitFor();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  assert.equal(page.url(), url);
  assert.deepEqual(
    requests.slice(staticRequests).map((raw) => new URL(raw).pathname),
    [],
  );
  assert.deepEqual(
    await page.evaluate(async () => [
      localStorage.length,
      sessionStorage.length,
      document.cookie,
      (await indexedDB.databases()).length,
      (await caches.keys()).length,
      (await navigator.serviceWorker.getRegistrations()).length,
    ]),
    [0, 0, "", 0, 0, 0],
  );
  assert.deepEqual(logs, []);
  assert.deepEqual(faults, []);
  // Open saved QR links AFTER the host is reset, in a different browser profile.
  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
  });
  const phone = await mobile.newPage();
  const network = [];
  phone.on("request", (r) => network.push(r.url()));
  const results = [];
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
    await phone.locator("#unlock").waitFor();
    assert.equal(await phone.locator(".recipient,.choices").count(), 0);
    if (i === 0) {
      await phone.locator("#unlock").fill(passwords[1]);
      await phone.locator("#unlock").press("Enter");
      await phone.getByRole("alert").waitFor();
      await phone.locator("#unlock").fill(passwords[0]);
      await phone.evaluate(() => {
        document.querySelector("#unlock").form.requestSubmit();
        window.dispatchEvent(new Event("blur"));
      });
      await phone.waitForTimeout(400);
      assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
    }
    await phone.locator("#unlock").fill(passwords[i]);
    await phone.locator("#unlock").press("Enter");
    await phone.locator(".recipient").waitFor();
    await phone
      .getByText(names[i] + ", you’re buying a gift for…", { exact: true })
      .waitFor();
    const name = await phone.locator(".recipient").textContent();
    const giftHint = hints[names.indexOf(name)];
    const note = phone.locator(".gift-note p");
    assert.deepEqual(await note.allTextContents(), giftHint ? [giftHint] : []);
    results.push(name);
    assert.notEqual(name, names[i]);
    if (i === 1)
      await phone.evaluate(() => window.dispatchEvent(new Event("blur")));
    else if (i === 2) await phone.reload();
    else await phone.getByRole("button", { name: "Hide my match" }).click();
    await phone.locator("#unlock").waitFor();
    assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
    await phone.reload();
    await phone.locator("#unlock").fill(passwords[i]);
    await phone.locator("#unlock").press("Enter");
    assert.equal(await phone.locator(".recipient").textContent(), name);
    assert.deepEqual(await note.allTextContents(), giftHint ? [giftHint] : []);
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
      localStorage.length,
      sessionStorage.length,
      document.cookie,
    ]),
    [0, 0, ""],
  );
  await mobile.close();
  await join("Holly", 0);
  await page.reload();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  await join("Holly", 0);
  await page.goto("about:blank");
  await page.evaluate(() => history.back());
  await page.locator(".count").waitFor();
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  await join("Holly", 0);
  await page.evaluate(() =>
    window.dispatchEvent(
      new PageTransitionEvent("pageshow", { persisted: true }),
    ),
  );
  assert.equal(await page.locator(".count").textContent(), "0 joined");
  console.log(
    "Passed production Chrome flow, keyboard, handoffs, narrow and laptop layouts, reset, requests and storage. Average registration including UI: " +
      registrationMs +
      " ms.",
  );
} finally {
  await browser.close();
}
