# Draw rules and worked examples

[README](../README.md) · [Implementation](../src/game/draw.ts) · [Session](../src/game/session.ts) · [Tests](../tests/core.test.ts)

A **giver** owns an envelope. Its **recipient** is the person the giver buys for. Every registered person plays both roles. The draw assigns a recipient to each giver and puts the recipient's gift hint in the giver's envelope.

## What counts as a valid draw?

1. Everyone on the final list gives exactly once.
2. Everyone on that list receives exactly once. Nobody is left out and no person appears twice as a recipient.
3. Nobody receives their own name.

The app accepts 3–50 entries. Registration checks names for duplicates. The assignment itself uses unique participant IDs, keeping the rules independent of spelling, text direction and display truncation.

### Four players

| Giver and envelope owner | Recipient | Hint the giver sees |
| --- | --- | --- |
| Mira | Noor | A pocket sketchbook |
| Leo | Theo | No hint supplied |
| Noor | Leo | A chessboard |
| Theo | Mira | A mystery novel |

Read down the recipient column. It contains exactly the four original names, each once. Read across each row. The two names differ. These two checks, together with one row for every giver, cover all three rules.

A second valid result could pair Mira with Leo in both directions and Noor with Theo in both directions. **Reciprocal pairs are allowed.** The app does not require a single chain, avoid partners or relatives, or remember last year's matches.

### Three players

For Mira, Leo and Noor there are only two valid results.

| Giver | Draw A | Draw B |
| --- | --- | --- |
| Mira | Leo | Noor |
| Leo | Noor | Mira |
| Noor | Mira | Leo |

If Mira receives Leo's name, Noor cannot receive Noor's or Leo's name, so Noor must buy for Mira. That leaves Leo buying for Noor. This is why a three-person group has limited secrecy even with passwords.

## How the shuffle works

```mermaid
flowchart TD
    B["Shuffle a fresh copy of the IDs"] --> D{"Self-match?"}
    D -->|No| E["Seal all envelopes"]
    D -->|Yes| F{"Attempts left?"}
    F -->|Yes| B
    F -->|No| G["Return to setup for a retry"]
    E --> H{"All envelopes ready?"}
    H -->|Yes| I["Enable collection"]
    H -->|No| G
```

[`drawRecipients`](../src/game/draw.ts) copies the ID list. Starting at the last position `i`, it swaps that position with a uniformly chosen index from zero through `i` inclusive. Each swap preserves the complete set of IDs. After all swaps, any ID still in its original position causes the **entire** permutation to be rejected. A permutation with no such positions is called a *derangement*.

[`randomBelow(n)`](../src/game/draw.ts) reads a 32-bit unsigned word using `crypto.getRandomValues`. It accepts only values below `2**32 - (2**32 % n)`, then returns the remainder modulo `n`. For example, when `n = 3`, the highest possible word would give one remainder an extra chance. Discarding it makes the accepted range evenly divisible by three.

With uniform independent choices, Fisher–Yates assigns each permutation the same probability. Rejecting all self-matches preserves equal probability among the valid permutations. The function stops after 1,000 failed attempts and throws. The session then returns to setup. No invalid or partial draw is presented.

## From matches to envelopes

The session looks up each recipient by ID. For the first row above, it gives the sealing function **Mira's key**, **Noor's name**, **Mira's name** and **Noor's hint**. In link-only mode, the key argument is empty and the writer generates a fresh embedded key. Both modes share the same draw algorithm.

`Promise.all` waits for every envelope. Failure leaves the group able to try again. Resetting during the operation prevents stale work from publishing. Once the complete set is committed, rescanning Mira's code returns the same envelope.

The [animated shuffle](../src/host/shuffle/DrawShuffle.tsx) uses the public roster order alone. Changing the motion preference or skipping a sound cannot influence a match.

## How the rules are checked

The [core suite](../tests/core.test.ts) defines an individual test for every size from **3 through 15**, plus **50**. Each runs 250 draws, for 3,500 draws across the size tests. Each iteration checks the output length, the sorted recipient IDs against the sorted input and every giver against their assigned recipient.

Separate deterministic tests exercise reciprocal pairs, the retry limit and rejection of a high random word. These tests catch broken rules. The probability argument above explains the distribution. Sample counts alone cannot prove randomness.

[Run an individual size test](TESTING.md#core-tests)
