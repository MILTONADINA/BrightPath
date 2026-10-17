# R124 independent review — working findings

This is a working review record, not a frozen late-finding inventory, bundle
approval, qualifying launch receipt or clean sweep. The owner authorized
independent review and the full shipping scope on 2026-09-05. Engineering is
active; the earlier lack-of-review-authority blocker is superseded.

## Reviewed baseline

Source-only external bundle:
`fail-closed-reseal-20260904T040307Z`, under the R124 adjudication evidence root.

| Member | Reviewed SHA-256 |
| --- | --- |
| README.md | e137ac39fd745c0a1b001819a19345ffeee76c9271931296039958a613176e7d |
| dispatch_reinspection.py | 13c89e3a3c21f620775775e22c85aef677db27ba545f1793ec543b5b3d6ac606 |
| reseal_builder.py | fc9df02123a4ecc0e423c598a9fc786ef86a482bc5a7094c6711773a09110c98 |
| test_reseal_builder.py | 1d34834bcebd3dd4fee22f6d042d79407e8616f6ce71f2070fb2e48da6fff062 |

The author's 135-test baseline passed in 2929.782 seconds. Fresh independent
review subsequently found the issues below; that green run does not close them.

## Findings requiring repair and verification

| Local review ID | Clause | Finding | Evidence/status |
| --- | --- | --- | --- |
| REVIEW-0905-01 | INV-VERIFY-048, INV-VERIFY-049 | Resumed/manifest result B can retain execution lineage from raw result A: the successful-attempt validator checks normalization and publication bindings separately without comparing captured published bytes to the permitted transform of raw bytes | Corrected; focused discovery+terminal regression passes after accepting both substitutions on original code; bounded independent source rereview found no additional defect; aggregate verification pending, not CLOSED |
| REVIEW-0905-02 | INV-VERIFY-043 (scope extended), INV-VERIFY-047, INV-VERIFY-049 | Empty results skip attempts-layout validation before the version probe and paid dispatch; a caller-pinned stray file can fail only after work | Complete preflight implemented; producer-compatible failure/residue and same-byte identity regressions pass; bounded independent rereview complete; aggregate verification pending, not CLOSED |
| REVIEW-0905-03 | INV-VERIFY-046, INV-VERIFY-015 | Structured assertion RED with a signal exit can pass nonzero-only checks | Corrected at shared parser entry and both receipt admissions; Jest failure exit fixed in canonical argv; RED/GREEN typing and Jest omission/change regressions pass; bounded independent rereview and guard-removal mutations complete; not CLOSED |
| REVIEW-0905-04 | INV-VERIFY-046 | Vitest leaf title can mask contradictory full identity; declaration location is unchecked; path suffixes admit another checkout | Reviewed full identity, canonical argv, strict consumer and final-decision replay integrated; focused native/hostile/mutation tests pass; aggregate qualification pending, not CLOSED |
| REVIEW-0905-05 | INV-VERIFY-046 | Assertion-class words inside a runtime error can satisfy substring matching | Vitest correction integrated; custom foreign-checkout origin corrected with 4 focused methods passing and bounded rereview; remaining Jest/Playwright/Deno class-origin and Flutter origin/coherence gaps independently identified and native shapes investigated; OPEN |
| REVIEW-0905-06 | INV-VERIFY-046 | Loader closure records symlink text but not executable targets outside captured roots | Reachable graph and plan-wide exact mutation catalogue implemented; final 12-test focused batch PASS199.291s, including graph/two-group/role-window regressions and guard-removal controls; bounded independent rereview complete; aggregate qualification pending, not CLOSED |
| REVIEW-0905-07 | INV-VERIFY-046 | Vitest suite count includes nested suites, but parser requires exactly one suite | Complete native suite inventory and strict graph/state consumer integrated; native nested GREEN/RED and skipped suites pass; aggregate qualification pending, not CLOSED |
| REVIEW-0905-08 | INV-VERIFY-046 | Native Vitest JSON omits unhandled errors; a valid assertion report plus an unrelated unhandled rejection is admitted as RED | Canonical lifecycle projection and strict consumer reject actual native unhandled RED; removal of only that error admits its positive control; aggregate qualification pending, not CLOSED |
| REVIEW-0905-09 | INV-VERIFY-046 | Flutter proof command runs from repository root without its package manifest; parser also expects loader hidden metadata on testStart rather than the native testDone event | Package cwd/full identity and native paired lifecycle/class/origin implemented and tested; complete native loader qualification remains OPEN for config reachability, executable caches and SDK mutable state |

Native runs now substantiate REVIEW-0905-07 and -08 and the need for a coherent
reporter/identity correction across -04/-05/-07/-08. See
`R124_NATIVE_VITEST_REPORTER_20260905.md` for exact inputs, commands/environment,
outputs and evidence limits. The built-in JSON format discards required facts;
merely loosening its suite-count check would create false admission.

The canonical repository-owned reporter is now implemented and independently
source-rereviewed, with 54 passing author-run unit/native/mutation tests. The
native dynamic-skip case corrected the draft consumer criterion: absent final
diagnostics do not establish non-execution; retained mode must also be skip or
todo. See the native evidence document's implementation section for exact
source/log hashes and review findings. The external consumer, reviewed identity,
canonical argv and direct reporter-file closure binding are now integrated.
Seven focused methods pass, including native, guard-removal, receipt and final
decision paths. Full reachable loader closure is still open. The integration
review caught and corrected assertion-origin matching, skipped retry typing,
and missing execution-root propagation in catalog replay. This is not bundle
qualification; all status distinctions in the table remain in force.

Reviewer tasks `protocol_admission_review_v2` and `protocol_proof_review_v2`
were independent read-only inspections. Their coverage was bounded, not an
exhaustive bundle certification. The proof reviewer checked installed reporter
sources: Vitest JSON emits string failureMessages and optional task locations;
do not invent structured class fields. Jest failure exit is configurable.

The committed control plane at HEAD
`1906d120d317b0ad9e0271e5b0ea7b8a270131cb` lacks the proposed
`launch-protocol-tool` implementation currently in the dirty tree. The committed
launcher, reviewed bundle manifest and settled source remain admission work;
direct bundle execution cannot manufacture that authority.

## Scope review

Flutter configuration follow-up: selected ancestor configs and sibling graphs
now join attestation admission, with lower absences and final insertion checks.
The private configuration projection/validator is separately implemented and
tested, not yet execution-integrated. Independent review caught encoded-control
and late-selection-insertion defects; corrected source rereview found no new
concrete defect in this bounded component. Actual installed data corrected an
overstrict missing-lib assumption for asset-only packages. See
`R124_FLUTTER_CONFIG_PROJECTION_20260905.md`. REVIEW-0905-09 remains OPEN.

Subsequent supplied-catalogue copying review found missing directory identity/
mode retention, unbounded source growth and late-output validation gaps. These
were corrected with causal boundary tests, retained directory metadata brackets
and guard-removal controls. Final bounded source rereview found no new defect;
author-run configuration/copying batch: 15 methods PASS0.745s. See
`R124_FLUTTER_INPUT_STAGING_20260905.md`. Input copying is now implemented;
complete inventory, SDK aliases and native execution integration remain OPEN.

SDK alias follow-up: explicit alias capture/staging and complete target-subtree
coverage are now implemented. Bounded independent policy/code review found no
additional concrete defect, while clarifying cycle semantics and metadata-bracket
wording. Author-run 25-method focused aggregate PASS1.761s includes all 17 real
SDK links and copying/resolving one complete Darwin framework subtree. See
`R124_FLUTTER_SDK_ALIASES_20260905.md`. Full inventory and native-loader/runtime
compatibility remain OPEN; alias filesystem resolution is not an execution proof.

`full_scope_contract_review` identified and rereviewed the narrow-pilot
implementation ban, authority wording, smaller-release preference and trust
implementation/production-activation distinction. Corrections are in
`PRODUCT_SPEC.md`, `SHIPPING_SCOPE_DECISION.md` and ADR-007. This is not full
semantic specification approval: 173 legacy draft register rows and the
country/institution applicability matrix still need exhaustive reconciliation.

Do not bulk-approve those rows or count disabled workflows as complete. Every
Blueprint family remains required for shipping; engineering order is not a
scope exclusion.

## Repair constraints and remaining work

- Attempts preflight must distinguish atomically published outcome receipts
  from receipt-less interrupted work. Validate every root entry before the
  version probe, even with no results. Empty known-slice attempt directories,
  partial stream publication and recognizable private staging leaves may be
  legitimate interruption residue, but must never count as success. Published
  receipts require closed schemas, source/bundle/dispatcher/file bindings and
  producer status validation. Preserve failed raw bytes without treating them
  as valid model results. Extend the normative preflight clause before the fix.
- Vitest must use its actual pinned reporter semantics: enable task-location
  collection, bind the selected declaration and complete identity to the
  reviewed root, and obtain native nested-suite reports before changing suite
  accounting. Its JSON failureMessages are strings, not structured class
  objects. Do not invent an error-class field to make fixtures pass.
- Loader closure needs a cycle-aware reachable graph and role-aware source
  mutation handling. The installed dependency graph reaches four ordinary
  workspaces (`apps/marketing`, `apps/portal`, `backend`, `packages/shared`)
  outside dependency roots. Rejecting all such links would reject legitimate
  installation; silently ignoring them leaves executable inputs unbound.
  Capture alias edges and target bytes, handle missing targets explicitly,
  refuse true link-resolution loops and unreviewed external membership, and
  preserve exact allowed mutation/restoration without exempting whole source
  trees or unrelated ignored inputs. This is now implemented with a catalogue
  derived from the complete validated plan, not artifact exemption claims.
  The first draft's group-local metadata handling would falsely invalidate
  later groups; independent review identified that defect and actual relative
  Darwin alias compatibility. Both are corrected. Graph, two-group execution/
  replay, inactive-source/extra-catalogue rejection, retained-inode restoration
  and pre/post-child guards have focused tests. See
  `R124_LOADER_CLOSURE_20260905.md`; source review alone is not runtime proof.

The focused corrections are not a reason to rerun the expensive full suite
while the clause-wide -05 sweep remains unimplemented, with native
interruption/late-process coverage also pending. Use bounded regressions and
independent rereview per coherent repair, then run the full settled-bundle
battery. Every changed member requires new bundle admission before qualifying
transition work.
