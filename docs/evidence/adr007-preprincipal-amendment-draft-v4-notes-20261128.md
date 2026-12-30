# ADR-007 pre-principal amendment, version 4: notes (2026-11-28)

- Written by a worker for the CTO. Unsigned. Changes only
  `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` (version 4, single path) and this file.
- Input: `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md` ("sheet:line").
  The review whose blockers are listed below is `docs/evidence/adr007-preprincipal-draft-review3-20261128.md`.
- ADR-007 SHA-256 before this change: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`.
  After this change: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1` (unchanged; the file
  was not edited). Both computed with `shasum -a 256` in this session.

## Review 3's eight blockers

| # | Blocker (review 3, line 1) | How version 4 avoids it |
| --- | --- | --- |
| 1 | Paste text pre-answered the owner questions while saying it answered none | No longer applies: the option is gone. Every reading is the sheet's, stated once in section 2 with its signed sentence, and T1-T5 implement only those readings. |
| 2 | "Environment" read as deployment target in one place and asked as open in another | One reading (sheet:13) used everywhere: T1 defines it once for D10-9 option (a); T3 (iii) uses "the same deployment target". Other ADR uses of "environment" (ADR:335, 370-375, 583, 587, 879) are listed as not reinterpreted in the appendix. |
| 3 | "Stays open" required the practice generator to emit an `ENABLED` baseline | No line asks any generator to emit `ENABLED`. Section 5 says the generator stops staging a cohort until all owner decisions have receipts (sheet:27); T5 keeps every practice baseline out of `ENABLED`. |
| 4 | O-5 left out the existing `surface_channel` field and ADR:665-667 | Reading 5 quotes ADR:550-553 and ADR:664-667 in full and cites the field at `release-authority.types.ts:171`; T4 says "existing" and "no field is added". |
| 5 | The subject-reference key rule and its `ENABLED` block lived only in draft prose | Both are paste text: the key rule in T4 (vendor-neutral: "the deployment's server-only secret store"), the `ENABLED` refusal in T2. Section 6 says nothing lives only in the draft. How T2's refusal is proven is reported as D-2, not designed. |
| 6 | M-2's LB-06 reason applied equally to the P-1 ids; an owner option was removed silently; OD:745's recovery path was dropped unstated | The deferral is the sheet's (sheet:26), not the drafter's. The appendix row on ADR:593 records that the LB-06 approval receipt covers the three ids too. T4 states the OD:745 consequence (no self-service way to end other sessions while recovery is deferred). |
| 7 | P-4 let a cookie-plus-Bearer request fall under both the 503 and the "ambiguous" clause | Two separate sentences in T4: cookie plus Bearer is refused as ambiguous "first, before any other channel check"; the 503 sentence covers only "a Bearer token and no portal cookie". |
| 8 | Decision 3 quoted ADR:730-731 for the word "refresh", which is in ADR:723-725, and gave one side's cost | Reading 6 quotes ADR:723-725 (which contains "refresh") and ADR:730-732. The cost of the other reading no longer applies: the option is gone. |

## Stop rule

Hit, sheet line 31. The sheet says "a person in an `ENABLED` cohort who already has a password and is
not in the MFA population can sign in, refresh, sign out and work." ADR-007 says: "`DISABLED → STAGED`
of the first-school cohort manifest), because that cohort never leaves `STAGED` and that transition is
the go-live on real data (D10-8(b))." (ADR:584-586). The code refuses a cohort manifest's move to
`ENABLED` with `COHORT_CANNOT_BE_BASELINE` (`backend/src/release-authority/release-authority-transition.helper.ts:80-81`).
Only the one section 4 sentence that repeats this depends on it; it is marked "BLOCKED ON SHEET LINE
31". The other sentences of sheet:31 and all of section 3 do not depend on it and are written.

Checked and not counted as hits (each line of the sheet was read against the signed sentence it
touches):

- sheet:31 "Before launch, production-mode sign-in is proven by fixture tests only" against OD:2685,
  which schedules "Sign the staging baseline ENABLED receipt (rehearsal)". Under sheet:11 a staging
  baseline may reach `ENABLED` once all owner decisions have receipts, and AC-013 (ADR:1012-1016)
  keeps the staging policy off a release-restricted runtime, so this is not a direct contradiction.
  It is an open question for the owner whether that rehearsal still happens.
- sheet:23 against OD:745's "A user who needs to end their own other sessions does so by changing the
  password or by recovery": the sheet requires the lost path to be stated, and T4 states it.
- sheet:24 "before the handler (ADR:956-957)": ADR:956-957 says "denied at stage two", and stage two
  "runs after authentication and before the handler" (ADR:701); T4 says both.
- sheet:12 cites TRUST-R3 "line 32" and commit `b01ee64e02`. In this clone the words are at line 31,
  the file reads "Status: DRAFT — NOT SIGNED", and the commit is absent. TRUST-R3 is not ADR-007,
  ADR-005 or the owner decisions, so this is recorded beside reading 2, not a stop.

## Points the sheet does not settle (reported, not designed)

D-1 how ADR:708's channel term holds for a sign-in request that presents no credential; D-2 which
check proves T2's `ENABLED` refusal; D-3 what admission compares against under ADR:663-664 when no
baseline is admitted for the target; D-4 the stage-two `scope_kind` of `auth.bff.web_session_status`,
which the catalogue marks `PRE_PRINCIPAL` (`release-catalogue.entries.ts:499`); D-5 whether the
response change is "a changed semantic operation" needing new ids (`release-catalogue.entries.ts:13-15`).
Built today and relevant: the Bearer-alone refusal is 403 `AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED`
(`backend/src/common/errors/error-codes.ts:1719`), not a 503.
