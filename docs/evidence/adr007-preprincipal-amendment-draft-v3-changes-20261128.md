# ADR-007 pre-principal amendment draft: version 3 change note (subtraction pass)

- Draft: `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`, edited in place.
- Answers: `docs/evidence/adr007-preprincipal-draft-review2-20261128.md` ("review 2"), verdict NOT READY.
- Line count: 1,200 before (version 2, commit `46dfa6981a`), 1,189 after.
- ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`) SHA-256:
  - before: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`
  - after: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`
- The draft stays unsigned and accepts nothing.

## Review 2 blockers

| # | Blocker | What changed, where |
| --- | --- | --- |
| 1 | No P-1 id for the Q2-S3 CSRF read | Made an owner question (O-3). O-3 now says the read needs its own id under either reading (`entries.ts:5`, `check-release-catalogue.mjs:122`), and that neither status half keeps `auth.bff.web_session_status` (`entries.ts:14-15`). Q2-S3's "weakens nothing" claim is removed (Q2-S3, 2.5, Decision 3). Q2-S1 is named as the alternative needing no new id, with its F-3 cost. P-1's "(refresh, including the safe read ...)" parenthesis is deleted; the note after P-1 says P-1 cannot be pasted with Q2-S3 until the read's id is chosen. The misreading "which keeps the id is a catalogue decision" is deleted. |
| 2 | C-A/P-6 "admitted" vs OD:1108 "ENABLED before any cohort is STAGED" | Made an owner question (new O-4). The OD:1108 sentence is quoted in full with two readings; O-4 says P-6 as written implements O-4b and that Q4-C's practice plan depends on the answer. "Weakens nothing" is removed from Decision 7 (was 4), C-A's "Weakens" bullet, C.5 and the summary table. The false "enforces OD:1108's 'before any cohort is STAGED'" (C-A piece 2) and "Under C-A the containment check enforces it" (1.5) are replaced with pointers to O-4. |
| 3 | P-4 merges cookie-plus-Bearer into the 503 | Deleted the P-4 sentence "This refusal is the AC-006 denial ...; it answers with the registered 503." P-4 now keeps the 503 for an undeclared channel and "stays rejected as ambiguous (ADR-005)" for both credentials. Q3-A code item (b) narrowed the same way. Decision 10 (was 8) loses "Weakens nothing" and states the ambiguous rejection (ADR:957-958, ADR5:58-59). |
| 4 | P-3 decides O-1 and invitation preview | P-3's last sentence now applies to "a response of an operation in the identifier list below" (the P-1 ids), not to every `PRE_PRINCIPAL` response; the Q2-C2 variant sentence is scoped the same way. M-3's deferral is unchanged. |
| 5 | Fixed PORTAL/web-production pair vs ADR:550-552 | Made an owner question (new O-5): ADR:550-553 quoted in full, two readings, P-1 as written takes O-5a. The former Decision 3 ("Weakens nothing") is removed; it is now Decision 5 with no recommendation. 1.3 and the note after P-1 say they take O-5a. |
| 6 | Recovery/setup ids served once an entry exists, skipping LB-06 | The three ids are removed from P-1, together with P-1's "not served until a catalogue entry ... exists" sentence. M-2 is cut to routes, the OD:1108/OD:2357 LB-06 reason and the one-sentence consequence. Decision 12 (was 10) is the deferral; "would do" no longer lets them be served; "stays open" names the second amendment. M-3's consequence corrected (staff can no longer set a password). |
| 7 | `subjectRef` has no key, rotation or custody-owner rule | Searched ADR-005 and ADR-007. The only server-key custody rule for the session layer, ADR5:42-44, is quoted in Q2-C3; it governs encryption at rest with read-old rotation, which does not fit a value the portal compares for equality. So no rule fits: "the key, rotation and custody owner of the subject reference, and the ordering between the response change and the baseline's ENABLED" is an open item that blocks `ENABLED` (Q2-C3, Decision 8, "stays open"), with the cost of a key mistake (every user's local state is purged). The v2 HMAC/origin sketch and the "sequencing fact, not an owner act" sentence are deleted. "without inventing design" deleted from "would do". |

## Review 2 "What the owner should be told"

| Line | What changed, where |
| --- | --- |
| 1 (Q2-S3 read has no id) | As blocker 1: O-3, Decision 3. |
| 2 (P-6 admitted vs ENABLED; Q4-C relies on it) | As blocker 2: O-4, Decision 4; Q4-C and 4.3 now say "depends on O-4" / "subject to O-4"; Decision 13 "subject to Decision 4". |
| 3 (P-4 cookie-plus-Bearer) | As blocker 3: P-4, Q3-A, Decision 10. |
| 4 (P-3 decides O-1 and preview) | As blocker 4: P-3. |
| 5 (pair vs ADR:550-552; R-2 contradiction) | Made an owner question (O-5). R-2 now reads "never carries a tenant, school, principal, grant or account identifier, and its resolver never reads any of these, or a surface/channel pair, from the request", which agrees with P-1's fixed pair. No third sentence added. |
| 6 (recovery/setup skip LB-06) | As blocker 6: P-1, M-2, Decision 12. |
| 7 (`subjectRef` key; ordering not enforced) | As blocker 7: Q2-C3, Decision 8, "stays open". |
| 8 (ADR:664-665 already settles disagreement 1) | C.5's two-reading observation is replaced by two sentences citing ADR:664-665. |

## Review 2 open questions

- Is a practice or self-hosted stack an "environment" under OD:1108: merged into O-4 and Decision 4.
- The pair versus ADR:550-552: O-5 and Decision 5 (duplicate of owner line 5, merged).

## "Weakens nothing" re-check against review 2 §3

| v2 Decision | v3 Decision | Result |
| --- | --- | --- |
| 2 Q1-A | 6 | Claim removed; "This reinterprets OD:1108 ... 'per environment' as per deployment target" added, OD:1108 quoted in Decision 4. |
| 3 pair | 5 | Claim removed; owner question. |
| 4 C-A | 4 and 7 | Claim removed; owner question. |
| 5 Q2-C3 | 8 | Claim removed; states the reading of ADR:728-729 (quoted) and the blocking key item. Q2-C3's section claim replaced likewise. |
| 6 Q2-S3 | 3 | Claim removed; owner question. |
| 7 Q2-R1 | 9 | Kept; review 2 §3 item 7 found no weakened sentence. |
| 8 Q3-A | 10 | Claim removed; quotes the ambiguous-rejection and 503 sentences. |
| 9 MFA | 11 | Kept; review 2 §3 item 9 found no weakened sentence. |
| 10 M-2 | 12 | Claim removed; now a deferral with its consequence. |
| 13 Q4-C | 13 | Claim removed from the Decision; "subject to Decision 4". |

Decisions are renumbered 1-14: the five owner questions with no recommendation (O-1 to O-5) first; the former "Q2 status" item is folded into Decision 8's pointer to Decision 3; former Decisions 10 and 11 are merged into 12.

## Sections added

- `### O-4` and `### O-5` (two subsections inside the existing section O): the task requires these re-readings of signed text, and review 2's two open questions, to be stated as owner questions; O-4 also carries review 2's "environment" question.
- No new top-level section. "What changed from version 1 (summary)" was replaced by a shorter "What changed in version 3 (summary)" in the same place.

## Not changed (outside the numbered blockers and owner lines)

Review 2 §4.2 (the `AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED` refusal outside a restricted runtime), §4.3 first bullet (C-A piece 4's parenthesis), §4.6 (M-1's reason), §4.7 (O-1 options, O-1c date) and §5 items 2, 4, 5 and 6 are not numbered blockers and are left as they were.
