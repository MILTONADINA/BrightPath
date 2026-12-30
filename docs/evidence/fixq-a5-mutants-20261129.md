# Row A5 fix: the 18 surviving mutants killed, mutation-score script under the ratchet policy

Date: 2026-11-29. Branch: feature/batch38-gates-20261129. Source of the 18: `docs/evidence/gate-a5-mutation-score-20261129.md`.

## 1. Ratchet-maintenance policy

`scripts/check-mutation-score.mjs --record` wrote the baseline with its own `writeFileSync`, so
`scripts/check-ratchet-maintenance-policy.mjs` rejected it as an unregistered maintenance path.

- The baseline rises only: the mirror of shrink-only. `scripts/shrink-only-ratchet.mjs` takes its
  direction from the `compare` callback, but had no comparator for a floor, so it gained
  `compareRatioFloor` (exact integer cross-multiplication, malformed ratios fail closed), with 2 tests
  in `scripts/shrink-only-ratchet.test.mjs` (floor 13 to 15 in `ci-local-gates.sh`).
- `--record` now calls `updateShrinkOnlyRatchet` through the exported `recordBaseline`; no private writer
  remains. It refuses a drop, is a byte-for-byte no-op when nothing rose, and requires the baseline to
  exist (a reviewed commit adds the first one; this mode never creates it). 5 tests added to
  `scripts/check-mutation-score.test.mjs` (floor 25 to 30).
- Registered in `REGISTRY` of the policy as `strategy: 'shared'`, mode `--record`, proof
  `scripts/check-mutation-score.test.mjs` (wired by the `[94]` `node_test_floor`).
- Reading taken (clarification d): the task's "register with its proof test" and "the policy check must
  pass" are both met for this script. The policy still lists 7 OTHER unregistered paths
  (`scripts/masterpiece/*.py`, `scripts/mpesa-mutation-proof.py`, `scripts/semgrep-baseline.py`); they
  are on `origin/dev`, are not this row's, and registering them would need a strategy decision for each.

## 2. The 18 mutants

Test paths are under `backend/src`. "Title" is the jest `it` title.

| # | mutant | behaviour it changes | killed by |
|---|---|---|---|
| 1 | auth/leaf-school-resolution.helper.ts:71 ArrayDeclaration `["Stryker was here"]` | an incomplete (row-capped) grant read would name a bogus school and reach the organization lookup | auth/leaf-school-resolution.helper.spec.ts: "a grant read that hit its row cap names no school and never reaches the organization lookup" (the lookup double answers an active school for ANY id, so only the incomplete-read rule can keep the leaf null; asserts `findFirst` not called) |
| 2-3 | leaf-school-resolution.helper.ts:112 ConditionalExpression `false` (x2) | a missing organization, or an inactive one, would no longer end the resolution (a missing one throws TypeError, an inactive one returns a leaf) | same file: "a label naming an organization that does not exist resolves no leaf"; "a label naming an inactive school resolves no leaf"; "a label naming a school of another tenant resolves no leaf". Those disjuncts were unreachable through the grant path (the grant read already drops group, inactive and foreign schools), so they are driven by the label path of `resolveLeafSchool` itself |
| 4 | leaf-school-resolution.helper.ts:112 StringLiteral `""` | a group root (`type === 'group'`) would resolve as the leaf | same file: "a label naming a group root resolves no leaf" (plus "an active school of the tenant named by a label is the leaf" so the gate still lets a school through) |
| 5 | auth/native-session-cutoff.helper.ts:52 BooleanLiteral `before[0].ended` (drops the `!`) | `first` inverts: a replay writes a second ending custody event, a real ending writes none (INV-SEC-088) | auth/native-session-cutoff.helper.spec.ts: "the transition that ends a live session is first"; "a replay over an already ended session is not first" |
| 6 | cutoff:54 ConditionalExpression `true` | `providerPending` always true | same file: "a capability row the provider confirmed is not pending" |
| 7 | cutoff:54 ConditionalExpression `false` | `providerPending` always false | same file: "no capability row means the provider revocation is still pending"; "a capability row the provider has not confirmed is pending" |
| 8 | cutoff:54 EqualityOperator `=== false` | pending and confirmed swap | same two titles as 6 and 7, plus "the two outputs are independent: a replay can still owe the provider" |
| 9 | cutoff:54 OptionalChaining `capability[0].provider_pending` | no capability row throws TypeError instead of staying pending | same file: "no capability row means the provider revocation is still pending" |
| 10 | cutoff:54 BooleanLiteral `true` (`!== true`) | a confirmed row reads as pending | same file: "a capability row the provider confirmed is not pending" |
| 11 | common/student-relation-scope.helper.ts:40 NoCoverage ObjectLiteral `{}` | `studentReadRelation` was never executed: an emptied relation would drop tenant, live-student and school predicate | common/student-relation-scope.helper.spec.ts: "pins tenant, live student and the route-derived school predicate"; "a learner-only read scope of {} still keeps the tenant and the live-student filter"; "carries the read scope into the relation, never a tenant-wide match" |
| 12 | finance/finance-platform-audit.helper.ts:4 StringLiteral `""` | the platform-action warning loses its `FinancePlatformAudit` logger context | finance/finance-platform-audit.helper.spec.ts: "the platform-action warning is attributed to the FinancePlatformAudit logger context" (a LoggerService sink installed with `Logger.overrideLogger`; the context is the last argument) |
| 13 | audit:31 StringLiteral `""` (action) | the audit row's action is empty instead of `DELETE` | same file: "writes the whole deletion record: action, resource, name and success status" (exact `data`, not `objectContaining`) |
| 14 | audit:32 StringLiteral `""` (resource_type) | resource type empty instead of `SubscriptionPlan` | same test as 13 |
| 15 | audit:34 ObjectLiteral `{}` (changes) | the deleted plan's name is dropped from the evidence | same test as 13 |
| 16 | audit:35 StringLiteral `""` (status) | status empty instead of `success` | same test as 13 |
| 17 | financial/financial-currency.helper.ts:28 StringLiteral `""` | tenant refusal no longer names `tenant configuration` | financial/financial-currency.helper.spec.ts: "a tenant row with no currency is refused as the tenant configuration"; "a missing tenant row is refused as the tenant configuration" (exact message and `details.source`) |
| 18 | financial-currency.helper.ts:43 and :44 StringLiteral `""` | invoice refusal loses `invoice`; unlinked-payment refusal loses `tenant configuration` (two mutants: lines 43 and 44) | same file: "an invoice with no currency is refused as the invoice, not the tenant"; "an unlinked payment with an unresolved tenant currency is refused as the tenant configuration" |

The source record lists 18 Survived mutants plus 1 NoCoverage (row 11), 19 lines in all (leaf 4, cutoff 6,
scope 1, audit 5, currency 3). The table groups the two identical line-112 `false` mutants (rows 2-3) and
the two currency lines (row 18); every one of the 19 lines is named. No mutant was excluded and none is
equivalent: none survives, so no equivalence proof is needed.

Limit: rows 2-3 are mapped to the three line-112 disjunct tests as a group, not mutant by mutant. Stryker's
own result (below) is what proves they are killed: 0 Survived, 0 NoCoverage.

## 3. Scores

Measured with `node scripts/check-mutation-score.mjs --all` (and again with `--all --record`), same
config: concurrency 2, perTest coverage, the five modules' specs only.

| file | before | after | killed / survived / no-coverage |
|---|---|---|---|
| src/auth/leaf-school-resolution.helper.ts | 80.95% | 100% | 21 / 0 / 0 |
| src/auth/native-session-cutoff.helper.ts | 50% | 100% | 12 / 0 / 0 |
| src/common/student-relation-scope.helper.ts | 50% | 100% | 2 / 0 / 0 |
| src/finance/finance-platform-audit.helper.ts | 28.57% | 100% | 7 / 0 / 0 |
| src/financial/financial-currency.helper.ts | 0% | 100% | 3 / 0 / 0 |

Remaining survivors: none. `backend/.mutation-score-baseline.json` was raised by `--all --record`
through the shared rise-only helper ("baseline raised"). The allowlist's spec list gained
`src/auth/native-session-cutoff.helper.spec.ts` for the cutoff module; the allowlist file set and its
sha256 (`ab7d807b...2387a`) are unchanged.

## 4. Wire-shape changes

None. No controller, DTO, OpenAPI, SDK, migration or shared-package file changed.
