# Batch 39: fixes for the tools-and-documents review (2026-11-29)

Review of record: review-b39-tools-docs-20261129.md (0 high, 4 medium, 2 low).
One commit per finding, in the order of the review. No wire shape changed;
`backend/openapi.json`, the Dart SDK, `backend/src`, `apps/portal` and `packages`
are untouched. No migration. No backend change, so the backend build, vacuous and
semgrep checks were not run.

## 1 (medium) candidate-input-inventory.mjs

`inventory_sha256` now covers `worktree.content`: for every staged, unstaged and
untracked path the sha256 of the worktree bytes (a deleted or unreadable file is
an explicit `missing` / `unreadable` entry) and, for staged paths, the index blob.
Receipts are scanned over tracked plus untracked paths and carry `state` and
`tracked`. Wire (inventory JSON) change: additive `worktree.content`, and
`state` and `tracked` on each receipt entry. Five new tests (same names with
different tracked-modified, untracked and staged content; deleted file; untracked
receipt); they fail on the old module (pass 8, fail 5) and pass on the new (13/0).
Floor in `scripts/ci-local-gates.sh`: 8 to 13.

## 2 (medium) edge control-plane allowlist

The checker reads the allowlist of `git merge-base origin/dev HEAD` and fails
`GROWN_VS_BASE` (an id not at the base) or `CEILING_RAISED`, using
`compareIdentityDebt` and `compareScalarDebt` of `scripts/shrink-only-ratchet.mjs`.
The file does not exist at the base (origin/dev) in this clone, so the current
list is the ceiling and the checker prints that. The checker only reads, so it
needs no registration in the ratchet policy. Four new tests (reviewer's case,
raised ceiling, shrink passes, no base); with the guard disabled the suite gave
pass 14, fail 2; restored 16/0. Floor 12 to 16. Spec and header: the spec sentence
and the allowlist say shrink-only, which is now true against the base; nothing
edited.

Not met as written: `node scripts/check-ratchet-maintenance-policy.mjs | tail -1`
does not print PASS in this tree. It prints FAIL with seven unregistered paths
(scripts/masterpiece/control_plane.py, graph_blueprint_capture.py,
graph_ge_bridge.py, graph_generated.py, loop.py, scripts/mpesa-mutation-proof.py,
and scripts/semgrep-baseline.py); none is a file this job touched
(grep for edge-control and candidate-input in its output: 0). I did not run it on
the base commit, so I state only that the listed paths are not mine.

## 3 (medium) OWNER_DECISIONS_2026-11-19.md

Top of file and each entry carry the CTO's source sentence; a line says the file
name carries the date of its first entry. 27-A no longer cites 2026-11-07
(its quote carries 2026-11-27 21:57 CST). The 2026-11-24 reconfirmation: no
repository file dated 2026-11-24 says it, so it is marked CTO's note, no
repository source. Decision text unchanged; still DRAFT - NOT SIGNED.

## 4 (medium) masterpiece-scorecard-status (md and json)

Retained evidence path and sha256 stated (the sha256 of the census table was
recomputed here and matches), logs outside the repository, all figures of
f968c0a7c5. 16 rows that cite the census or a gate log carry a `measurement`
line; A7 and A8 spell out why. A7 on this head: 389 clauses, 102 gates, 375
mechanical, 14 PROCESS (printed by check-spec-traceability here). No verdict
changed.

## 5 (low) r2-answer-sheet check

Recount from the sheet: 27 headings; 19 lines `Recommended answer: `, 1 line
`Default: ` (question 27), 4 owner answers (1 to 4), 3 platform defaults (14, 15,
17), 19+1+4+3 = 27; one OWNER-ONLY open (27); 72 quotations; receipt lists 27
questions, the first 24 equal to those of 8057c24eb6. Commit 8d4c5fab76, which the
check named, is not an object in this clone; 8057c24eb6 is the commit that
introduced the 24-question receipt here, so the check uses it. The check and the
addendum check pass; the record carries a correction paragraph and the addendum
a one-line note.

## 6 (low) reconcile.py

No clause owns K14 reconciliation (the spec has none naming it; no script, gate
or workflow calls the tool), so no gate is wired and no clause is invented.
Reading taken: the task says to state this in the tool's header, but the tool's
digest is pinned in section 5 of the PROFILE-R2 receipt, which I may not edit; a
header edit broke that pin (the r2 check failed), so the file was restored byte
for byte and the statement is in `docs/product/release-profiles/k14-tools/MANUAL_CHECK.md`.
