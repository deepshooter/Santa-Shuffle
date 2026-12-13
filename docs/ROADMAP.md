# Roadmap

[README](../README.md) · [Changelog](../CHANGELOG.md) · [Contributing](../CONTRIBUTING.md)

The current product is a shared-laptop draw with one private phone envelope per participant. This page separates release checks from possible future work. The ideas below have no committed dates.

## Before the next public release

- Review the [player guide](USER_GUIDE.md) with someone who has never hosted a draw. Check whether they choose an access rule before the first join and save a link before ending the session.
- Run the [local test matrix](TESTING.md) on the intended release revision. Keep disposable examples for opening older envelopes with the candidate reader.
- Follow the [Pages checklist](DEPLOYMENT.md), including real-device scans and saved-image checks. Record the source and publishing commits only after verifying the public result.

## Candidates for a future iteration

| Opportunity | Smallest useful change | How to judge it |
| --- | --- | --- |
| More reliable device coverage | Keep a short record of tested iPhone Safari and Android Chrome versions for each release. | A maintainer can see which combinations actually scanned, saved and reopened an envelope. |
| Safer changes to saved links | Add stable, fictional compatibility examples for every supported version alongside the existing tests. | Each prior format opens with the expected access rule, owner, recipient and hint after a reader change. |
| Easier maintenance | Consider automated checks for pull requests, independent of publishing. | A failing draw rule, type error or broken guide link is visible before merge, with no deployment triggered. |
| Better accessibility evidence | Review the full flow with screen readers, keyboard navigation, zoom and forced colors. | A player can join, correct an error, collect and hide a match without relying on color, audio or animation. |
| Clearer collection guidance | Watch a small group try the handoff before changing the UI. | Players can explain the difference between marking a code collected and saving it on their phone. |

## Decisions that would change the product

Remote joining, automatic messages, account recovery, revocable links or a server-backed short URL would change what the service must store or who receives data. Evaluate the [privacy implications](../SECURITY.md) before selecting an approach.

Exclusions, household rules and history-based matching would change the [draw rules](DRAW_LOGIC.md). A proposal should explain what happens when no valid assignment exists, what players can infer, and how the test suite will verify fairness and completeness.
