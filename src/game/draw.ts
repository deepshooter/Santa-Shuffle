export function randomBelow(n: number) {
  const limit = 2 ** 32 - (2 ** 32 % n);
  const word = new Uint32Array(1);
  do {
    crypto.getRandomValues(word);
  } while (word[0] >= limit);
  return word[0] % n;
}

export function drawRecipients(ids: string[], random = randomBelow) {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const recipients = [...ids];
    for (let i = recipients.length - 1; i > 0; i--) {
      const j = random(i + 1);
      [recipients[i], recipients[j]] = [recipients[j], recipients[i]];
    }
    if (recipients.every((id, i) => id !== ids[i])) return recipients;
  }
  throw new Error("Please try drawing again.");
}
