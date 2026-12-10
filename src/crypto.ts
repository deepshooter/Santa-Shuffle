const legacyPrefix = "#envelope=v1.";
export const envelopePrefix = "#envelope=v2.";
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
export async function seal(
  key: BoundKey,
  recipientName: string,
  ownerName: string,
) {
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
  const nonce = random(12);
  const owner = encoder.encode(ownerName);
  const plain = encoder.encode(recipientName);
  try {
    const ciphertext = new Uint8Array(
      await crypto.subtle.encrypt(
        gcm(nonce, joinBytes(key.context, owner)),
        content,
        plain,
      ),
    );
    const packed = joinBytes(
      Uint8Array.of(owner.length),
      owner,
      key.context,
      key.salt,
      key.iv,
      new Uint8Array([key.wrapped.length >> 8, key.wrapped.length & 255]),
      key.wrapped,
      point,
      nonce,
      ciphertext,
    );
    return (
      envelopePrefix +
      btoa(String.fromCharCode(...packed))
        .replaceAll("+", "-")
        .replaceAll("/", "_")
        .replace(/=+$/, "")
    );
  } finally {
    plain.fill(0);
  }
}
function readEnvelope(fragment: string) {
  // Bound decoding, lengths, and KDF work before using any untrusted link.
  const legacy = fragment.startsWith(legacyPrefix);
  if (
    fragment.length > 1800 ||
    (!legacy && !fragment.startsWith(envelopePrefix))
  )
    throw Error("Invalid envelope");
  const encoded = fragment.slice(
    (legacy ? legacyPrefix : envelopePrefix).length,
  );
  if (!/^[a-zA-Z0-9_-]+$/.test(encoded)) throw Error("Invalid envelope");
  const bytes = Uint8Array.from(
    atob(encoded.replaceAll("-", "+").replaceAll("_", "/")),
    (c) => c.charCodeAt(0),
  );
  if (legacy) return { bytes, owner: new Uint8Array(0), name: null };
  const length = bytes[0];
  if (!length || length > 240 || bytes.length <= length + 1)
    throw Error("Invalid envelope");
  const owner = bytes.subarray(1, 1 + length);
  const name = decoder.decode(owner);
  if (!name.trim() || [...name].length > 60) throw Error("Invalid envelope");
  return { bytes: bytes.subarray(1 + length), owner, name };
}

export function envelopeOwner(fragment: string) {
  try {
    return readEnvelope(fragment).name;
  } catch {
    return null;
  }
}

export async function openEnvelope(fragment: string, password: string) {
  const { bytes, owner } = readEnvelope(fragment);
  const size = (bytes[60] << 8) | bytes[61];
  const pointStart = 62 + size,
    nonceStart = pointStart + 65,
    cipherStart = nonceStart + 12;
  if (
    size < 32 ||
    size > 400 ||
    bytes.length <= cipherStart + 16 ||
    bytes.length > cipherStart + 256
  )
    throw Error("Invalid envelope");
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
  const plain = new Uint8Array(
    await crypto.subtle.decrypt(
      gcm(bytes.subarray(nonceStart, cipherStart), joinBytes(context, owner)),
      content,
      bytes.subarray(cipherStart),
    ),
  );
  try {
    const name = decoder.decode(plain);
    if (!name || [...name].length > 60) throw Error("Invalid envelope");
    return name;
  } finally {
    plain.fill(0);
  }
}
