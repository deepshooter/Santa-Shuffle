import * as encryption from "./crypto.ts";
import { drawRecipients } from "./draw.ts";

type Person = { id: string; name: string; collected: boolean };
type Entry = Person & {
  nameKey: string;
  hint: string;
  key: encryption.BoundKey | null;
};
type Phase = "setup" | "joining" | "drawing" | "ready";

export function cleanName(raw: string) {
  const name = raw.trim().replace(/\s+/gu, " ");
  if (!name || [...name].length > 60)
    throw Error("Use a name between 1 and 60 characters.");
  return {
    name,
    nameKey: name
      .normalize("NFKC")
      .toUpperCase()
      .toLowerCase()
      .normalize("NFKC"),
  };
}
export class Session {
  #phase: Phase = "setup";
  #requiresPasswords = false;
  #hasJoined = false;
  #records: Entry[] = [];
  #sealed = new Map<string, string>();
  #id = crypto.randomUUID();
  #generation = 0;
  #crypto: Pick<typeof encryption, "prepareKey" | "seal">;
  constructor(
    operations: Pick<typeof encryption, "prepareKey" | "seal"> = encryption,
  ) {
    this.#crypto = operations;
  }
  get phase() {
    return this.#phase;
  }
  get requiresPasswords() {
    return this.#requiresPasswords;
  }
  get canChangePasswords() {
    return !this.#hasJoined && this.#phase === "setup";
  }
  setRequirePasswords(enabled: boolean) {
    if (this.canChangePasswords) this.#requiresPasswords = enabled;
  }
  roster(): Person[] {
    return this.#records.map(({ id, name, collected }) => ({
      id,
      name,
      collected,
    }));
  }
  #name(raw: string, except?: string) {
    const value = cleanName(raw);
    if (
      this.#records.some((p) => p.id !== except && p.nameKey === value.nameKey)
    )
      throw Error("That name is on the list. Add an initial or surname.");
    return value;
  }
  async join(
    raw: string,
    password = "",
    confirmation = "",
    giftHint = "",
  ) {
    if (this.#phase !== "setup" || this.#records.length >= 50)
      throw Error("You can add up to 50 people before the draw.");
    const name = this.#name(raw);
    const hint = giftHint.trim();
    if ([...hint].length > encryption.maxHintLength)
      throw Error(
        `Keep your gift hint to ${encryption.maxHintLength} characters.`,
      );
    if (this.#requiresPasswords) {
      if ([...password].length < 5 || [...password].length > 128)
        throw Error("Choose an envelope password between 5 and 128 characters.");
      if (password !== confirmation)
        throw Error("Your passwords don’t match. Please enter them again.");
    }
    const generation = this.#generation;
    const id = crypto.randomUUID();
    this.#phase = "joining";
    try {
      const key = this.#requiresPasswords
        ? await this.#crypto.prepareKey(password, this.#id, id)
        : null;
      if (generation !== this.#generation) return;
      this.#records.push({ ...name, id, key, hint, collected: false });
      this.#hasJoined = true;
      return name.name;
    } finally {
      if (generation === this.#generation) this.#phase = "setup";
    }
  }
  rename(id: string, raw: string) {
    const p = this.#records.find((p) => p.id === id);
    if (this.#phase === "setup" && p) Object.assign(p, this.#name(raw, id));
  }
  remove(id: string) {
    if (this.#phase === "setup")
      this.#records = this.#records.filter((p) => p.id !== id);
  }
  async draw() {
    if (this.#phase !== "setup" || this.#records.length < 3)
      throw Error("Add at least three people before drawing.");
    const generation = this.#generation;
    this.#phase = "drawing";
    try {
      const recipients = drawRecipients(this.#records.map((p) => p.id));
      const entries = new Map(this.#records.map((p) => [p.id, p]));
      const pending = this.#records.map((giver, i) => {
        const recipient = entries.get(recipients[i])!;
        return this.#crypto.seal(
          giver.key,
          recipient.name,
          giver.name,
          recipient.hint,
        );
      });
      recipients.length = 0;
      const sealed = await Promise.all(pending);
      if (generation !== this.#generation) return;
      this.#sealed = new Map(this.#records.map((p, i) => [p.id, sealed[i]]));
      for (const person of this.#records) person.hint = "";
      this.#phase = "ready";
    } catch (error) {
      if (generation === this.#generation) this.#phase = "setup";
      throw error;
    }
  }
  envelope(id: string) {
    if (this.#phase !== "ready") throw Error("Draw names first.");
    const fragment = this.#sealed.get(id);
    if (!fragment) throw Error("Unknown participant.");
    return fragment;
  }
  markCollected(id: string) {
    const person = this.#records.find((p) => p.id === id);
    if (this.#phase === "ready" && person) person.collected = true;
  }
  reset() {
    this.#generation++;
    this.#requiresPasswords = false;
    this.#hasJoined = false;
    this.#records = [];
    this.#sealed.clear();
    this.#id = crypto.randomUUID();
    this.#phase = "setup";
  }
}
