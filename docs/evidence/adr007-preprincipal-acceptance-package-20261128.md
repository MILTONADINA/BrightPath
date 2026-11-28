# ADR-007 pre-principal amendment: the acceptance package (prepared, not signed)

Worker record, 2026-11-28. Nothing here is a signature, an acceptance or an activation. The owner accepts by
applying `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ACCEPTANCE.patch` and making ONE signed commit
themselves. No agent signed anything, held a key or edited ADR-007 in the committed tree.

## The two SHA-256 values (`shasum -a 256`)

- ADR-007 today (the value `ADR007_TRUST_R2_RECEIPT.md:15` binds): `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`
- ADR-007 as amended by T1 to T5 (the value the TRUST-R4 receipt binds): `004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77`

## How the amended file was built

In a scratch directory outside the repository, from `ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` (version 6),
by a script that extracted each `### T<n>` fenced `text` block byte for byte and spliced it bottom-up:
T5 after ADR:1018, T4 after ADR:732, T3 after ADR:675, T1 replacing ADR:637-638, T2 after ADR:602. Each anchor
line was asserted before splicing; no blank line was added or removed (T5 keeps its two-space indent and
continues the AC-013 bullet, as drafted). A second script compared the patch's added ADR lines with the draft's
block lines: 97 added, 0 not in a block; the one block line not added is T1's first line, which equals the old
ADR:637 and stays as context. Twenty lines around each insertion were re-read (amended lines 592-615, 630-655,
670-700, 735-830, 1094-1124): no split sentence; "§7" in T2 and T3 is section 7 of ADR-007, where T4 lands;
"The single-use-token rule above" in T4 is amended line 742; "no such limit" in T5 points to the AC-013 sentence
right before it.

## Files the patch changes (`git apply --numstat`)

| File | Added | Removed |
| --- | --- | --- |
| `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` (T1 to T5) | 97 | 1 |
| `docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md` (Status, Signature, new Signature date) | 3 | 2 |
| `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` (withdrawn) | 0 | 433 |

The name TRUST-R4 was free (`grep -rln "TRUST-R4"` over the repository found nothing before the receipt draft
was written).

## Pins and checks of ADR-007 (found by search)

Searches: `grep -rn "0bebb15a90fb2786"` over the repository; `grep -rln "ADR-007-SIGNED-RELEASE-AUTHORITY"`
over `scripts backend/src docs/architecture/specs .github deploy` and then over the whole repository;
`grep -rln "docs/architecture/ADR"` over scripts, backend/src and .github; a search for ADR-007 line-number
citations in specs, guardrails, scripts and backend/src (none); a search for the draft's path.

| What | Where | What it checks | Change needed |
| --- | --- | --- | --- |
| ADR-007 contract test | `scripts/adr007-contract.test.mjs` | `- **Status:** Proposed.`; the control-plane and boot-receipt sections and their verbatim source lines; the AC list; AC-012's wording; the RC-1..4 rows | None: every assertion is true of the amended file (6/6 pass on it). It pins no digest or line number. |
| Release-authority readiness | `scripts/check-release-authority-readiness.mjs` | ADR-007 stays Proposed, denies production authority, keeps "RELEASE-AUTH-AC-012 — Owner gate" | None: true of the amended file (PASS on it). |
| Session-custody claims | `scripts/verify-session-custody-claims.mjs` (reads every `ADR-[0-9]{3}-*.md` in the ADR folder) | Accepted ADRs count as custody evidence only with a marker | None: ADR-007 stays Proposed; removing the draft only removes a file without a status line. |
| Spec traceability | `scripts/check-spec-traceability.mjs` | Every gate has a clause; UNENFORCED does not grow | None (PASS on the amended tree). |
| TRUST-R2 digest binding | `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15` | A signed record of the bytes accepted on 2026-11-24 | None: a signed record is not edited. T5's last sentence and the TRUST-R4 receipt supersede it for this file only. |
| Digest test | none exists | No script, test or workflow compares ADR-007's bytes with any digest | None to update; see the open question below. |
| Corpus contract | `scripts/masterpiece/corpus-contract.json` (`source_inventory` count, `paths_sha256`, `classified_sha256`) | The sealed source inventory | Resealed by the CTO afterwards; not edited here. The patch removes one path and this package adds three. |
| Reachability | `scripts/masterpiece/reachable_files.json`, `scripts/masterpiece/reachability.py` | Reachable-file inventory | Resealed by the CTO afterwards if affected; not edited here (neither names ADR-007 or the draft). |

ADR-007's status line is untouched by the patch and stays `Proposed` (INV-AUTHZ-028).

## Proof (scratch copy made with `cp -cR`, patch applied with `git apply`, never committed there)

- `git apply --check` then `git apply`: exit 0; amended digest `004d69fb…3d77`; the draft file is gone.
- `node --test scripts/adr007-contract.test.mjs`: `ℹ pass 6`, `ℹ fail 0`.
- `node scripts/check-spec-traceability.mjs`: `spec traceability: 388 clauses, 100 gates, 373 mechanical, 15 PROCESS, 0 UNENFORCED, 388 falsifiable / 0 not, 388 justified`, `PASS`.
- `node scripts/verify-session-custody-claims.mjs`: exit 0, `Custody claims verified: 0 claim(s), custodyAccepted=false.`
- `node --test scripts/verify-session-custody-claims.test.mjs`: `ℹ pass 11`, `ℹ fail 0`.
- `node scripts/check-release-authority-readiness.mjs`: exit 0, `PASS: checked-in no-profile containment covers Nest source and 67 Edge entrypoints; deployment and runtime-envelope evidence remain OPEN.`
- `npx tsc --noEmit -p tsconfig.build.json` (backend): the first run ran out of heap; with `--max-old-space-size=8192` it failed on `restricted_at` in `clinic_visitsWhereInput` in five files the patch does not touch, because the copy's generated Prisma client predated the merged dev migration. After `npx prisma generate` in the copy (its `backend/.env` removed first so nothing read it), exit 0.
- `npx jest src/release-authority src/release-control src/release-activation src/release-catalogue --maxWorkers=3`: `Test Suites: 84 passed, 84 total`, `Tests: 1244 passed, 1244 total`.
- `npx jest -c jest.repo-contract.config.js src/release-authority --maxWorkers=3`: `Test Suites: 2 passed, 2 total`, `Tests: 11 passed, 11 total`.
- Second `git apply --check` on the patched copy: exit 1 (`patch does not apply`): it does not apply twice.
- `git apply -R`: exit 0; ADR-007 back to `0bebb15a…a4a1`; the draft restored; the receipt identical to the committed draft.
- No test was changed, so there is no changed test to run.

## Remaining mentions of `0bebb15a90fb2786` after the patch (each a historical record)

- `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15`: the signed TRUST-R2 binding; superseded for this file only by T5 and TRUST-R4, never edited.
- `docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md:15`: signed TRUST-R3 record that ADR-007 was unchanged by TRUST-R3; true when signed.
- `docs/product/owner-decisions/ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:19`: names the digest it supersedes.
- `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md:5`: "at the time of writing"; its ADR:line citations refer to those bytes.
- `docs/product/owner-decisions/ADR007_PREPRINCIPAL_OWNER_QUESTIONS_DRAFT.md:5`: the brief's recomputed value at the time.
- `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ACCEPTANCE.patch:15`: a removed line of the withdrawn draft, inside the patch.
- `docs/audit/P2_RUNTIME_PLAN_20261125.md:8`, `docs/audit/P2_OPEN_SOURCE_PASS_20261125.md:8`: audit records of the tree they read.
- `docs/evidence/adr007-preprincipal-amendment-draft-20261128.md:9`, `...-draft-v2-changes-20261128.md:6`, `...-draft-v3-changes-20261128.md:7-8`, `...-draft-v4-notes-20261128.md:7-8`, `...-draft-v5-notes-20261128.md:9-10`: the drafts' change records, each stating ADR-007 was not edited.
- `docs/evidence/adr007-preprincipal-draft-review-20261128.md:5`, `...-review2-20261128.md:8`, `...-review3-20261128.md:9`, `...-review4-20261128.md:6`, `...-check5-20261128.md:6`: the reviews' recomputed values.
- This file: states both values.

## Found on the way

- The draft's note that TRUST-R3 "reads 'Status: DRAFT — NOT SIGNED'" and that `b01ee64e02` is not in history is
  out of date after the merge of `origin/dev`: TRUST-R3 now reads "Status: SIGNED — TRUST-R3 ACCEPTED" and
  `b01ee64e02` is present. The pasted T1 to T5 do not rely on it; the draft is withdrawn by the patch.

## Open question

- No mechanical check binds ADR-007's bytes to an owner receipt. A follow-up could add one to
  `scripts/adr007-contract.test.mjs` (the ADR's SHA-256 equals the digest in the newest signed TRUST receipt).
  It is not in the patch, which carries exactly the items asked for.

## What the owner will see

1. ADR-007 gains five passages (T1 to T5); T1 extends one bullet, no existing word is deleted, status stays Proposed.
2. Only sign-in, refresh and logout are admitted as pre-principal steps, portal cookie only.
3. Their answers carry an opaque subject reference, the CSRF token and the outcome: no tenant, school or role.
4. Each school's list goes STAGED only while that deployment target's baseline is ENABLED.
5. No manifest reaches ENABLED anywhere, practice and staging included, without its own owner receipt.
   You also accept that the decision receipts behind this gate (TRUST-R2 and D10-1 to D10-9, which R1 provides) are already complete. Production is still stopped until the key ceremony and its root-signed boot-installation receipt, in text this amendment does not touch.
6. This commit replaces TRUST-R2's digest for this one file only; nothing is enabled, trusted or approved.
7. Cost: administrators and the operator can sign in but do nothing protected until MFA is admitted.
8. Cost: no password setup, invitation acceptance or password recovery yet.
9. Cost: the 2026-11-27 practice run cannot be repeated as it was run.
10. Still required before launch: a second amendment (MFA, setup, recovery, invitation, version check).
11. Still required: the build list, with its tests, and an owner receipt for each ENABLED step.
12. New file digest: 004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77.
