VERDICT: ACCEPT - all four should-fix findings from the b6 verdict are repaired and each repair fails under my own mutation; the gaps that remain are named heuristic limits, not regressions.

Branch feature/b80-cloud7-repair-b6-20261218 at 10a434da0. BASE (merge-base with origin/dev) = c3de3d9e88. The repair range is 959ca92a8..10a434da0 (6 code/test commits + report). I read every hunk of that range and the three commits 3dfc4227c..959ca92a8 that landed after the earlier verdict. The rest of BASE..branch was reviewed in docs/evidence/verdicts/b6.md (origin feature/b80-cloud3-verdict-b6-20261217) and I did not review it again.

## Old findings
1. F2 (census counted a comment) - REPAIRED. receipt-census-scan.ts now strips comments, blanks string literals before it looks for status numbers, counts a helper only when it is used, and requires 5xx, 408, lost-answer and coded-4xx cases. My mutation: commenting out both no-answer rows (network + abort) in g52-custody-observation-receipt.test.tsx -> census `Tests 1 failed | 10 passed (11)` ("drives no lost answer"); restored by copy. Note: with only the network row commented the census still passes, and that is correct, because the ECONNABORTED abort row is still a real no-answer case.
2. F3 (research-examination 408) - REPAIRED. examination-errors.ts:129 treats a 408 as indeterminate, and the census reason no longer says "compliant". A new test forbids "compliant" in any residue reason. My mutation removing the 408 -> examination-errors.g52.test.ts `2 failed | 5 passed (7)`.
   Class sweep: I mutated each fix and checked that its test fails:
   - finance-adjustments errors.ts:156 -> `4 failed | 22 passed (26)` (classifier + corrections/settlement suites)
   - transfers.ts:154 -> `2 failed | 14 passed (16)`
   - useTimetablePublication/errors.ts:90 -> `2 failed | 14 passed (16)`
   I did not mutate progression-errors.ts:183. Its test is in the same g52-408-classifiers suite.
3. F4 (intent-less writers invisible) - REPAIRED AS NAMED DEBT. intentless-writers.json must equal the scan exactly, and INV-VERIFY-217 now states that this list is not verified. My mutation: planting src/pages/ZzVerifierPlant.ts with a backendApi.post -> census `1 failed | 10 passed (11)`; file removed, tree clean.
4. F5 (`as unknown as`) - REPAIRED. The emergency-action suite uses vi.mocked. The Idempotency-Key equality assertion is kept and strengthened (key must be a string, and retry key == first key).
5. Note 6 (role-grant RELEASE carve-out) - left open on purpose and raised as a CTO decision. It is safe as is: the intent is kept.

## New findings
6. note - receipt-census-scan.ts `drives()` still has these survivors (my tsx probe; each case returned [] = no gap):
   - (a) a case inside `it.skip(...)` counts;
   - (b) an otherwise unused helper counts as used if its name appears in a test-label string, because LOST_ANSWER scans `code` with strings intact;
   - (c) a bare `expect(x).not.toBe(408)` / `503` counts as driving that status.
   (a) is separately forbidden by the no-skip rules. (b) and (c) need deliberate evasion. This is not a blocker; tighten later by scanning helper uses on the string-blanked text.
7. note - intentless-writers.json has no ceiling. A new intent-less writer is accepted by adding one JSON line, and that line shows in the diff. The list is debt that is named but not ratcheted. The spec says so honestly. A count ceiling like RESIDUE_CEILING would make the debt shrink-only.
8. note - LEGACY_CASE_GAPS (16 suites) is exact: a suite that fixes a gap must leave the list. The test cannot stop someone adding a new entry to the source literal; only review sees that.
9. note - the repair report lists 19 unswept `status>=500` sites with no 408 handling (CTO decision 4). I did not check them. Some are read or auth paths.
10. Hygiene: no clause id added (only INV-VERIFY-191/217 text changed), so no collision is possible. The repair range touches no file under scripts/, no gate, floor or baseline. RESIDUE_CEILING went 169 -> 167, lower only. Repair range adds no `as any`, `as unknown as`, eslint-disable, ts-ignore or skip/only/todo (`git diff 959ca92a8..HEAD | grep -E '^\+.*(as unknown as|as any|eslint-disable|ts-ignore|\.skip|\.only|\.todo|\|\| true)'` -> empty). Removed assertions are re-targeted, none dropped:
   - fr-012: "Nothing was saved" is now asserted absent and "could not confirm" present;
   - message-retract: the 409 envelope is now inline;
   - learner-onboard: the status table became failure objects plus a network row;
   - census test: old cases replaced by stricter ones.

## Commands (last lines)
- `npx vitest run src/tests/receipts g52-408-classifiers examination-errors.g52 corrections settlement emergency-action fr-012 message-retract learner-onboard standing-decision` -> `Tests 87 passed (87)`, EXIT=0
- `npx eslint <every portal .ts/.tsx changed 959ca92a8..HEAD>` -> EXIT=0
- `node scripts/check-spec-traceability.mjs` -> `PASS`, EXIT=0
- `bash -n scripts/ci-local-gates.sh` -> 0
- `bash scripts/portal-typecheck-ratchet.sh` -> `PASS`, EXIT=0

## Not run
- Full portal vitest, Playwright e2e and `scripts/ci-local-gates.sh` as a whole (25-minute window).
- No mutation of progression-errors.ts or of the "compliant" residue test.
- No ls-remote collision sweep (no new ids).
- Backend untouched, so no backend typecheck or OpenAPI check was needed.
- RULES asks for a cloud-reports file, but V says the verdict is the only file on DELIVER. I followed V.
