# LB-13 — Landing route for the integrated lanes (`OWNER-LANDING-001`)

| Field | Value |
| --- | --- |
| Decision IDs | Census LB-13; merge-chain gates G-08, G-09, G-10, G-15 |
| Accountable | The owner (ruleset, signed maintenance, merges) |
| Status | OPEN |
| Unblocks | Landing the seven integrated lanes in `dev` and `main` |
| Evidence | [`../INTEGRATION_REPORT_2026-10-07.md`](../INTEGRATION_REPORT_2026-10-07.md) section 8 |

## Question

Three facts about the rules, measured on `feature/launch-integration`, stop the
lanes from landing by any order of the two routes. Which way for each?

## Facts

1. **Two kinds of file.** Of 472 changed paths against the carrier base
   `e75af030d`, 29 are protected (the spec, everything under `scripts/`,
   `.github/workflows/`, a semgrep rule) and 443 are ordinary. Protected paths land
   only by the signed maintenance transaction; ordinary ones by a `feature/*` pull
   request. Exact lists: [`../integration-landing/`](../integration-landing/).
2. **One file has no route.** `.claude/semgrep/brightpath-invariants.yml` (the
   `getPublicUrl` rule of INV-STORAGE-006, file-lifecycle lane) is rejected by the
   PR contract but is not in the signed root's `protected_paths`, and the
   maintenance tool admits only paths the OLD root protects.
3. **Lockstep pairs.** Three protected data files must change in the same step as
   ordinary files, and the gates compare them exactly in both directions: the sealed
   response-schema baseline against `backend/openapi.json` (gate [56]: the file lane
   retires three multipart operations), the role-rank allowlist against
   `backend/src/files` (gate [37]), and the reachable-file manifest against 58 new
   reachable files (gate [48]). Measured: the ordinary slice alone turns [37] and
   [56] red; the protected slice alone turns [41], [56] and [59] red (48 spec
   citations of files that are not there yet). No order passes.

## Decisions

| # | Decision | Options | Recommended |
| --- | --- | --- | --- |
| D1 | The semgrep rule file | **A.** Add `.claude/semgrep/` as a second string in the root rotation that already adds `.graph/security-baseline.json` (the 2026-09-29 approval names one string), then carry the file in a later transaction. **B.** Leave the rule out and amend INV-STORAGE-006's citation of it (a protected spec edit). | A |
| D2 | The lockstep pairs | **A.** Gates [56], [37] and [48] treat an improvement (closed baseline entries, a stale allowlist entry, new reachable files) as a pass with a "seal this" notice, as gate [41] already does for a new clause; growth of debt still fails. Three protected gate changes plus their clause edits, signed route, before the ordinary pull request. **B.** Land the integrated tree as part of the foundation import (G-09), where the same two-route ordering is already open, so the pairs move once. **C.** Accept one red required check on one pull request (a ruleset exception). **D.** Rework the file lane in two code stages so no pair is exact at a boundary. | A to keep lane review separate; B if you prefer one import review. C and D not recommended |
| D3 | Shape of the ordinary change | **One** pull request from the integrated tree (carries every resolution the report records; 15 clauses, within the 1 to 20 a manifest allows). **Per lane** (each needs its own RED, GREEN and attestation commits and repeats the resolutions). | One |

## Until decided

Nothing lands and nothing is activated. Only D1's file and D2's pairs are blocked;
every other slice can be staged once the foundation import is in `dev` with
`e75af030d` as an ancestor (a merge commit; a squash or rebase breaks the lanes).

## How to answer

"LB-13: D1 A or B; D2 A, B, C or D; D3 one or per lane."
