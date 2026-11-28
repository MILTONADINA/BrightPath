NOT READY. Blockers: (1) TEXT: T5 names "TRUST-R2 acceptance" as one of the receipts that open AC-012's gate, but the TRUST-R2 receipt binds ADR-007's current bytes (`0bebb15a…`), which the acceptance commit replaces; the rule that the acceptance commit takes over that binding is written only in draft section 6 (draft:364-367), which is withdrawn in the same commit. Exact sentence to add as the last sentence of T5: "For this file as amended to admit sign-in, refresh and logout, TRUST-R2 acceptance is the receipt `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md` together with the owner's signed commit that made that amendment, which supersedes that receipt's digest binding for this file only."

# ADR-007 pre-principal amendment, draft version 5: final check (2026-11-28)

- Checker: an independent worker. I wrote none of the drafts, the reviews, the sheet or the build list. This file is my only change.
- ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`), SHA-256 recomputed with `shasum -a 256`: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`. That is the value the TRUST-R2 receipt binds (`ADR007_TRUST_R2_RECEIPT.md:15`). I did not edit it.
- Inputs: the draft at `7c63451f3b` ("draft:line", SHA-256 `b6cb8caecf134ee535e5d035fe20c56b4bf16cd0689bbf3188eef96236998e97`, 429 lines); review 4 ("R4:line"); the sheet ("sheet:line"); the v5 notes ("notes:line"); the build list ("BL:line"); "OD:line" = `OWNER_DECISIONS_2026-10-07.md`; "ADR5:line" = ADR-005; "R2:line" = `ADR007_TRUST_R2_RECEIPT.md`. Scope: only what changed since `69364d0de8`.
- Paste: I built the pasted ADR outside the repository (scratch directory under the Hermes cache), T5 after ADR:1018, T4 after ADR:732, T3 after ADR:675, T1 replacing ADR:637-638, T2 after ADR:602, bottom-up, with a blank line before T2, T3 and T4. Result: 1321 lines, SHA-256 `e46f5f38b57fb7a198158e5855a1a076ad4af4e50068860b6c086f3117a177d8` (a property of this mechanical paste only, not a value to sign). In the pasted file: T2 at 604-606, T1 at 641-645, T3 at 684-692, T4 at 751-820, T5 at 1107-1113 ("P:line"). Not committed.

## 1. Blockers 1, 2, 3, 4 and 6 of review 4

A script compared each of review 4's exact sentences, whitespace normalised, with the T-text.

- Blocker 1: present verbatim and it ends T4's third paragraph (draft:191-196; P:768-773). The CTO's link-gone sentence now sits before it in the same paragraph; that does not change its meaning, and "above" still points at ADR:726-728 (P:743-745), eight lines up.
- Blocker 2: T3's heading reads "Inserted after ADR:675" with review 4's anchor verbatim (draft:150-154). In the paste the signed sentence "Its production enablement ..." runs whole (P:674-677) and T3 follows the paragraph end (P:682-684).
- Blocker 3: present verbatim, directly after the Bearer-alone sentence (draft:223-227; P:800-804).
- Blocker 4: both replacement paragraphs present verbatim (draft:214-216 and 235-243). As the notes say (notes:22), version 5 keeps the ambiguity, Bearer-alone and MFA paragraphs between them, while review 4's words "to the end of T4" would have deleted them. Keeping them is right: deleting them would have dropped sheet:25-26 and blocker 3's own anchor. Version 4's sentence "While recovery is deferred, a person who fails stage two has no self-service way to end their other sessions until the second amendment." is not lost. Its content is in the deferrals paragraph ("a person who fails stage two has no self-service way to end their other sessions", P:818-819), so sheet:24 is still stated. "That second amendment" follows "an amendment of this ADR names its id" in the same paragraph (P:814-815), so the term is defined. The meaning is identical and nothing is lost.
- Blocker 6: present verbatim, directly after "or role content." (draft:199-203; P:777-780). It matches sheet:29.

## 2. Blocker 5 (T5) against the signed text

Read word by word:
- ADR:999-1001. T5 fills in the term AC-012 leaves open, "all owner decisions at the top of this ADR". It does not narrow the clause.
- ADR:10-18. ADR:10 names TRUST-R2 as "Owner decisions still required". ADR:15 opens the reserved owner acts with "Separately", and T5 leaves exactly those acts out. T5 adds D10-1 to D10-9 to the set, which is stricter than ADR:10 alone. It is the set OD:1087 and OD:1110 tie to AC-012, so there is no contradiction.
- ADR:1002-1004. T5's last sentence restates the per-manifest live-activation receipt for every environment. The first-school `DISABLED → STAGED` receipt stays in the signed sentence.
- OD:1087. T5 matches "every transition to ENABLED in any environment", "Staging transitions are receipted as rehearsals." and "Every D10-1..D10-9 receipt exists before the first of these (AC-012)."
- OD:1110. "AC-012 needs every LB-10 receipt before staging, which R1 provides." matches. OD has exactly nine LB-10 decision headings, D10-1 to D10-9 (OD:941-1102).
- OD:2417 and OD:2685. The staging baseline `ENABLED` rehearsal stays possible under its own receipt.
- T5 restates and scopes. It contradicts none of these lines.

Signed sentences I tested against the sheet's reading:
- R2:52-57, "No authority is granted: ... no manifest reaches `ENABLED`; ... nothing is activated (RELEASE-AUTH-AC-012)". This lists what that receipt does not grant. It is not a standing ban, so it does not contradict the reading.
- R2:35-36, "Staging evidence never satisfies AC-012", and ADR:85-86, ADR:1010-1011. A staging rehearsal under its own receipt is not offered as AC-012 evidence, so these stand.
- No signed sentence contradicts the sheet's reading. There is one gap: TRUST-R2 binds the pre-amendment bytes. That is blocker 1 above. It is TEXT because the fix only moves draft:364-367 into pasted text, following the precedent of R2:20 ("This receipt supersedes that ADR binding only.").

Practice stack: in this clone the TRUST-R3 receipt reads "Status: DRAFT — NOT SIGNED", and `b01ee64e02` is not a valid object here. That is a fact about this clone, not a finding. Its line 31 ("no manifest reaches `ENABLED`") is consistent with T5. T5 gives only a necessary condition (each manifest's own receipt), no practice receipt exists, and the sheet asks for none (sheet:13).

## 3. The two CTO sentences in T4

The two sentences are "If that link is gone when refresh checks it, the refresh is refused and the session is ended." (P:767-768) and "If the key is absent, sign-in and refresh are refused; a key is never generated at boot." (P:780-781).

- Both are the fail-closed choices review 4 §6 named (R4:103-104). BL:8 and BL:13 record them as "this rule is in T4".
- The sheet's key rule (sheet:23) says the key rule goes into the amendment text, and the missing-key sentence is part of that rule. Neither sentence adds a mechanism: one is a refusal plus ending the session in hand, the other a refusal plus a prohibition.
- ADR-005 agrees:
  - ADR5:49-50: "A failed or ambiguous step fails closed and cannot resurrect a terminal session."
  - ADR5:60-62: the boundary "revalidates current user, tenant, organization scope, ... and revocation state".
  - ADR5:42-44 is a different key, the refresh-material encryption key with its rotation overlap, so the no-rotation rule for the subject-reference key does not conflict with it.
- ADR-007 §7 agrees:
  - Ending the session in hand is not the "revoke by reference" that T4 keeps disabled.
  - ADR:748-750 (a suspension does not end sessions) is about a different trigger.
- Logout is not refused when the key is absent. That reduces authority, so it is acceptable.

## 4. Paste check

I re-read 20 lines around each insertion (P:594-618, 630-650, 672-702, 740-830, 1090-1125):
- No sentence is split, and no pronoun dangles: every "Its" near an insertion is signed text with its signed antecedent.
- "the outcome" is defined in the next sentence (P:777).
- The token rule and the tenant-link binding are joined by blocker 1's sentence, and the channel term and sign-in by blocker 3's.
- T-text cites no "T1" to "T5" label.

Non-blocking notes:
- "practice" occurs nowhere in the signed ADR. T1 and T5 introduce it without a definition. Both uses only narrow, and the term was already in version 4, which review 4 accepted. Optionally T1 could read "a practice stack's target (the practice stack of the TRUST-R3 receipt)".
- Draft lines 191, 204 and 256 are over-long. That is cosmetic only.

`node --test scripts/adr007-contract.test.mjs`, run on the scratch tree holding the pasted ADR and the three owner-decision files it reads: `pass 6`, `fail 0`.

## 5. Nothing lives only in the draft

With the sheet and the build list kept, these survive:
- the readings and their reasons (sheet);
- the build list and the engineering choices (BL:5-49), which also answer D-2 (BL:9), D-3 (BL:11), D-5 (BL:12) and the notes' "left for the CTO" items 3 to 8.

One thing vanishes: draft:364-367, "The edited bytes become the owner-accepted text and replace the TRUST-R2 digest binding for that file". The sheet says only that acceptance is a signed commit (sheet:3), and the build list says nothing about it. T5 relies on "TRUST-R2 acceptance", so this rule must be pasted: blocker 1.

## 6. New errors in the sections version 5 touched

None of these is in the pasted text, so none blocks signing. Each is worth correcting before withdrawal:
- Draft:261 ("D-2, D-3 and D-5 stay open"), draft:339 and 341 ("is open (D-2)", "is open (D-3)") and draft:368-371 ("the build list (section 5) and D-2, D-3 and D-5 live only here and in the notes"; "need an owner or CTO answer") are now false. Draft:374 itself keeps the build list, and BL:9, BL:11 and BL:12 answer D-2, D-3 and D-5.
- The build list contradicts itself: BL:28 and BL:30 still say "T2's proof is open (D-2)" and "the no-baseline case is open (D-3)", against its own choices 3 and 5. Replacement for BL:28's tail: "T2's proof is the evidence binding of choice 3." Replacement for BL:30's tail: "with no admitted baseline the cohort is refused (choice 5)."
- The notes predate `7c63451f3b`: the line count and hash at notes:11-13 (424, `d323dc…`) are stale, and the pasted line numbers at notes:77 are now 2 lower than the real ones (for example "the second amendment" is at P:815, not 813).
- The appendix lacks the pair T5 against R2:15 (the digest binding): blocker 1. Every other quotation I checked matches its cited line: sheet:11, 12 and 13, ADR:15-18, 999-1001 and 1002-1004, OD:1087, 1110 and 2685, and BL's ADR:474-475, 559, 563, 572 and 887-888.

## For the owner, at signing

1. You accept that sign-in, refresh and logout are the only steps a person can take before the server knows who they are.
2. Their answers say only "it worked" or why not. They never show school, tenant, role or the raw account id.
3. Each person is told apart by a code made with a secret key. If that key is missing, nobody can sign in. If it ever changes, every portal clears its local data once.
4. If a person's link to their school is gone, their next refresh fails and their session ends.
5. Nothing goes live anywhere, staging and practice included, without your own written receipt for that exact list.
6. Your decisions already on record (TRUST-R2 and D10-1 to D10-9) open that gate, so today's staging rehearsal can go ahead under its receipt.
7. Fix blocker 1 first: one sentence that says your signing commit carries TRUST-R2 over to the edited file.
8. Administrators and you can sign in but do nothing until MFA gets its own entry.
9. Invited staff cannot set passwords and nobody can recover one. A second amendment is required before launch.
10. The cost is the build list beside this file: new answers, order and containment checks, the 403-to-503 fix and the catalogue split.
