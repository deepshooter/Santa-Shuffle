import assert from "node:assert/strict";
import jsQR from "jsqr";
import { chromium } from "playwright-core";

const url = process.env.PREVIEW_URL || "http://127.0.0.1:4173/holiday/";
const browser = await chromium.launch({
  channel: process.env.CHROME_CHANNEL || "chrome",
  headless: true,
  ignoreDefaultArgs: ["--disable-back-forward-cache"],
});
async function runFlow(requiresPasswords) {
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
  const settings = button("Settings");
  const settingsDialog = page.getByRole("dialog", { name: "Session settings" });
  const toggle = settingsDialog.getByRole("switch", { name: "Require envelope passwords" });
  assert.equal(await page.getByRole("switch").count(), 0);
  await page.keyboard.press("Tab");
  assert.ok(await settings.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Enter");
  await settingsDialog.waitFor();
  assert.equal(await toggle.isChecked(), false);
  assert.equal(await page.locator("#password,#confirm").count(), 0);
  await page.keyboard.press("Space");
  assert.ok(await toggle.isChecked());
  if (!requiresPasswords) await toggle.uncheck();
  await page.keyboard.press("Escape");
  assert.ok(await settings.evaluate((el) => el === document.activeElement));
  if (requiresPasswords) {
    await page.locator("#name").fill("Holly");
    await page.locator("#password").fill(passwords[0]);
    await page.locator("#confirm").fill(passwords[0]);
    await button("Show password").click();
    await page.evaluate(() => window.dispatchEvent(new Event("blur")));
    assert.equal(await page.locator("#name").inputValue(), "Holly");
    assert.equal(await page.locator("#password").getAttribute("type"), "password");
    assert.equal(await page.locator("#password").inputValue(), "");
    assert.equal(await page.locator("#confirm").inputValue(), "");
  }
  async function join(page, name, i, protectedEntry = requiresPasswords) {
    await page.locator("#name").fill(name);
    await page.getByLabel("Gift hint", { exact: false }).fill(hints[i]);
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
    assert.equal(await page.locator("#gift-hint").inputValue(), "");
  }
  const start = performance.now();
  for (const [i, name] of names.entries()) {
    await join(page, name, i);
    if (i === 0) {
      await settings.click();
      assert.ok(await toggle.isDisabled());
      assert.equal(await toggle.isChecked(), requiresPasswords);
      await settingsDialog.getByRole("button", { name: "Done" }).click();
    }
    assert.equal(await button("Draw names").isEnabled(), i + 1 >= 3);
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
  await ornament.locator(".bauble-name").hover();
  await ornament.locator(".bauble-name").press("Enter");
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
        (requiresPasswords ? [2, 3] : [4]).some((v) =>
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
  await settings.click();
  assert.ok(await toggle.isEnabled());
  assert.equal(await toggle.isChecked(), false);
  await settingsDialog.getByRole("button", { name: "Done" }).click();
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
    isMobile: true,
    hasTouch: true,
  });
  const phone = await mobile.newPage();
  const network = [];
  phone.on("request", (r) => network.push(r.url()));
  const results = [];
  const reveal = phone.getByRole("button", { name: "Reveal my match" });
  async function openSavedLink(i) {
    if (requiresPasswords) await phone.locator("#unlock").fill(passwords[i]);
    await reveal.click();
  }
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
    assert.equal(await phone.locator("#unlock").count(), requiresPasswords ? 1 : 0);
    assert.equal(await phone.locator(".recipient,.choices").count(), 0);
    if (i === 0 && requiresPasswords) {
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
    await openSavedLink(i);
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
    await reveal.waitFor();
    assert.equal(await phone.locator(".recipient,.gift-note").count(), 0);
    await phone.reload();
    await openSavedLink(i);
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
  await phone.goto(url);
  await phone.getByRole("button", { name: "Settings", exact: true }).tap();
  await phone.getByRole("dialog", { name: "Session settings" }).getByRole("button", { name: "Done" }).tap();
  await join(phone, "Robin", 0, false);
  const nameButton = phone.getByRole("button", { name: "Swing ornament for Robin" });
  await nameButton.getByText("Robin").tap();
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
    `Passed ${requiresPasswords ? "password" : "link-only"} session, QR reveals, keyboard, handoffs, layout, reset, requests and storage. Average registration including UI: ` +
      registrationMs +
      " ms.",
  );
  await context.close();
}
try {
  await runFlow(false);
  await runFlow(true);
} finally {
  await browser.close();
}
