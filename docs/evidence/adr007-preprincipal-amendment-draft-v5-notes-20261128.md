# ADR-007 pre-principal amendment, draft version 5: notes (2026-11-28)

- Draft: `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`, edited in place from
  version 4. Header: "Version 5: single path; review 4's fixes applied. UNSIGNED."
- Inputs: `docs/evidence/adr007-preprincipal-draft-review4-20261128.md` ("review 4") and
  `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md` as of `34464808ab`
  ("sheet:line").
- ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`) was not edited. SHA-256 with
  `shasum -a 256`, before: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`;
  after: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`.
- Draft line count: 350 before, 424 after. Draft SHA-256 before:
  `c8b62449f294a76c274e3ee5135f867ff22e5c9b72dbed22a1155c011316dfd1`; after:
  `d323dc481a51e6835640f77409e6e2b907ffa0e97d78287cbf760678ed9d6a31`.

## Blockers

| Item | Result | What was done |
| --- | --- | --- |
| Blocker 1 (TEXT) | Applied exactly | Review 4's sentence "The single-use-token rule above governs ..." added at the end of T4's third paragraph. The appendix row for ADR:725-728 now names the "derives only from the ... single-use token" half and how T4 scopes it. |
| Blocker 2 (TEXT) | Applied exactly | T3's heading is "Inserted after ADR:675" with the anchor ADR:673-675 quoted as review 4 gives it. T3's body is unchanged. |
| Blocker 3 (TEXT) | Applied exactly | Review 4's sentence "Sign-in runs before any credential exists: ..." added right after the Bearer-alone sentence, in the same paragraph. D-1 is marked settled by it. |
| Blocker 4 (TEXT) | Applied exactly, placed as below | Review 4's two replacement paragraphs replace T4's revoke paragraph and its deferrals paragraph, each in place. Review 4 says "from 'Revoke in this class' to the end of T4", which in version 4 also spans the ambiguity, Bearer-alone and MFA paragraphs; its replacement text restates only the revoke and deferrals paragraphs, and deleting the other three would drop sheet:25-26 content and blocker 3's anchor. So those three paragraphs stay between the two replaced ones. "That second amendment" follows "an amendment of this ADR" in the same paragraph, so it is defined in pasted text. |
| Blocker 5 (DESIGN) | Applied from the sheet | Review 4's deny-by-default sentence was not used. T5 is rewritten from sheet:11-13 in three sentences: the AC-012 clause has no production-only limit; its "all owner decisions at the top of this ADR" are TRUST-R2 acceptance and the LB-10 decisions D10-1 to D10-9, and the "Separately" acts are not among them; even after those decisions have their receipts, no manifest reaches `ENABLED` in any environment (production, pilot, staging or practice) without its own written live-activation receipt from the owner, staging transitions receipted as rehearsals. Checked word by word against ADR:999-1004 (T5 names the set the first sentence of AC-012 leaves open and restates the per-manifest receipt of 1002-1004 for every environment) and OD:1087 ("every transition to ENABLED in any environment"; "Staging transitions are receipted as rehearsals."); neither is contradicted. "whose receipts R1 provides" is not in T5, because the pasted ADR names TRUST-R1 but never "R1"; OD:1110 and OD:1087 are quoted in section 2 instead. Section 2 reading 2 now quotes ADR:999-1001, ADR:1002-1004, ADR:15-18, sheet:11, sheet:12 and sheet:13 verbatim, and OD:1110 and OD:1087. |
| Blocker 6 (DESIGN) | Applied exactly (decided in sheet:29) | Review 4's sentence "The outcome is only whether the step succeeded or its typed refusal; ..." added right after "or role content." in T4. |

## Task item 7: sections 4 and 5

| Item | Result | What was done |
| --- | --- | --- |
| Section 4, proof before launch | Applied from the sheet (sheet:33) | Now: provable end to end on a staging target under the owner's rehearsal receipt, as OD:2417 and OD:2685 plan; without that receipt, by fixture tests only; the practice run cannot be repeated as it was run (answers 3 and 4), and no practice baseline is enabled because none has its own live-activation receipt (sheet:13). The version 4 text "fixture tests only (answer 2)" and "T5 keeps every practice baseline out of `ENABLED` until all owner decisions have receipts" is gone. |
| Section 5, channel refusal fix | Applied | Bearer-alone to a portal-only operation answers the registered 503, today 403 (`credential-channel.guard.ts`, `error-codes.ts:1719`); a defect against AC-006 as signed, not waiting for acceptance. |
| Section 5, catalogue scope split | Applied | Profile-scope kind separate from authentication class (ADR:482-485); status takes a stage-two kind; entries :360, :387, :415, :443, :583 stop carrying `PRE_PRINCIPAL` (`release-catalogue.entries.ts`). |
| Section 5, answer fields | Applied | The response bullet drops all six fields (`userId`, `tenantId`, `role`, `mustChangePassword`, `assurance`, `mfaRequired`) in `bff-web-session.response.ts` and `dto/bff-web-session.dto.ts`; the portal reads them from status. |
| Section 5, practice generator | Applied from the sheet (sheet:28) | "until all owner decisions have receipts" replaced by sheet:28's reason: a practice target has no `ENABLED` baseline. |

## Smaller findings of review 4 (sections 1, 2, 5 and 6)

| Finding | Result | Note |
| --- | --- | --- |
| §1, T4 paragraph 1's added sentence | No change | Review 4 accepts it. |
| §1, rows tied to blockers 1, 4, 5, 6 | Applied via the blockers | No separate edit. |
| §2, draft:51-53 quotation of sheet:12 stale | Applied | Reading 2 rewritten to quote the sheet as it now reads (sheet:11-13). |
| §2, draft:300-301 "sheet:31 needs its correction" stale | Applied | Section 6 no longer says it. |
| Sheet line references shifted by `34464808ab` (sheet:12-16, 22, 31) | Applied | Now sheet:13 (reading 2 reason), 14-17 (readings 3-6), 23 (D-2), 33 (header bullet and section 4). |
| §2, missed pair T4 vs ADR:725-728 | Applied | Row corrected (blocker 1). |
| §2, missed pair T3 anchor vs ADR:667-668 | Applied | Row added: with the anchor at 675, "Its" keeps the baseline as antecedent. |
| §2, missed pair T5 vs ADR:10-18 and 1002-1005 | Applied | Two rows added; the 999-1001 row restated. |
| §2, missed pair T4 vs ADR:482-485 | Applied | Row added; code defect fixed by section 5's scope split. |
| §2, missed pair T4 `surface_channel` vs ADR:546-565, 567-568 | Applied | Row added. |
| §2, pair T4 vs ADR:730-732 (login DTO carries only email and password) | Applied | Row added. |
| Appendix rows "Gap D-1" at 639-641 and 701-713 | Applied | Now "D-1, settled"; the 730-732 row's "Gap D-4" now points at section 5. |
| D-1 and D-4 entries in section 3 | Applied | D-1 marked settled by T4; D-4's text side settled, code in section 5. D-2, D-3 and D-5 stay open. |
| §5, the 726-728 reading would vanish | Applied via blocker 1 | |
| §5, the launch consequence would vanish | Applied via blocker 4 | |
| §5, section 6's "nothing lives only here" is false | Applied | Section 6 now says the build list and D-2, D-3, D-5 live only here and in these notes until moved. |
| §5, the appendix is evidence only | No change | |
| §6.1 channel term for sign-in | Applied via blocker 3 | |
| §6.2 what "the outcome" carries | Applied via blocker 6 | |
| §6.7 catalogue split | Applied (section 5) | |
| §6.8 `userId` removal and the portal consumer | Applied (section 5) | |

## Left for the CTO

1. Moving section 5's build list (and D-2, D-3, D-5) into the engineering graph node that will build it before the draft is withdrawn (review 4 §5). The graph is scheduler state; this pass does not edit it.
2. Whether the six readings need a signed home beyond the T-text; nothing in T1 to T5 cites the sheet (review 4 §5).
3. Which check proves T2's refusal: the manifest evidence binding to use (D-2; review 4 §6.3).
4. Which error code is "the registered 503" (review 4 §6.4 names `RELEASE.AUTHORITY.UNAVAILABLE` as the only candidate).
5. How the subject reference is derived (keyed function, input, encoding) and the rule that a missing key fails closed and is never generated at boot (review 4 §6.5).
6. What "refresh checks that binding" does when the tenant link has gone: refuse and end the session, or refuse only (review 4 §6.6).
7. Which stage-two scope kind `auth.bff.web_session_status` takes (review 4 §3 says `TENANT`; the task names only "a stage-two kind").
8. D-3 and D-5 (review 4 §4 gives views on both; §4 is outside this pass).

## Scratch-paste re-read

- Built outside the repository at `/Users/milto/.hermes/cache/scratch/adr007v5.Eiz5/ADR-007-pasted-v5.md`, from the unchanged ADR, inserting bottom-up: T5 after ADR:1018, T4 after ADR:732 (with a blank line), T3 after ADR:675 (with a blank line), T1 replacing ADR:637-638, T2 after ADR:602 (with a blank line). 1320 lines; SHA-256 `f3db7b01284f37489a7c9331dcbb5175d90d9fe24eba3da3e6b4454664088b17` (a property of this mechanical paste only, not a value to sign). Not committed.
- `scripts/adr007-contract.test.mjs`, run on a scratch tree holding the pasted ADR and the three owner-decision files it reads: `pass 6`, `fail 0`.
- Around every insertion: no split sentence. The signed "Its production enablement ..." sentence (pasted 674-675) now runs whole, and T3 follows the paragraph end at pasted 682. T2 follows "(RC-7)." and T5 follows "production boot policies only.". No dangling "Its": every "Its" near an insertion is signed text with its original antecedent. "the second amendment" occurs once (pasted 813), as "That second amendment" right after "an amendment of this ADR names its id". "the outcome" (pasted 775) is defined in the next sentence. "the gate" occurs only in signed text (pasted 513, 1083), not in T1 to T5. "§7" in T2 and T3 names the section that holds T4 (heading at pasted 700, T4 at 751).
- Pairs of rules now joined: the single-use-token rule (pasted 743-745) and the tenant-link binding (pasted 765-772) are joined by blocker 1's sentence; the channel term (708) and sign-in by blocker 3's sentence; AC-012's gate and per-manifest receipt by T5's naming of the decision set.
