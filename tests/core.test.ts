import test from "node:test";
import assert from "node:assert/strict";
import { Session, cleanName } from "../src/game/session.ts";
import { drawRecipients, randomBelow } from "../src/game/draw.ts";
import * as cryptoOps from "../src/envelopes/crypto.ts";

const fake = {
  prepareKey: async () => ({}) as cryptoOps.BoundKey,
  seal: async (_key: unknown, to: string) => "encrypted-fixture-" + to,
};
const phrase = " event phrase ";
test("session subscribers see stable public snapshots throughout a draw and reset", async () => {
  const game = new Session(fake);
  const snapshots: ReturnType<typeof game.getSnapshot>[] = [];
  const unsubscribe = game.subscribe(() => snapshots.push(game.getSnapshot()));
  const initial = game.getSnapshot();
  game.setRequirePasswords(true);
  const configured = game.getSnapshot();
  assert.notEqual(configured, initial);
  assert.equal(configured, game.getSnapshot());

  await game.join("Holly", phrase, phrase, "Private gift hint");
  const joined = game.getSnapshot();
  assert.deepEqual(snapshots.map((snapshot) => snapshot.phase), ["setup", "joining", "setup"]);
  assert.equal(joined.canChangePasswords, false);
  assert.deepEqual(Object.keys(joined.roster[0]).sort(), ["collected", "id", "name"]);
  assert.deepEqual(configured.roster, []);
  await game.join("Snow", phrase, phrase);
  await game.join("Pine", phrase, phrase);
  await game.draw();
  assert.deepEqual(snapshots.slice(-2).map((snapshot) => snapshot.phase), ["drawing", "ready"]);
  game.markCollected(joined.roster[0].id);
  assert.equal(game.getSnapshot().roster[0].collected, true);
  assert.equal(joined.roster[0].collected, false);
  game.reset();
  assert.deepEqual(snapshots.at(-1), initial);
  const count = snapshots.length;
  unsubscribe();
  game.setRequirePasswords(true);
  assert.equal(snapshots.length, count);
});

async function addFour(game: Session) {
  for (const name of ["Holly", "Snow", "Pine", "Robin"])
    await game.join(name, phrase, phrase);
}
function gate<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}
for (const playerCount of [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 50]) {
  test(`${playerCount} players each give once, receive once and draw someone else`, () => {
    const players = Array.from({ length: playerCount }, (_, i) => `Player ${i + 1}`);
    const expectedRecipients = players.toSorted();

    for (let round = 1; round <= 250; round++) {
      const recipients = drawRecipients([...players]);
      assert.equal(recipients.length, playerCount, `Draw ${round}: one recipient per giver`);
      assert.deepEqual(recipients.toSorted(), expectedRecipients, `Draw ${round}: every player receives once`);
      for (const [i, giver] of players.entries()) {
        assert.notEqual(recipients[i], giver, `Draw ${round}: ${giver} drew themselves`);
      }
    }
  });
}

test("drawing retries self-matches and allows reciprocal pairs", () => {
  assert.throws(() => drawRecipients(["a", "b", "c", "d"], (n) => n - 1));
  const picks = [2, 2, 0];
  assert.deepEqual(
    drawRecipients(["a", "b", "c", "d"], () => picks.shift()!),
    ["b", "a", "d", "c"],
  );
});
test("randomBelow rejects incomplete high-end bucket", (t) => {
  const values = [0xffffffff, 7];
  t.mock.method(crypto, "getRandomValues", (arr: Uint32Array) => {
    arr[0] = values.shift()!;
    return arr;
  });
  assert.equal(randomBelow(3), 1);
  assert.equal(values.length, 0);
});
test("pasted invisible characters cannot create blank or duplicate roster entries", async () => {
  const game = new Session(fake);
  for (const value of ["\u200b", " \u2060\u200f ", "\u2800", "\u0301\ufe0f", "\u200d\u200c"]) {
    await assert.rejects(game.join(value), { field: "participantName" });
  }
  assert.equal(game.canChangePasswords, true);
  assert.equal(await game.join("\u200bRiya\u2060"), "Riya");
  for (const value of ["Riya\u200b", "R\u200diya", "\u202aRIYA\u202c", "Ri\ufe0fya"]) {
    await assert.rejects(game.join(value), /on the list/);
  }
  for (const name of ["अविनाश", "علی\u200cرضا", "👩‍🎨"]) {
    assert.equal(await game.join(name), name);
  }
  assert.equal(game.roster().length, 4);
});

test("normalization, password bounds, roster cap, public editing and lock", async () => {
  assert.deepEqual(cleanName("  Éva   May "), cleanName("Éva May"));
  assert.equal(cleanName("E\u0301va").nameKey, cleanName("ÉVA").nameKey);
  assert.throws(() => cleanName("🎄".repeat(61)));
  const game = new Session(fake);
  game.setRequirePasswords(true);
  await assert.rejects(game.draw());
  for (const password of ["😀".repeat(4), "😀".repeat(129)])
    await assert.rejects(game.join("雪", password, password));
  await assert.rejects(game.join("雪", phrase, phrase.trim()));
  await assert.rejects(
    game.join("雪", phrase, phrase, "a".repeat(101)),
    /gift hint/,
  );
  await game.join("🎄".repeat(60), "😀".repeat(5), "😀".repeat(5));
  const id = game.roster()[0].id;
  game.rename(id, " Éva ");
  await assert.rejects(game.join("éva", phrase, phrase));
  await game.join("<b>snow</b>", phrase, phrase);
  assert.throws(() => game.rename(game.roster()[1].id, "ÉVA"));
  await assert.rejects(game.draw());
  game.remove(id);
  assert.equal(game.roster()[0].name, "<b>snow</b>");
  for (let i = 1; i < 50; i++) await game.join("Elf " + i, phrase, phrase);
  await assert.rejects(game.join("extra", phrase, phrase));
  const before = game.roster();
  await game.draw();
  game.rename(before[0].id, "New");
  game.remove(before[1].id);
  assert.deepEqual(game.roster(), before);
  await assert.rejects(game.draw());
});
test("portable envelopes authenticate the recipient, key, owner context and version", async () => {
  const sid = crypto.randomUUID(),
    id = crypto.randomUUID();
  const key = await cryptoOps.prepareKey(phrase, sid, id);
  const other = await cryptoOps.prepareKey(phrase, sid, crypto.randomUUID());
  assert.notDeepEqual(key.salt, other.salt);
  assert.notDeepEqual(
    await crypto.subtle.exportKey("raw", key.publicKey),
    await crypto.subtle.exportKey("raw", other.publicKey),
  );
  const name = "🎄".repeat(60);
  const owner = "雪".repeat(60);
  const fragment = await cryptoOps.seal(key, name, owner);
  assert.deepEqual(cryptoOps.describeEnvelope(fragment), { owner, requiresPassword: true });
  assert.deepEqual(await cryptoOps.openEnvelope(fragment, phrase), {
    name,
    hint: "",
  });
  const hint = "🎁".repeat(100);
  const withHint = await cryptoOps.seal(key, name, owner, hint);
  assert.deepEqual(cryptoOps.describeEnvelope(withHint), { owner, requiresPassword: true });
  assert.deepEqual(await cryptoOps.openEnvelope(withHint, phrase), {
    name,
    hint,
  });
  await assert.rejects(
    cryptoOps.openEnvelope(withHint.replace("=v3.", "=v2."), phrase),
  );
  await assert.rejects(cryptoOps.openEnvelope(fragment, phrase.trim()));
  const encoded = fragment.slice(cryptoOps.envelopePrefix.length);
  const offset = 1 + Buffer.byteLength(owner);
  for (const index of [0, offset, offset + 32, offset + 48, offset + 64, -1]) {
    const bytes = Buffer.from(encoded, "base64url");
    bytes[index < 0 ? bytes.length - 1 : index] ^= 1;
    await assert.rejects(
      cryptoOps.openEnvelope(
        cryptoOps.envelopePrefix + bytes.toString("base64url"),
        phrase,
      ),
    );
  }
  const relabelled = Buffer.from(encoded, "base64url");
  relabelled.set(Buffer.from("雲"), 1);
  const changed = cryptoOps.envelopePrefix + relabelled.toString("base64url");
  assert.notEqual(cryptoOps.describeEnvelope(changed)?.owner, owner);
  await assert.rejects(cryptoOps.openEnvelope(changed, phrase));
  for (const invalid of [
    "#envelope=v3." + encoded,
    "#envelope=v1.?",
    "#envelope=v1.a",
    fragment.repeat(5),
  ])
    await assert.rejects(cryptoOps.openEnvelope(invalid, phrase));
});
test("failed registration and partial encryption never commit, retry works", async () => {
  let fail = true,
    count = 0;
  const game = new Session({
    ...fake,
    prepareKey: async () => {
      if (fail) throw Error();
      return fake.prepareKey();
    },
    seal: async (...args: Parameters<typeof fake.seal>) => {
      if (++count === 2) throw Error();
      return fake.seal(...args);
    },
  });
  game.setRequirePasswords(true);
  await assert.rejects(game.join("Snow", phrase, phrase));
  assert.equal(game.canChangePasswords, true);
  assert.deepEqual(game.roster(), []);
  fail = false;
  await addFour(game);
  await assert.rejects(game.draw());
  assert.equal(game.phase, "setup");
  const first = game.roster()[0];
  assert.throws(() => game.envelope(first.id));
  await game.draw();
  const saved = game.envelope(first.id);
  game.markCollected(first.id);
  assert.equal(game.envelope(first.id), saved);
  assert.equal(game.roster()[0].collected, true);
  game.reset();
  assert.throws(() => game.envelope(first.id));
});
test("pending joins and draws reject duplicates and cannot commit after reset", async () => {
  const key = gate<cryptoOps.BoundKey>();
  const game = new Session({ ...fake, prepareKey: () => key.promise });
  game.setRequirePasswords(true);
  const joining = game.join("Snow", phrase, phrase);
  game.setRequirePasswords(false);
  assert.equal(game.requiresPasswords, true);
  await assert.rejects(game.join("Snow", phrase, phrase));
  game.reset();
  key.resolve(await fake.prepareKey());
  await joining;
  assert.equal(game.requiresPasswords, false);
  assert.equal(game.canChangePasswords, true);
  assert.deepEqual(game.roster(), []);
  const cipher = gate<string>(),
    group = new Session({ ...fake, seal: () => cipher.promise });
  await addFour(group);
  const drawing = group.draw();
  await assert.rejects(group.draw());
  group.reset();
  cipher.resolve("fixture");
  await drawing;
  assert.deepEqual(group.roster(), []);
  assert.equal(group.phase, "setup");
});

test("first join locks the session choice until reset, even after the roster is emptied", async () => {
  const game = new Session();
  for (const enabled of [false, true]) {
    assert.equal(game.requiresPasswords, false);
    assert.ok(game.canChangePasswords);
    game.setRequirePasswords(enabled);
    await assert.rejects(game.join(""));
    assert.ok(game.canChangePasswords);
    if (enabled) await assert.rejects(game.join("Robin"));
    await game.join("Robin", enabled ? phrase : "", enabled ? phrase : "");
    game.remove(game.roster()[0].id);
    game.setRequirePasswords(!enabled);
    assert.equal(game.requiresPasswords, enabled);
    assert.equal(game.canChangePasswords, false);
    game.reset();
  }
});

test("link-only envelopes open independently and reject damaged or relabelled links", async () => {
  const owner = "雪".repeat(60);
  const name = "🎄".repeat(60);
  for (const hint of ["", "🎁".repeat(100)]) {
    const link = await cryptoOps.seal(null, name, owner, hint);
    assert.equal(cryptoOps.needsEnvelopePassword(link), false);
    assert.deepEqual(cryptoOps.describeEnvelope(link), { owner, requiresPassword: false });
    assert.deepEqual(await cryptoOps.openEnvelope(link), { name, hint });
    assert.notEqual(link, await cryptoOps.seal(null, name, owner, hint));
    const [prefix, data] = link.split(".");
    for (const index of [1, 1 + Buffer.byteLength(owner), -1]) {
      const bytes = Buffer.from(data, "base64url");
      if (index === 1) bytes.set(Buffer.from("雲"), 1);
      else bytes[index < 0 ? bytes.length - 1 : index] ^= 1;
      await assert.rejects(cryptoOps.openEnvelope(prefix + "." + bytes.toString("base64url")));
    }
    await assert.rejects(cryptoOps.openEnvelope(link.slice(0, -5)));
    await assert.rejects(cryptoOps.openEnvelope(link.replace("=v4.", "=v2.")));
  }
  const key = await cryptoOps.prepareKey(phrase, crypto.randomUUID(), crypto.randomUUID());
  const protectedLink = await cryptoOps.seal(key, name, owner);
  assert.equal(cryptoOps.needsEnvelopePassword(protectedLink), true);
  await assert.rejects(cryptoOps.openEnvelope(protectedLink));
  await assert.rejects(cryptoOps.openEnvelope(protectedLink.replace("=v2.", "=v4.")));
});

test("saved unlabelled v1 envelopes still open", async () => {
  const legacy =
    "#envelope=v1.5dbsdCi-RaeA2TaoCxl1ALKVvIGZXET3gGSpkJpqdNUg5LEtt5YFI8Hh2_VrjnRJlHcUyba4ff9VRFWuAJqRY10jt7F_odjtnzVhaBySiSfeI3an2MzWyc6IvQsQMZD96-M-RDQ9Z-T4ZXJbk588Iq9ojWDdpLL-3Ix6m52ovXoHcROb5PBcYfvorfhYodByNL3u76hiE69uFaNtE3HRNFbG040BFG8cMUaC-V9vkKPYlXWhayYZb-i50JVHqVeDzq8yA-6dzW6wMTD9wx21OusiuDfrsMIaBORgqcZEpAs1vesjYHnDbLtJA5BnCjnGdJ62EbfFWrbw5XFGLk4cyz6uyuiCPQtye39UB3yvZIqSIHCmG4mwXNx5o1lDjtLc5UmqkntjKUq6NOF6gZgnb_SLR_zLYvIMf5S9nScKpWBYYTo3";
  assert.deepEqual(cryptoOps.describeEnvelope(legacy), { owner: null, requiresPassword: true });
  assert.deepEqual(await cryptoOps.openEnvelope(legacy, "legacy test phrase"), {
    name: "Fictional Robin",
    hint: "",
  });
});

test("unreadable links are identified before showing the envelope controls", async () => {
  const incomplete = Buffer.from([1, 65, 0]).toString("base64url");
  for (const fragment of [
    "#envelope=",
    "#envelope=v1.?",
    ...["v1", "v2", "v3", "v4", "v5"].map((version) => `#envelope=${version}.${incomplete}`),
  ]) {
    assert.equal(cryptoOps.describeEnvelope(fragment), null);
    await assert.rejects(cryptoOps.openEnvelope(fragment, phrase));
  }
});
