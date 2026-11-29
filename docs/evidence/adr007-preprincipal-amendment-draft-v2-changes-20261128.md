# ADR-007 pre-principal amendment draft: version 2 change note

- Draft revised in place: `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`
  (version 1 at commit `6641b31e35`; version 2 is headed "DRAFT, version 2", still unsigned, still no Status line).
- Review acted on: `docs/evidence/adr007-preprincipal-draft-review-20261128.md` (commit `ac9b9fee31`).
- ADR-007 unchanged: SHA-256 `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1` recomputed
  before editing. No ADR, status line, receipt, profile, key, digest or code file was edited.
- Each review claim below was checked once against the cited line before acting. Section names in the
  "Where" column are sections of the version 2 draft.

## Verdicts

| Review finding | Version 2 change | Where |
| --- | --- | --- |
| Verdict Q1: SOUND WITH CHANGES | Q1-A kept; "stricter" replaced; surface/channel pair fixed per operation id | Q1 §1.3, §1.4, P-2, P-1 |
| Verdict Q2: UNSOUND as recommended | S1+R1+C1 replaced by S3+R1+C3 with C-A; S1 kept as the non-weakening alternative under O-3b; C1 not recommended | Q2 §2.1-2.6, P-3 |
| Verdict Q3: SOUND WITH CHANGES | Q3-A kept; bound to the signed manifest's set; existing guard recorded; registered 503 | Q3 §3.1, §3.2, P-4 |
| Verdict Q4: UNSOUND | Q4-A/P-5 stand-in withdrawn (kept as rejected with four weakened sentences); Q4-C recommended; Q4-B with `staging rehearsal` label and AC-012 scoping as the alternative | Q4 §4.2, §4.3 |
| Verdict conflict C-B: UNSOUND | Recommendation changed to C-A in the review's §3.1 form (four code pieces); C-B kept as not recommended with full "This weakens:" quotes | C §C.4-C.6, P-6 |
| Verdict P-1: SOUND WITH CHANGES | Surface/channel pair, credential-identifier sentence, recovery/setup ids, budgets added | P-1, section 0 R-4, M-2 |

## Section 1 (quotation check)

| # | Version 2 change | Where |
| --- | --- | --- |
| 1 OD:1110 meaning changed | Q2-S1 now quotes "an unplanned state with a known-compromised credential in active use for authentication, hence the precondition" and states nothing enforces the precondition mechanically | Q2 §2.2 Q2-S1 "Correction from version 1" |
| 2 AC-006 qualifier omitted | AC-006 quoted in full, including "denied at stage two with the registered 503"; P-4 now says its refusal is that denial with the registered 503; the change of place is Decision 8 | Q3 §3.1, §3.2, P-4, Decisions 8 |
| 3 ADR:728-730 omitted | Sentence added to section 0; Q2-C2's "This weakens:" now quotes ADR:728-729 | section 0, Q2-C2 |
| 4 Q4-A weakening under-reported | Q4-A lists ADR:582-583, 601-602, 999-1001 and 1008-1009; it is no longer recommended | Q4 §4.2 Q4-A |
| 5 Q1 "stricter" wrong | Replaced with the review's wording; migration `:229-231` cited | Q1 §1.4, P-2 last sentence |
| 6 OD:1108 "before any cohort is STAGED" omitted | Quoted in section 0 and Q1 §1.1; enforcement stated in §1.5 and by C-A piece 2 / P-6 | section 0, §1.5, C.4, P-6 |
| 7 Q3-B paraphrase of ADR:640 | Q3-B now quotes ADR:554-556 and ADR:639-641 each in its own words | Q3 §3.2 Q3-B |
| 8 C.2 "a list nobody reads" contradicted | Replaced: the two readers (ingress `release-authority-decision.helper.ts:74-84`; dependency closure at admission and runtime) are named | C §C.3 "Correction from version 1" |

## Sections 2-3 (refutations and alternatives)

| Review finding | Version 2 change | Where |
| --- | --- | --- |
| §2.1(1) status depends on login in the same manifest; C-B makes it unadmittable | Stated as fact F-2; C-B's "Code: none" / "If wrong: none" withdrawn; C-A recommended | Q2 §2.1 F-2, C §C.3, C.4 |
| §2.1(2) containment not implemented in code | Stated plainly as a code defect under either option | C §C.2, "What accepting ... would not do" |
| §2.2 Q2-S1 "nothing new" refuted on availability | F-3 records the CSRF-after-reload fact and its cost | Q2 §2.1 F-3, Q2-S1 |
| §2.2 Q2-C1 does not settle "reads" | Raised as owner question O-1 | section O, O-1 |
| §2.2 Q3-A part (i) already exists | Recorded in §3.1 and Q3-A "Code" | Q3 |
| §2.2 Q4-A "If wrong" ignores real self-hosted data | Operator risk recorded under rejected Q4-A | Q4 §4.2 |
| §3.1 C-A without weakening | Adopted as recommendation, P-6 text as the review proposed plus the boot-order sentence | C §C.4-C.6 |
| §3.2 Q4-B with ADR:594 label, AC-012 scoping | Q4-B rewritten; scoping sentence is new P-5, only if O-2b | Q4 §4.2, P-5 |
| §3.3 / §4.4 option between C1 and C2 | Q2-C3 (opaque subject reference) added and recommended | Q2 §2.4, §2.5 |

## Section 4 (cost of Q2-C1) and 4.5 wording

| Review finding | Version 2 change | Where |
| --- | --- | --- |
| §4.1 rows 1-12, §4.2 forced changes | F-4 and Q2-C1 costs cite the parsers, `bff-session-client.ts:75`, `sign-in-flight.ts:67`, `:14-16`; Q2-C3 lists the portal changes | Q2 §2.1 F-4, §2.4 |
| §4.5 Q2-S1 "Could admit" wording | Applied | Q2-S1 |
| §4.5 P-3 subject reference + CSRF without stage two | Applied (P-3 last two sentences and "Refresh includes ..." sentence) | P-3 |
| §4.5 Q2-S1 dependency bullet | Applied (requires C-A or catalogue change) | Q2-S1 "Code" |

## Section 5 (what the draft missed)

| Review finding | Version 2 change | Where |
| --- | --- | --- |
| §5.1 MFA verification | Deferred to stage two, class named in P-3; what does not work stated; the "sign-in includes MFA" alternative with its "This weakens:" | M-1, P-3, Decisions 9 |
| §5.1 CSRF bootstrap after reload | Q2-S3 and owner question O-3 | section O, Q2-S3 |
| §5.1 recovery, setup, invitation | Recovery start/complete and setup complete named now with ids, identity, budgets, returns; preview and accept deferred with consequences | M-2, M-3, P-1, Decisions 10-11 |
| §5.1 revoke-all; portal dead path | Named as not `PRE_PRINCIPAL` in P-3 and Q2-R1; dead path recorded | Q2-R1, P-3 |
| §5.2 version check cannot join | Explained (pair, `BEARER: null`, one baseline per target); deferred | Q1 §1.3, M-4 |
| §5.3 surface_channel source | Fixed per operation id; added to R-2 and P-1 | section 0, §1.3, P-1 |
| §5.3 sign-in identifier | R-4 and P-1 sentence | section 0, P-1 |
| §5.3 Origin; `publication_id` | No change needed (review: not a defect; confirmed) | — |
| §5.4 boot ordering | New §1.5 | Q1 §1.5 |
| §5.5 P-4 wording (three changes) | All applied | Q3-A, P-4 |
| §5.6 Q1/P-1 wording (four changes) | All applied (recovery/setup ids recorded now) | §1.4, §1.3, P-1, M-2 |

## Section 6 and the ten-line owner list

| Review finding | Version 2 change | Where |
| --- | --- | --- |
| §6 legacy precondition has no mechanical gate | Stated in Q2-S1 and "What stays open" | Q2-S1, open list |
| §6 Vercel project re-creation changes the key | Stated under Q1-A | Q1-A |
| §6 P-5 operator mistake | Under rejected Q4-A | Q4-A |
| Owner list 1 (S1 vs C-B) | C-A recommended; Decisions 4 | C, Decisions 4 |
| Owner list 2 (P-5) | Q4-C recommended, Q4-B alternative | Q4, Decisions 12-13 |
| Owner list 3 ("reads") | O-1 | section O, Decisions 1 |
| Owner list 4 (userId) | Q2-C3 | Q2, Decisions 5 |
| Owner list 5 (logout after reload) | F-3, Q2-S3, O-3 | Q2, Decisions 6 |
| Owner list 6 (MFA) | M-1 | Decisions 9 |
| Owner list 7 (surface/channel; version check) | §1.3, M-4 | Decisions 3, 11 |
| Owner list 8 (invited staff) | M-2, M-3 | Decisions 10-11 |
| Owner list 9 (OD:1110) | Corrected | Q2-S1 |
| Owner list 10 (containment not implemented) | C.2 | C |

## Task items not tied to one review row

| Item | Where |
| --- | --- |
| Owner question on AC-012's `ENABLED` clause scope (TRUST-R2 IP-3 scoped only keys, `ADR007_TRUST_R2_RECEIPT.md:35-36`) | section O, O-2; Decisions 12 |
| Closing sections rewritten for version 2 | "What accepting this would and would not do", "What stays open after acceptance" |
| "Decisions for the owner" numbered list | new section before the closing sections |

## Recorded disagreements and corrections to the review

1. **C-A "weakens no ADR or owner-decision sentence" (review verdict on the conflict).** Kept as the
   recommendation. Recorded in draft C.5 as an observation with both readings: ADR:661-662 says "A staged
   profile replaces the enabled baseline for its cohort", while under C-A the cohort's `PUBLICATION` entries
   are never served from the cohort manifest. Reading 1 (the review's): this is already implied by ADR:723
   with ADR:653-658, so nothing is weakened. Reading 2: "replaces ... for its cohort" covers every operation a
   cohort member reaches, so stating otherwise narrows it. The owner decides. Runtime behaviour is the same
   under either reading, and C-B states the same serving rule.
2. **Factual correction to review §2.1(2), conclusion unchanged.** The review says no non-spec file under
   `backend/src/release-authority/` other than `profile-selector.helper.ts` mentions the baseline.
   `release-authority-transition.helper.ts:42, 80-81` and `release-authority-control.transport.helper.ts:36`
   also mention it, as the refusal `COHORT_CANNOT_BE_BASELINE` (a cohort manifest cannot become `ENABLED` or
   `SUSPENDED`). Neither compares a cohort's set with a baseline's, so "containment is not implemented" holds.
