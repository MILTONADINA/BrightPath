# G5.8 independent verifier corrections — round 4

Bounded local implementation evidence for F1 and F2 on base `ea7101c647`, branch
`salvage/pf-g5-8-unsaved-input-20261206`. This is not graph admission,
whole-portal convergence, release readiness, live deployment or browser/device
proof. The existing G5.8 residue census remains separate.

## Authority, acceptance and falsifiers

The assigned R4 verifier findings and CTO rulings require ordinary navigation
consent to name the acknowledged input generation, while forced security
teardown remains immediate. A save receipt acknowledges only the generation
sent; editing must remain available during a slow fee save. Clauses:
INV-VERIFY-099 (loss warning/preservation), INV-VERIFY-100 (forced teardown),
INV-VERIFY-013 (sibling sweep).

Falsifiers are observable: an awaited ordinary action leaves without a new
warning after fresh input; a delayed history traversal spends stale consent; or
a fee receipt closes, replaces or marks clean newer local edits. The regressions
use the production router/provider and real fee pages/editors; only
transport/query fixtures are doubled. They are not live-provider evidence.

## Implementation

- Navigation permits carry the acknowledged generation. New dirty registrations,
  changed authored input keys, and native input/change events invalidate
  ordinary permits. The optional input key also covers edits from non-input
  controls; production guarded draft owners report their values, not merely a
  boolean. Unchanged rerenders do not invalidate consent.
- Traversal permits bind both the destination entry and input generation,
  through the actual popstate. The restorative traversal is unconditional so the
  dirty page can be restored. Forced teardown uses a separate forced permit,
  dismisses pending warnings, and is not blocked by later input.
- Fee draft and fee item editors share `useVersionedCollectionEditor`: each save
  snapshots its generation and baseline. A newer generation stays mounted and
  guarded; the receipt updates only the sent baseline and next server revision
  or version. The page announces the saved revision/version and explicitly says
  newer edits are not saved. No pending-request field disabling was added.
- Page edit identity is an opened snapshot, not a refetched revision/status key.
  Refetch success, removal/supersession of the old listed row, and refetch
  failure cannot remove the retained editor. An unmounted editor cannot later
  close a replacement editor. A synchronous in-flight latch prevents duplicate
  submits.
- A newly created form whose immutable scope changed during the await remains a
  new draft for that changed scope. A subsequent explicit save sends the new
  scope in a create, rather than silently omitting it from an update.

## Save-then-close sibling sweep

The sweep covered the paired collection fee editors and existing G5.8 guarded
owners. It is not a certification of unrelated portal editors or the previous
round's portal-wide residue census.

| Checked owner                                            | Disposition                                                                                                                                                                                                                                       |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FeeDraftEditor` / `FeeDraftsPage`                       | F2 fixed; create and edit raced on the real page, then saved again against the received revision.                                                                                                                                                 |
| `FeeItemEditor` / `FeeItemsPage`                         | Same unconditional save-then-close defect fixed with the shared generation matcher; real-page supersede race and next-version request asserted. Added dirty ownership and guarded New, row selection and Cancel so retained edits remain guarded. |
| `ConfiguredSessionMark` / `useConfiguredMarking`         | No save-then-close callback; committing phase rejects further mark changes. Added authored marks key for F1.                                                                                                                                      |
| `GradeLifecycleEntry` / `BulkDraftPanel`                 | Save/apply updates versions in the existing workspace, not an unconditional editor close. Added the per-learner input key for F1. This does not certify separate conflict/reload or bulk-settlement races.                                        |
| `LearnerOnboardPage`                                     | Existing busy/committed field boundary prevents the editable-pending close pattern. Added details key for F1.                                                                                                                                     |
| `GrantIssueDialog` / `RoleGrantsPage` / revocation draft | Submission hides dialogs and pending request disables reopening; no editable-pending fee-style close. Existing issue/revoke sibling-preservation assertions retained. Added values/request/reason key for F1.                                     |
| `RecordSettlementPage`                                   | Confirmation hides fields; Back to edit is disabled during recording. Added values key for F1.                                                                                                                                                    |
| `CorrectionsPage` / `CorrectionPrepareForm`              | Existing pending boundary disables preparation fields. Added values key for F1.                                                                                                                                                                   |
| `FeePublishDialog`                                       | No authored editable fields; not a fee-editor save-then-close race.                                                                                                                                                                               |

## Failing-first and mutation evidence

Commands were executed in this session, without changing any existing assertion,
baseline, threshold or floor. New tests are permanent source files.

- Initial R4 regression command (two new test files, `--maxWorkers=3`):
  `Tests  6 failed | 2 passed (8)`, `R4_RED exit_code=1`. This reproduced
  clean-start, post-consent new-registration, same-registration navigation loss,
  plus create/edit fee draft and fee-item supersede loss.
- Delayed traversal regression before the traversal-generation fix:
  `Tests  1 failed | 15 skipped (16)`, `R4_TRAVERSAL_RED exit_code=1`. The skips
  were the command's `-t` selection, not source skips. Full restored runs
  execute the entire file.
- Receipt-triggered refresh failure before preserving the editor on list error:
  `Tests  1 failed | 3 passed (4)`, `R4_REFRESH_RED exit_code=1`.
- Immutable create-scope regression before retaining the changed create:
  `Tests  1 failed | 4 passed (5)`, `R4_SCOPE_RED exit_code=1`.
- Restored permanent race/traversal suites: `Tests  27 passed (27)`,
  `R4_RESTORED exit_code=0`.

`node scripts/verify-g58-r4-mutations.mjs` uses the existing evidence-only
loader, checks the applied marker and executed failed tests, and refuses target
drift:

- `R4_MUTATION r4-generation exit_code=1 Tests  4 failed | 2 passed (6)`
- `R4_MUTATION r4-save-generation exit_code=1 Tests  5 failed (5)`
- `R4_MUTATION r4-traversal-generation exit_code=1 Tests  1 failed | 15 passed (16)`
- `R4_MUTATIONS_VERIFIED exit_code=0`

The expected failing mutation runs are not passing product tests. No source file
is rewritten for a mutation. Logs are under the existing ignored local evidence
directory `docs/evidence/g58-salvage-20261206/`; the committed runner can
recreate them. Intermediate RED output is also retained in the worker command
transcript.

## Local validation

- Affected module battery: `node scripts/verify-g58-r4.mjs` (same module paths
  as the prior round, now a committed runner), 95 files / 623 tests passed,
  exit 0. Includes existing forced teardown, traversal, auth/session, finance,
  grants, grade, attendance, learner and correction controls.
- `pnpm --filter @brightpath/portal typecheck`: 0 errors, exit 0, including E2E,
  Stripe and generated Supabase client subcontracts.
- `pnpm --filter @brightpath/portal run lint:ci`: exit 0, zero warnings.
- `pnpm --filter @brightpath/portal build`: exit 0, `✓ built in 18.52s`.
- `python3 scripts/code-quality-subgates.py god-files`: exit 0,
  `PASS: 8171 source files scanned with four per-tree floors`.
- Required spec traceability, tenancy invariants, OpenAPI breaking, freshness
  and response-schema checks: each exit 0. Tenancy and response-schema baseline
  debt remains; no zero-debt claim is made.

The affected-module run retains existing duplicate React-key and undefined query
fixture warnings; the build retains mixed static/dynamic import chunk warnings.
No full portal/backend battery, real-browser/device run or production signal is
claimed. No backend/OpenAPI/generated client/schema changes were necessary.
Recovery is reverting this bounded commit through the ordinary review path;
there is no stored-data/schema migration to reverse.
