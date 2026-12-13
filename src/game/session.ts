import * as encryption from "../envelopes/crypto.ts";
import { drawRecipients } from "./draw.ts";

export type Participant = { id: string; name: string; collected: boolean };
export const minParticipants = 3;
export const maxParticipants = 50;
type Entry = Participant & {
  nameKey: string;
  hint: string;
  key: encryption.BoundKey | null;
};
type Phase = "setup" | "joining" | "drawing" | "ready";

export type RegistrationField = "participantName" | "giftHint" | "password" | "confirm";

export class RegistrationError extends Error {
  readonly field?: RegistrationField;

  constructor(message: string, field?: RegistrationField) {
    super(message);
    this.field = field;
  }
}

export function participantNameKey(raw: string) {
  // Joiners and variation selectors belong in the displayed name, but shouldn't
  // allow a second entry that looks the same on the shared screen.
  return raw.replace(/\s+/gu, " ")
    .replace(/[\p{Default_Ignorable_Code_Point}\p{Cc}\p{Cf}\u2800]/gu, "")
    .normalize("NFKC").trim().replace(/\s+/gu, " ")
    .toUpperCase().toLowerCase().normalize("NFKC");
}

export function cleanName(raw: string) {
  const name = raw.replace(/[\p{Bidi_Control}\u00ad\u200b\u2060\ufeff]/gu, "")
    .trim().replace(/\s+/gu, " ");
  const nameKey = participantNameKey(name);
  if (!/[^\p{M}\s]/u.test(nameKey))
    throw new RegistrationError("Enter a name everyone can see on the list.", "participantName");
  if ([...name].length > 60)
    throw new RegistrationError("Use a name between 1 and 60 characters.", "participantName");
  return { name, nameKey };
}
export class Session {
  #phase: Phase = "setup";
  #requiresPasswords = false;
  #hasJoined = false;
  #records: Entry[] = [];
  #sealed = new Map<string, string>();
  #id = crypto.randomUUID();
  #generation = 0;
  #listeners = new Set<() => void>();
  #snapshot = this.#publicState();
  #crypto: Pick<typeof encryption, "prepareKey" | "seal">;
  constructor(
    operations: Pick<typeof encryption, "prepareKey" | "seal"> = encryption,
  ) {
    this.#crypto = operations;
  }
  get generation() {
    return this.#generation;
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
  #publicState() {
    return Object.freeze({
      phase: this.phase,
      requiresPasswords: this.requiresPasswords,
      canChangePasswords: this.canChangePasswords,
      roster: Object.freeze(this.roster().map((person) => Object.freeze(person))),
    });
  }
  getSnapshot = () => this.#snapshot;
  subscribe = (listener: () => void) => {
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };
  #publish() {
    this.#snapshot = this.#publicState();
    for (const listener of this.#listeners) listener();
  }
  #setPhase(phase: Phase) {
    this.#phase = phase;
    this.#publish();
  }
  setRequirePasswords(enabled: boolean) {
    if (!this.canChangePasswords || this.#requiresPasswords === enabled) return;
    this.#requiresPasswords = enabled;
    this.#publish();
  }
  roster(): Participant[] {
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
      throw new RegistrationError("That name is on the list. Add an initial or surname.", "participantName");
    return value;
  }
  async join(
    raw: string,
    password = "",
    confirmation = "",
    giftHint = "",
  ) {
    if (this.#phase !== "setup" || this.#records.length >= maxParticipants)
      throw new RegistrationError("You can add up to 50 people before the draw.");
    const name = this.#name(raw);
    const hint = giftHint.trim();
    if ([...hint].length > encryption.maxHintLength)
      throw new RegistrationError(
        `Keep your gift hint to ${encryption.maxHintLength} characters.`,
        "giftHint",
      );
    if (this.#requiresPasswords) {
      if ([...password].length < 5 || [...password].length > 128)
        throw new RegistrationError("Choose an envelope password between 5 and 128 characters.", "password");
      if (password !== confirmation)
        throw new RegistrationError("Enter the same envelope password in both fields.", "confirm");
    }
    const generation = this.#generation;
    const id = crypto.randomUUID();
    this.#setPhase("joining");
    try {
      const key = this.#requiresPasswords
        ? await this.#crypto.prepareKey(password, this.#id, id)
        : null;
      if (generation !== this.#generation) return;
      this.#records.push({ ...name, id, key, hint, collected: false });
      this.#hasJoined = true;
      return name.name;
    } finally {
      if (generation === this.#generation) this.#setPhase("setup");
    }
  }
  rename(id: string, raw: string) {
    const p = this.#records.find((p) => p.id === id);
    if (this.#phase !== "setup" || !p) return;
    Object.assign(p, this.#name(raw, id));
    this.#publish();
  }
  remove(id: string) {
    if (this.#phase !== "setup") return;
    this.#records = this.#records.filter((p) => p.id !== id);
    this.#publish();
  }
  async draw() {
    if (this.#phase !== "setup" || this.#records.length < minParticipants)
      throw Error("Add at least three people before drawing.");
    const generation = this.#generation;
    this.#setPhase("drawing");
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
      for (const person of this.#records) {
        person.hint = "";
        person.key = null;
      }
      this.#setPhase("ready");
    } catch (error) {
      if (generation === this.#generation) this.#setPhase("setup");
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
    if (this.#phase !== "ready" || !person || person.collected) return;
    person.collected = true;
    this.#publish();
  }
  reset() {
    this.#generation++;
    this.#requiresPasswords = false;
    this.#hasJoined = false;
    this.#records = [];
    this.#sealed.clear();
    this.#id = crypto.randomUUID();
    this.#setPhase("setup");
  }
}
