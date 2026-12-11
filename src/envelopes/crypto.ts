const legacyPrefix = "#envelope=v1.";
export const envelopePrefix = "#envelope=v2.";
const hintedPrefix = "#envelope=v3.";
const linkPrefix = "#envelope=v4.";
export const maxHintLength = 100;
export type Match = { name: string; hint: string };
const curve = { name: "ECDH", namedCurve: "P-256" };
const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });
const random = (length: number) =>
  crypto.getRandomValues(new Uint8Array(length));
type Bytes = Uint8Array<ArrayBuffer>;

export type BoundKey = {
  publicKey: CryptoKey;
  context: Bytes;
  salt: Bytes;
  iv: Bytes;
  wrapped: Bytes;
};
function joinBytes(...parts: Bytes[]) {
  const bytes = new Uint8Array(parts.reduce((n, part) => n + part.length, 0));
  let start = 0;
  for (const part of parts) {
    bytes.set(part, start);
    start += part.length;
  }
  return bytes;
}
function gcm(iv: Bytes, context: Bytes) {
  return { name: "AES-GCM", iv, tagLength: 128, additionalData: context };
}
async function passwordKey(
  password: string,
  salt: Bytes,
  usage: "wrapKey" | "unwrapKey",
) {
  const bytes = encoder.encode(password);
  try {
    const input = await crypto.subtle.importKey("raw", bytes, "PBKDF2", false, [
      "deriveKey",
    ]);
    return await crypto.subtle.deriveKey(
      { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
      input,
      { name: "AES-GCM", length: 256 },
      false,
      [usage],
    );
  } finally {
    bytes.fill(0);
  }
}
async function contentKey(
  privateKey: CryptoKey,
  publicKey: CryptoKey,
  salt: Bytes,
  usage: "encrypt" | "decrypt",
) {
  const shared = new Uint8Array(
    await crypto.subtle.deriveBits(
      { name: "ECDH", public: publicKey },
      privateKey,
      256,
    ),
  );
  try {
    const input = await crypto.subtle.importKey("raw", shared, "HKDF", false, [
      "deriveKey",
    ]);
    return await crypto.subtle.deriveKey(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt,
        info: encoder.encode("Santa Shuffle phone envelope v1"),
      },
      input,
      { name: "AES-GCM", length: 256 },
      false,
      [usage],
    );
  } finally {
    shared.fill(0);
  }
}
export async function prepareKey(
  password: string,
  session: string,
  id: string,
): Promise<BoundKey> {
  // Two fixed-width UUIDs, represented by their 32 raw bytes.
  const context = Uint8Array.from(
    (session + id).replaceAll("-", "").match(/../g)!,
    (n) => parseInt(n, 16),
  );
  const salt = random(16),
    iv = random(12);
  const key = await passwordKey(password, salt, "wrapKey");
  const pair = await crypto.subtle.generateKey(curve, true, ["deriveBits"]);
  const wrapped = new Uint8Array(
    await crypto.subtle.wrapKey(
      "pkcs8",
      pair.privateKey,
      key,
      gcm(iv, context),
    ),
  );
  return { publicKey: pair.publicKey, context, salt, iv, wrapped };
}
async function sealingKeys(key: BoundKey | null, owner: Bytes, hinted: boolean) {
  if (key === null) {
    // The complete link is the credential for this one envelope.
    const header = random(32);
    const content = await crypto.subtle.importKey("raw", header, "AES-GCM", false, [
      "encrypt",
    ]);
    return {
      prefix: linkPrefix,
      header,
      content,
      binding: joinBytes(encoder.encode(linkPrefix), owner),
    };
  }
  const ephemeral = await crypto.subtle.generateKey(curve, false, [
    "deriveBits",
  ]);
  const content = await contentKey(
    ephemeral.privateKey,
    key.publicKey,
    key.salt,
    "encrypt",
  );
  const point = new Uint8Array(
    await crypto.subtle.exportKey("raw", ephemeral.publicKey),
  );
  return {
    prefix: hinted ? hintedPrefix : envelopePrefix,
    header: joinBytes(
      key.context,
      key.salt,
      key.iv,
      Uint8Array.of(key.wrapped.length >> 8, key.wrapped.length & 255),
      key.wrapped,
      point,
    ),
    content,
    binding: matchBinding(key.context, owner, hinted),
  };
}
export async function seal(
  key: BoundKey | null,
  recipientName: string,
  ownerName: string,
  hint = "",
) {
  const nonce = random(12);
  const owner = encoder.encode(ownerName);
  const { prefix, header, content, binding } = await sealingKeys(
    key, owner, Boolean(hint),
  );
  const name = encoder.encode(recipientName);
  const plain = prefix !== envelopePrefix
    ? joinBytes(Uint8Array.of(name.length), name, encoder.encode(hint))
    : name;
  try {
    const ciphertext = new Uint8Array(
      await crypto.subtle.encrypt(gcm(nonce, binding), content, plain),
    );
    const packed = joinBytes(
      Uint8Array.of(owner.length),
      owner,
      header,
      nonce,
      ciphertext,
    );
    return (
      prefix +
      btoa(String.fromCharCode(...packed))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "")
    );
  } finally {
    header.fill(0);
    plain.fill(0);
    name.fill(0);
  }
}
function matchBinding(context: Bytes, owner: Bytes, hinted: boolean) {
  return hinted
    ? joinBytes(encoder.encode(hintedPrefix), context, owner)
    : joinBytes(context, owner);
}
function readEnvelope(fragment: string) {
  // Bound decoding, lengths, and KDF work before using any untrusted link.
  const prefix = [legacyPrefix, envelopePrefix, hintedPrefix, linkPrefix].find((p) =>
    fragment.startsWith(p),
  );
  if (!prefix || fragment.length > 1800) throw Error("Invalid envelope");
  const encoded = fragment.slice(prefix.length);
  if (!/^[a-zA-Z0-9_-]+$/.test(encoded)) throw Error("Invalid envelope");
  const bytes = Uint8Array.from(
    atob(encoded.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  let owner = bytes.subarray(0, 0);
  let name = null;
  let payload = bytes;
  if (prefix !== legacyPrefix) {
    const length = bytes[0];
    if (!length || length > 240 || bytes.length <= length + 1)
      throw Error("Invalid envelope");
    owner = bytes.subarray(1, 1 + length);
    name = decoder.decode(owner);
    if (!name.trim() || [...name].length > 60) throw Error("Invalid envelope");
    payload = bytes.subarray(1 + length);
  }
  if (prefix === linkPrefix) {
    // 32-byte key, 12-byte IV, encrypted length-prefixed name and hint, 16-byte tag.
    if (payload.length < 62 || payload.length > 61 + 240 + 4 * maxHintLength)
      throw Error("Invalid envelope");
    return { bytes: payload, owner, name, prefix, layout: null };
  }
  return { bytes: payload, owner, name, prefix, layout: passwordLayout(payload, prefix === hintedPrefix) };
}

export function describeEnvelope(fragment: string) {
  try {
    const { name, layout } = readEnvelope(fragment);
    return { owner: name, requiresPassword: layout !== null };
  } catch {
    return null;
  }
}

export function needsEnvelopePassword(fragment: string) {
  return !fragment.startsWith(linkPrefix);
}

function passwordLayout(bytes: Bytes, hinted: boolean) {
  const size = (bytes[60] << 8) | bytes[61];
  const pointStart = 62 + size,
    nonceStart = pointStart + 65,
    cipherStart = nonceStart + 12;
  if (
    size < 32 ||
    size > 400 ||
    bytes.length < cipherStart + (hinted ? 19 : 17) ||
    bytes.length > cipherStart + 256 + (hinted ? 1 + 4 * maxHintLength : 0)
  )
    throw Error("Invalid envelope");
  return { pointStart, nonceStart, cipherStart };
}

async function decryptPasswordEnvelope(
  bytes: Bytes,
  owner: Bytes,
  hinted: boolean,
  password: string,
  { pointStart, nonceStart, cipherStart }: ReturnType<typeof passwordLayout>,
) {
  const context = bytes.subarray(0, 32),
    salt = bytes.subarray(32, 48);
  const aes = await passwordKey(password, salt, "unwrapKey");
  const privateKey = await crypto.subtle.unwrapKey(
    "pkcs8",
    bytes.subarray(62, pointStart),
    aes,
    gcm(bytes.subarray(48, 60), context),
    curve,
    false,
    ["deriveBits"],
  );
  const peer = await crypto.subtle.importKey(
    "raw",
    bytes.subarray(pointStart, nonceStart),
    curve,
    false,
    [],
  );
  const content = await contentKey(privateKey, peer, salt, "decrypt");
  return crypto.subtle.decrypt(
    gcm(
      bytes.subarray(nonceStart, cipherStart),
      matchBinding(context, owner, hinted),
    ),
    content,
    bytes.subarray(cipherStart),
  );
}

export async function openEnvelope(fragment: string, password?: string): Promise<Match> {
  const { bytes, owner, prefix, layout } = readEnvelope(fragment);
  let decoded: ArrayBuffer;
  if (layout === null) {
    const key = await crypto.subtle.importKey(
      "raw", bytes.subarray(0, 32), "AES-GCM", false, ["decrypt"],
    );
    decoded = await crypto.subtle.decrypt(
      gcm(bytes.subarray(32, 44), joinBytes(encoder.encode(linkPrefix), owner)),
      key,
      bytes.subarray(44),
    );
  } else {
    if (password === undefined) throw Error("Envelope password required");
    decoded = await decryptPasswordEnvelope(bytes, owner, prefix === hintedPrefix, password, layout);
  }
  const plain = new Uint8Array(decoded);
  try {
    const framed = prefix === linkPrefix || prefix === hintedPrefix;
    const nameEnd = framed ? 1 + plain[0] : plain.length;
    if (nameEnd > plain.length) throw Error("Invalid envelope");
    const name = decoder.decode(plain.subarray(framed ? 1 : 0, nameEnd));
    const hint = decoder.decode(plain.subarray(nameEnd));
    if ((prefix === hintedPrefix && !hint) || [...hint].length > maxHintLength)
      throw Error("Invalid envelope");
    if (!name || [...name].length > 60) throw Error("Invalid envelope");
    return { name, hint };
  } finally {
    plain.fill(0);
  }
}
