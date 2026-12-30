# Independent BrightPath requirements cleanup — 2026-12-09

Owner direction: requirements describe BrightPath, not a reference product.
INV-STRUCT-011 remains the anti-copying authority and now also rejects tracked
reference names and external studies. Product runtime behaviour is unchanged.

## Decisions taken

- Preserve all feature requirements and acceptance criteria; replace attribution
  with existing Blueprint, UX, school-policy and file-lifecycle reasons.
- Preserve BrightPath design constraints separately in
  `docs/product/BRIGHTPATH_REQUIREMENT_NOTES_20261009.md` and
  `docs/product/BRIGHTPATH_WORKFLOW_NOTES_20261129.md`. These historical design
  inputs cannot approve a release or resolve unsigned/open decisions.
- The non-create POST status idea had only external-observation justification in
  the removed note. Keep it neutral, with no invented BrightPath rationale; the
  approved API contract remains authoritative.
- Attendance approval and history access after relationship loss remain open
  school/privacy questions. No policy is invented here.
- Remove one obsolete secret-scanner exception tied to a removed note,
  tightening rather than expanding the exception list.
- Retain the 200-document corpus floor, 23 shape fixtures and gate test
  floor 15. Extend the existing registered test file; no new script/test file is
  introduced.
- Worker-facing dot-folders are included in the tracked-path and content census.
  Dependency names, drawing surfaces and CSS off-screen panels remain unchanged.

## Removed files retained in history

Paths below redact the reference product; the path digest uniquely identifies
its original spelling without reintroducing it. Review
`git diff --diff-filter=D` against the parent for original names. History
removal is an owner decision, not performed by this change.

- `docs/evidence/b39-assemble-20261129.md` (path identity
  `"sha256:96283453048cb430014eee807ba3f0af72e34da9e0678624311e6be1776b8037"`;
  prior content
  `"sha256:5f97d29fe1bd142650baf3fdc3360c089aa802d0970b7169efb72d0082a0c01b"`).
- `docs/evidence/[reference-product]-ideas-four-questions-20261129.md` (path
  identity
  `"sha256:e36f21ece18cb9041bbede79a58fedcacc98fa5ecac4e99a3df66cf2234dffd0"`;
  prior content
  `"sha256:90ce2f0c319c2422448136415ce919b6ecea87df72767514ffc0da742178ed60"`).
- `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md`
  (path identity
  `"sha256:029ec9a37910f7725604aa5f7bd04a1f961922c9abfc39b8097c98611e3b26f2"`;
  prior content
  `"sha256:cf58fc4c01336fcb1ac6a36758bb5d29315c332c63a0cec65c4a52b2a740cdf2"`).

## Complete original product-sense inventory

Baseline: parent commit 2e45658698. 331 content occurrences and 3 path
occurrences; every original product-sense line is listed below. Counts include
readable detector vocabulary and product-specific identifiers, not innocent
drawing/dependency/panel senses.

| Original file:line (names redacted)                                                  | Product-sense occurrences |
| ------------------------------------------------------------------------------------ | ------------------------- |
| `.gitleaksignore:18`                                                                 | 2                         |
| `backend/src/assignments/journey/lms-assignment-journey-fr-006.spec.ts:180`          | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8196`                           | 2                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8197`                           | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8208`                           | 2                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8209`                           | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8220`                           | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8221`                           | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8222`                           | 1                         |
| `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md:8223`                           | 1                         |
| `docs/evidence/b39-assemble-20261129.md:17`                                          | 1                         |
| `docs/evidence/b39-assemble-20261129.md:27`                                          | 1                         |
| `docs/evidence/b39-assemble-20261129.md:36`                                          | 1                         |
| `docs/evidence/b39-assemble-20261129.md:96`                                          | 1                         |
| `docs/evidence/b39-assemble-20261129.md:104`                                         | 1                         |
| `docs/evidence/b39-assemble-20261129.md:133`                                         | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:1`               | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:5`               | 3                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:6`               | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:9`               | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:16`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:17`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:44`              | 4                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:46`              | 4                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:51`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:52`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:55`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:56`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:63`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:65`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:69`              | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:124`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:128`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:129`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:159`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:161`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:176`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:180`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:182`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:209`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:213`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:216`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:221`             | 1                         |
| `docs/evidence/[reference-product]-ideas-four-questions-20261129.md:222`             | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:1`   | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:5`   | 5                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:9`   | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:16`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:33`  | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:36`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:42`  | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:48`  | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:51`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:60`  | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:63`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:74`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:77`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:88`  | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:91`  | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:102` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:105` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:112` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:116` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:125` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:134` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:138` | 6                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:141` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:153` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:156` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:168` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:171` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:180` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:183` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:194` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:197` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:207` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:216` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:227` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:230` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:239` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:242` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:251` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:254` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:264` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:267` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:276` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:279` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:289` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:292` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:301` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:304` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:308` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:313` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:322` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:328` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:331` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:334` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:337` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:346` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:349` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:359` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:362` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:372` | 5                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:375` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:386` | 4                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:389` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:399` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:406` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:410` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:416` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:419` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:428` | 3                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:431` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:440` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:443` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:453` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:456` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:461` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:465` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:468` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:478` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:481` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:489` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:491` | 2                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:494` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:504` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:527` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:528` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:529` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:532` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:533` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:535` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:537` | 8                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:548` | 1                         |
| `docs/product/LMS_LESSONS_[reference-product]_[reference-product]_2026-10-09.md:552` | 1                         |
| `features/feature-41-ux-journeys.md:11`                                              | 2                         |
| `features/feature-41-ux-journeys.md:117`                                             | 2                         |
| `features/feature-63-lms-analytics-recognition.md:11`                                | 2                         |
| `features/feature-64-lms-assignment-journey.md:11`                                   | 2                         |
| `features/feature-64-lms-assignment-journey.md:678`                                  | 2                         |
| `features/feature-65-lms-assignment-model.md:412`                                    | 1                         |
| `scripts/check-third-party-source-text.mjs:6`                                        | 2                         |
| `scripts/check-third-party-source-text.mjs:58`                                       | 3                         |
| `scripts/check-third-party-source-text.mjs:59`                                       | 2                         |
| `scripts/check-third-party-source-text.mjs:62`                                       | 2                         |
| `scripts/check-third-party-source-text.mjs:66`                                       | 8                         |
| `scripts/check-third-party-source-text.mjs:100`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:191`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:210`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:216`                                      | 2                         |
| `scripts/check-third-party-source-text.mjs:219`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:220`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:228`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:229`                                      | 2                         |
| `scripts/check-third-party-source-text.mjs:231`                                      | 2                         |
| `scripts/check-third-party-source-text.mjs:232`                                      | 1                         |
| `scripts/check-third-party-source-text.mjs:235`                                      | 1                         |
| `scripts/check-third-party-source-text.test.mjs:78`                                  | 1                         |
| `scripts/check-third-party-source-text.test.mjs:79`                                  | 2                         |
| `scripts/check-third-party-source-text.test.mjs:86`                                  | 2                         |
| `scripts/check-third-party-source-text.test.mjs:102`                                 | 1                         |
| `scripts/check-third-party-source-text.test.mjs:104`                                 | 1                         |
| `scripts/check-third-party-source-text.test.mjs:117`                                 | 2                         |
| `scripts/check-third-party-source-text.test.mjs:118`                                 | 5                         |
| `scripts/check-third-party-source-text.test.mjs:124`                                 | 1                         |
| `scripts/check-third-party-source-text.test.mjs:129`                                 | 1                         |
| `scripts/check-third-party-source-text.test.mjs:130`                                 | 1                         |
| `scripts/check-third-party-source-text.test.mjs:134`                                 | 1                         |
| `scripts/ci-local-gates.sh:2233`                                                     | 2                         |
| `scripts/masterpiece/test_third_party_source_text.py:2`                              | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:20`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:21`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:22`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:23`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:47`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:48`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:55`                             | 1                         |
| `scripts/masterpiece/test_third_party_source_text.py:57`                             | 2                         |

## Innocent senses retained

- HTML drawing-element operations, chart selectors and drawing-context errors.
- Flutter headless drawing-surface comments and the iOS storyboard coordinate
  key.
- Image-blur/rendering dependencies in the package lockfiles.
- CSS system colour identifiers and off-screen sidebar mode.
- Detector fixtures describing drawing surfaces rather than a product.

## Verification scope

Focused guard, graph proof, registration, shell, traceability, feature-spec,
tenancy, behavioural-proof, ratchet and gate-floor checks are required. Mutation
proofs cover source quotation, a source-free study and a tracked spec sentence,
plus non-Markdown worker text and a product-named path. Full backend, portal and
Flutter suites are NOT RUN (orchestrator); this change has no runtime/API
change.

## Executed evidence and limits

- `node --test --test-concurrency=2 scripts/check-third-party-source-text.test.mjs`:
  final restored background run: `ℹ pass 19`, `ℹ fail 0`,
  `restored_guard_background_exit=0`. One foreground run timed out under load;
  the required `nice -n 10` background retry completed. Gate floor 15 is unchanged.
- Disabled the hash membership set, ran the same suite, and restored it:
  `name_guard_disabled_mutation_exit=1` (three assertions failed as expected).
- Real tracked-spec sentence probe: `tracked_spec_name_probe_exit=1`.
- Synthetic copied-source probe: `source_expression_probe_exit=1`.
- Synthetic source-free external-study probe: `external_study_probe_exit=1`.
- `python3 -m unittest scripts.masterpiece.test_third_party_source_text`:
  `python_proof_exit=0` (two graph proofs).
- `bash -n scripts/ci-local-gates.sh`: `shell_syntax_exit=0`.
- Script registration tests: `registration_exit=0` (ten tests).
- `node scripts/check-spec-traceability.mjs`: `traceability_exit=0`.
- `node scripts/check-tenancy-invariants.mjs`: `tenancy_exit=0`.
- `node scripts/check-behavioural-proofs.mjs`: `behavioural_exit=0`.
- `node scripts/check-ratchet-maintenance-policy.mjs`: `ratchet_policy_exit=0`.
- `node scripts/check-gate-floors.mjs`: `gate_floors_exit=0`.
- Verification wiring tests: `wiring_exit=0` (48 tests).
- Changed backend assignment suite: `Tests:       9 passed, 9 total`;
  `assignment_test_exit=0`, `backend_eslint_exit=0`.
- Script ESLint (unused variables and useless escapes):
  `scripts_rule_lint_exit=0`.
- Deterministic API freshness: `openapi_freshness_exit=0`.
- API backwards compatibility: `openapi_breaking_exit=0`.
- API response schemas: `openapi_response_schemas_exit=0`.
- Changed feature specs: `changed_feature_specs_exit=0` (four features, zero
  problems). The full 97-feature checker fails with 19 anchor/write-path
  problems. Repeating it on an isolated archive of the parent yields the same 19
  problems and `baseline_feature_specs_exit=1`. These unrelated anchor problems
  are not changed or hidden by this task.

The non-create POST status statement remains neutral because the removed note
provided no independent BrightPath justification. Existing API specifications
remain authoritative. No release, deployment, graph admission or production
convergence is claimed by these local checks.

Self-check ran: all four feature acceptance sections are unchanged from the
parent; the document floor remains 200 and registered test floor remains 15;
no added casts or lint/type suppressions were found. The same-shape sweep has
no remaining product-sense sites; the original sites are enumerated above.
`node scripts/check-third-party-source-text.mjs --audit-names` is the reproducible
case-insensitive whole-token census of tracked text and paths, including
dot-folders. Its output identifies allowed drawing/dependency occurrences by
file and line, without reintroducing readable reference names.
