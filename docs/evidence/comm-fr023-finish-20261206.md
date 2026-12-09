# Feature 09 FR-023 reference-contract finish — 2026-12-06

Roadmap item 37: Communication (88% is the assignment's starting figure, not a
new score). Base: salvaged commit `707b9ec0e9`. This is bounded local
implementation/evidence, not whole-feature verification, graph admission, code
convergence, release readiness or activation.

## Document decisions, in the assigned precedence

1. Request and audience authority. Feature 09's API table specifies
   `DispatchDto {message_ref, audience_ref, channels[], intent_id}`. Its Data
   Ownership sentence is: "The audience is server-derived from current
   relationship, resource and purpose; a caller-supplied recipient list,
   uploaded recipient role or priority flag never expands it." Decision: remove
   request `body`, `learner_refs` and `purpose`; selectors are UUID
   message/audience references. A backend-held immutable audience binds sender,
   tenant, leaf school, conversation, purpose, locale and stored relationship
   members. Acceptance checks the current source message and sender/recipient
   participation, then current purpose-specific links and learner school. No
   public audience-definition writer or automatic import of prototype data is
   invented where the documents specify none. API_DESIGN_SPEC's messaging
   section calls `conversation_messages` canonical: "Message persistence is
   idempotent." The following sentence binds `client_message_id` to conversation
   and sender. Dispatch reads that source and commits a separate sanitized
   acceptance snapshot with the source message id. It checks stored locale
   against `communication_language_activations`; there is no guessed language,
   translation, purpose or school default.

2. Authorization. FR-024: "Every send, block, report, moderation step,
   preference change and emergency action MUST be authorized by an explicit
   capability plus current relationship, resource and purpose (never a role
   label); the legacy `communication_role_permissions` role matrix MUST NOT be
   the authority." RBAC.md: "A role groups candidate capabilities and delegation
   constraints." The following sentence requires effective-dated scope and
   revalidation of tenant, leaf/resource, relationship, conditions, entitlement
   and profile. Decision: exact `communication.dispatch` per
   school/resource/purpose/channel, not a matrix or role label. A current guard
   precedes idempotency response replay; acceptance repeats authorization in its
   transaction; the worker rechecks authority and the fixed recipient principal
   before an effect. Impersonation is refused. Missing/foreign/unauthorized
   selectors share the registered non-disclosing `OPERATION.NOT_PERMITTED`
   refusal. The server drops blocked, departed and opted-out recipients;
   responses expose no excluded identity. Different relationship aliases of one
   principal produce one recipient operation. The default communication grant
   source still denies all.

3. Typed catalogue and release. O-09-1: "None in release 1: messaging,
   announcements, comms, event feed and push are absent from the build; Resend
   sends only invitation and recovery mail." O-53-4: "A compiled-but-unadmitted
   operation answers a byte-identical `404` with the registered code
   `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered
   routes)." Decision: register `communication.dispatch.accept`,
   `TENANT_SCHOOL_RESOURCE`, with capability and durable-intent metadata; do not
   enable a profile row, grant, channel, fallback or provider. The registered
   gate returns `NOT_ADMITTED`, not `UNLISTED_BINDING`. Release-authority outage
   remains the separately registered 503 response. Catalogue census pins only
   grow to account for the new typed binding/decider; no assertion is removed.

4. Composer: stricter reading of an actual surface contradiction. Feature 09
   says: "Portal under `/portal/communication/*` (React 18 + MUI v7)."
   ROUTE_CLASSIFICATION's exact composition row is:

   ```text
   | `/principal/broadcast` | Broadcast.tsx | **APP** | either | Send communications |
   ```

   Its APP definition is "Daily-use workflows in the iOS/Android phone app,
   mobile-first and offline-capable". These are the exact conflicting route
   assignments, not evidence of an admitted portal composition journey.
   Decision: retain `DispatchComposer` but leave it unmounted; no route or
   navigation entry is added or deleted. Its dormant client contract now sends
   references only, keeps retry intent for the same references and shows the
   stored message preview read-only. PRT communication-policy administration is
   not used as a composition exception. This contradiction remains for CTO
   reconciliation; it does not prevent the stricter containment.

5. Durability and reconciliation. FR-023: "Message and audience acceptance, with
   its audit and outbox rows, MUST commit durably before dispatch; dispatch
   workers claim with lease and compare-and-set, use operation-specific retry
   and reconciliation, and recheck every mutable gate (relationship, preference,
   quiet hours, budget, entitlement, block, restriction) before the effect."
   Through BLUEPRINT_RECONCILIATION's future-specification trace: BLUEPRINT
   10.7: "Message/audience acceptance and its audit/outbox commit durably before
   dispatch." BLUEPRINT 17.7: "Conversation/message acceptance and the
   server-derived audience snapshot commit durably before per-recipient/channel
   dispatch." The Product acceptance rows are `BP-BLUEPRINT-0301-R02-AC-001`
   (worker death, lease/CAS and retry revalidation) and
   `BP-BLUEPRINT-0478-R04-AC-001` (crash after acceptance; durable
   audience/recipients and distinct provider/read). Decision: mandatory
   Idempotency-Key plus intent_id; transactional acceptance, advisory intent
   lock, unique tenant/intent backstop, locked budget reservation and one
   snapshot/recipient/outbox/audit commit. Replay returns stored refs, not
   another send. Real acceptance now supplies the source message id to the
   restriction gate. The existing lease/CAS, indeterminate and authenticated
   callback reconciliation path is exercised from that acceptance path.

6. Silence is not permission. The documents supply no public audience-definition
   creation contract or additional communication grant/provider activation. The
   stricter boundary is backend-held immutable definitions, no public writer,
   deny-all shipped grants, no provider activation and an unmounted composer.
   This change does not finish unrelated FR-022 channel semantics or retire
   every other legacy FR-024 action's matrix; it removes matrix authority from
   this operation.

## Trace and implementation

Owning rows: feature 09 FR-023, FR-024, FR-013 and FR-015; registered
requirement `BP-COMMS-PROVIDER-CHANNEL-001`; acceptance ids
`BP-BLUEPRINT-0301-R02-AC-001` and `BP-BLUEPRINT-0478-R04-AC-001`. Controlling
tests:

- `backend/src/communication/outbox/comm-dispatch-reference.fr-023.spec.ts`:
  school-B audience attack first, server exclusion of a restricted recipient,
  fifty replays/concurrent drains, scope/owner/source/conversation denials,
  principal deduplication and custody change, request validation, rollback on
  audit failure, crash before send, actual-message restriction and current
  grants.
- `comm-dispatch-accept.row-proof-feature-09-fr-023.spec.ts`: preserved thirteen
  acceptance cases, adapted to stored source/reference fixtures.
- `fr-023-gate-recheck.spec.ts`: all prior assertions retained or strengthened;
  actual reference acceptance replaces raw-body enqueue and the hand-set message
  id. Authenticated status, post-marker death, retry and all seven mutable gates
  remain exercised.
- `supabase/migrations/tests/comm-dispatch-reference-contract.test.mjs`: PGlite
  RLS, composite scope relationships and immutable audience definitions.
- Portal composer/transport tests: opaque selectors and matching retry header;
  isolated component tests only, not a mounted production journey.

The new migration is `20261206220000_comm_dispatch_reference_contract.sql`;
origin/dev's latest direct timestamped migration is
`20261204090000_batch_operations_organization_scope.sql`. No pre-existing
migration is edited. New tables carry tenant_id/organization_id, deny-direct
RLS, leading scope indexes and same-scope foreign keys. New unique keys on
existing sources support those foreign keys; prototype content is not imported
or automatically promoted. Applying the migration remains a separate owner act.

## Existing assertion changes (before -> after)

- `comm-dispatch-accept.row-proof-feature-09-fr-023.spec.ts:188,403,416`: no
  transaction opened -> no acceptance write. The source lookup now occurs inside
  the acceptance transaction; the original no-effect intent is retained.
- `comm-dispatch-accept.row-proof-feature-09-fr-023.spec.ts:185-186,195-196,236-237,377-378,387-388,400-401,413-414`:
  capability and scope refusals: caller-list-derived
  ForbiddenException/BadRequestException -> the uniform registered
  DomainException (`OPERATION.NOT_PERMITTED`). In particular a mixed-school
  caller-list refusal is no longer a distinguishing 400. The no-recipient 422
  and conflicting-intent 409 assertions remain. Both learner school predicates
  and stored-source sanitation remain asserted. No empty `toThrow()` remains.
- `fr-023-gate-recheck.spec.ts:434-435`: sibling recipient accepted and one send
  under a hand-set restriction for A -> both operations suppressed and no send
  under a restriction of their actual common accepted message. This strengthens
  the outcome rather than preserving the insecure artificial one-row mapping.
- `apps/portal/src/tests/pages/communication/dispatch-composer.test.tsx:86-87,127`:
  composer assertions formerly required `learner_refs` and caller purpose ->
  require the selected opaque `audience_ref`, explicitly forbid learner_refs and
  still forbid caller organization_id. Retry/new-intent assertions remain.
- `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts:93`:
  catalogued tenant routes 89 -> 90, with the actual guard as the new decider.
- `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts:48`:
  typed bindings 103 -> 104. The census and equality assertions remain intact.
- `backend/src/release-catalogue/release-catalogue-fr-007.spec.ts:19`: add the
  exact new pinned id/binding, retaining all old pins and equality assertions.

## Mutation evidence (one active guard mutation per run)

Every command is Jest with explicit `--runTestsByPath`, `--maxWorkers=3` and
`--detectOpenHandles`. The reference suite is
`src/communication/outbox/comm-dispatch-reference.fr-023.spec.ts`; the
acceptance suite was additionally included for the capability mutation. Each
guard was restored before the next one was removed. Expected failing command
lines:

- `mutation-audience-tenant exit=1 expected=1`
- `mutation-audience-owner exit=1 expected=1`
- `mutation-conversation-resource exit=1 expected=1`
- `mutation-current-relationship exit=1 expected=1`
- `mutation-leaf-school exit=1 expected=1`
- `mutation-capability exit=1 expected=1`
- `mutation-message-restriction exit=1 expected=1` (two prohibited provider
  calls)
- `mutation-pre-cache-grant exit=1 expected=1`
- `mutation-restricted-recipient exit=1 expected=1`
- `mutation-replay exit=1 expected=1`
- `mutation-recipient-principal exit=1 expected=1` (recipient identity redirect)
- `mutation-worker-current-authority exit=1 expected=1` (two failing tests)
- `mutation-worker-relationship exit=1 expected=1`
- `mutation-worker-preference exit=1 expected=1`
- `mutation-worker-quiet-hours exit=1 expected=1`
- `mutation-worker-budget exit=1 expected=1`
- `mutation-worker-entitlement exit=1 expected=1`
- `mutation-worker-block exit=1 expected=1`

The six final worker mutations run `fr-023-gate-recheck.spec.ts` through the
real acceptance service, one at a time; restriction is also covered by the
shared-helper mutation above. All use the unchanged gate assertions. Restoration
was checked against the pre-mutation SHA-256 for the recheck helper
`f219b03661669a38c08e1b35d9fdc867503a37ed5cc287d8fee0189782b93dfc` and worker
`6cd997fd843985d5db77c009e23a8b4875bea986052e790c0d436f0fb3c5c293`:
`worker-gate-mutations-restored exit=0`. Deliberate false-condition mutations
temporarily produce narrowing diagnostics; none is kept in the restored source.

The restored row-proof command returned `Tests:       33 passed, 33 total` and
`restored-dispatch-row-proofs exit=0`. The earlier shared restriction helper was
restored exactly: `restriction-mutation-restoration exit=0`. Tests and source
have no added skips, type suppressions or weakened floors.

## Verification and limits

Actual session command/output receipts (all reported passing commands exited 0):

| Command                                                                     | Output / exit                                                                                                                                                                                                      |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Targeted outbox/callback plus catalogue/validation/module Jest, capped at 3 | `Test Suites: 25 passed, 25 total`; `Tests:       205 passed, 205 total`; `final-touched-and-census-jest exit=0`                                                                                                   |
| Restored row-proof Jest                                                     | `Tests:       33 passed, 33 total`; `restored-dispatch-row-proofs exit=0`                                                                                                                                          |
| Portal dispatch Vitest, capped at 3                                         | `Test Files  2 passed (2)`; `Tests  6 passed (6)`; `portal-dispatch-tests exit=0`                                                                                                                                  |
| Portal typecheck                                                            | `portal typecheck: 0 errors (baseline 0, syntax-class 0)`; `portal-typecheck exit=0`                                                                                                                               |
| Backend/portal scoped ESLint after Prettier                                 | `final-backend-eslint exit=0`; `final-reference-eslint exit=0`; `portal-eslint exit=0`                                                                                                                             |
| Prisma generation, backend noEmit, Nest build                               | `final-backend-tsc exit=0`; `final-nest-build exit=0`                                                                                                                                                              |
| Offline placeholder OpenAPI export from a fresh backend child directory     | `offline-openapi-export exit=0`                                                                                                                                                                                    |
| OpenAPI breaking and response-schema checks                                 | `openapi-contract-gates breaking=0 responses=0`; no exception added                                                                                                                                                |
| Canonical shared TypeScript generator --write and --check                   | `PASS: packages/shared/src/api/generated/operations.ts matches backend/openapi.json`; `shared-projection exit=0`                                                                                                   |
| PGlite migration tests                                                      | `ℹ pass 2`; `final-migration-tests exit=0`                                                                                                                                                                         |
| Spec/tenancy/RLS checks                                                     | `final-static-gates traceability=0 tenancy=0 migration-rls=0`                                                                                                                                                      |
| Migration review                                                            | `PASS: migration review - 951 reviewed tables, 0 baselined findings, 43 named FR-015 history debt tables, 17 pinned STATE classifications, 1 pinned reviewed dynamic blocks`; `final-migration-review exit=0`      |
| Typed catalogue check                                                       | `release-catalogue: entries=111 failures=0 catalogue_unmapped_binding_total=3123 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)` |
| Operation inventory generation                                              | `sha256:f5da10abfe89fc7de62fd84e0d3fa00c676ed7f234528c5a5c5ddb503c3e212f count=3318 unclassified=67 written`                                                                                                       |
| Operation catalogue node tests                                              | `ℹ pass 23`; command exit 0                                                                                                                                                                                        |
| Feature checker                                                             | `feature-spec exit=0`                                                                                                                                                                                              |
| God-file caps                                                               | `PASS: 8165 source files scanned with four per-tree floors`; `god-files exit=0`                                                                                                                                    |

Additional final receipts:

- Final restored touched-module/census run:
  `final-restored-touched-and-census-jest exit=0`.
- Exact final-source backend noEmit: `exact-source-backend-tsc exit=0`.
- Mandatory deterministic freshness check:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `openapi-freshness exit=0`.
- Regenerated and checked inventory plus its node tests:
  `final-operation-catalogue generate=0 freshness=0 tests=0`.
- Final static/catalogue checks:
  `final-static-and-catalogue-gates traceability=0 tenancy=0 rls=0 migration-review=0 release-catalogue=0`.
- Repeated Prettier left all changed TypeScript/TSX source unchanged, then all
  touched source linted: `final-backend-eslint exit=0` and
  `final-portal-eslint exit=0`.

The shared generator explicitly projects operation vocabulary, not DTO shapes.
No existing CommDispatchDto Dart/TypeScript generated DTO projection was found;
no generated client was hand-edited. Native generation is not claimed.

Retained corrected attempts: the initial new migration test hit its duplicate
primary key before its intended foreign-key assertion (a second fixture
relationship fixed it); migration review required leading tenant/school indexes
(they were added); the first FR-007 run required the new pinned binding (it was
added). An initial migration timestamp comparison accidentally included SQL test
fixtures; the corrected direct timestamped-migration comparison returned
`migration-timestamp newer-than-dev=True`. Initial fixture lint errors were
fixed without suppressions. Expected mutation failures are not passing gate
receipts.

The row proof deliberately still runs under the title:
`NOT_PROVEN (real PostgreSQL and separate-process worker-death evidence not run)`.
Database/provider doubles plus PGlite do not prove the real Vercel process,
provider, complete PostgreSQL replay/RLS or canonical coverage leg. The task
prohibits the whole backend suite and migration application; neither is claimed.
The composer has no production importer, the public definition-authoring
workflow has not been invented and no release/channel/grant/provider is enabled.
Independent security/tenancy review, graph receipts and owner activation remain
separate. Detection/containment is outbox age, suppression and indeterminate
states with redacted audit; unknown effects reconcile the same operation and
never blind-resend. Recovery leaves additive records intact and stops new work
through the existing release/provider controls.
