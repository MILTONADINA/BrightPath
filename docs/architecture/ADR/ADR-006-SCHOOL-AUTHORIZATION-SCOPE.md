# ADR-006: Pair Every School with One Leaf Authorization Scope

- **Status:** Accepted
- **Decision owner:** BrightPath technical owner
- **Accepted:** 2026-09-04
- **Supersedes:** treating several `schools` rows under one group organization
  as independently authorized schools; treating the blueprint's optional
  administrative-unit sketch as an implemented inheritance model

## Context

The blueprint describes the same concepts in two incompatible ways. Section
2.2 and section 3.1 make an `organization` the school-level domain and role
scope. Section 3.4 separately calls organizations optional administrative
groups and `schools` the operational units. The live schema and authorization
code resolve most students, staff, classes, finance, attendance, and role rows
by `organization_id`; they do not implement inherited authorization from a
group organization down to independent `schools` children.

Creating several `schools` rows with the group root's `organization_id`
therefore does not create isolated schools. It creates several labels over one
authorization domain. A principal provisioned for any one of them receives the
group root scope and can be treated as authorized for its siblings. Conversely,
the retired group Edge path created school-shaped organization rows but no
canonical `schools` profile, leaving owner and operational reads inconsistent.

## Decision

BrightPath separates commercial grouping, authorization scope, and operational
school profile as follows:

1. A `tenant` is the subscription, isolation, and network boundary.
2. A group tenant has exactly one root organization of type `group`. The root
   is an administrative container, not a school and not an operational data
   scope.
3. Every school in a group has one direct child organization of type `school`.
   This leaf organization is the canonical role and domain-data scope.
4. Every leaf school organization has exactly one `schools` profile in the same
   tenant, and every `schools` profile points to exactly one non-group leaf
   organization. A standalone tenant's root organization is itself the leaf.
5. School-scoped `user_roles`, staff, students, classes, attendance, grades,
   finance records, and other operational data use the leaf
   `organization_id`. Authorization scope is explicitly discriminated:
   `SCHOOL` requires that non-null leaf plus exact tenant; `TENANT` requires an
   explicit tenant-wide scope kind and named tenant-level capabilities;
   platform/global scope is a separately closed control-plane class. A null
   `organization_id` alone is never a wildcard or a grant. Existing null rows
   remain migration debt until the backend derives and validates their exact
   discriminant without trusting a client role/scope claim.
6. Creating a group school creates the leaf organization and school profile in
   one transaction. A stable `intent_id` and its bound `idempotency_key`
   determine one logical creation; the server may return a distinct opaque
   `effect_id`. Authenticated, request-bound reconciliation can recover a
   committed creation whose HTTP outcome was lost. The same intent/key with
   different effect-defining content is a conflict, never successful recovery.
7. Owner reads given a group root traverse only its direct school children.
   School-specific principal selection and assignment resolve the selected
   school's leaf scope; a group-wide candidate list must not substitute for it.
8. School profile and leaf-scope lifecycle changes remain coherent. Suspension
   updates both records atomically. Removal is archival by default; it must not
   orphan a scope or cascade-delete academic, financial, safeguarding, or audit
   history.
9. Additional administrative nesting is not implemented by implication. It
   requires a later ADR with explicit scope inheritance, conflict, revocation,
   query, and adversarial isolation rules.

## Acceptance criteria

- **SCHOOL-SCOPE-AC-001 — Atomic pair:** a failed profile insert leaves no leaf
  organization, and a successful request exposes one school/profile pair.
- **SCHOOL-SCOPE-AC-002 — Same-tenant leaf:** null, cross-tenant, group-root,
  and already-paired organization references are rejected by database-backed
  constraints as well as application checks.
- **SCHOOL-SCOPE-AC-003 — Principal isolation:** inviting or assigning the
  principal of school A creates/uses only school A's leaf role and staff scope;
  that role cannot authorize school B.
- **SCHOOL-SCOPE-AC-008 — Explicit broad scope:** null, absent, malformed or
  caller-asserted scope never becomes tenant/global authority. A valid
  tenant-wide actor has an exact tenant discriminant and named capability, and
  still cannot read or mutate school-confidential data without the operation's
  separately required school/resource relationship.
  *Staff transfer (feature 43):* this ADR specifies no relationship by which a
  school that receives a transferred employee may read the sending school's
  employment terms, schedules, leave ledger or intents, so none is granted.
  Terms and the leave balance are keyed per leaf (a transfer starts a new
  sequence at the new leaf) and out-of-scope reads answer the same 404 as a
  missing record. Making cross-leaf history visible is an ADR/owner decision
  that is out of scope for feature 43 and remains open.
- **SCHOOL-SCOPE-AC-004 — Exact group listing:** querying root group A returns
  profiles paired to A's direct leaf children and neither another group's
  schools nor an arbitrary tenant-wide set.
- **SCHOOL-SCOPE-AC-005 — Ambiguous-outcome recovery:** after the pair commits
  but the POST response or idempotency completion is lost, the original actor
  can recover the exact school ID without creating a second pair; different
  request content under the same `intent_id`/idempotency binding is rejected.
- **SCHOOL-SCOPE-AC-006 — Lifecycle coherence:** rename/suspension updates do
  not leave contradictory profile/scope identity, and removal preserves
  retained domain history.
- **SCHOOL-SCOPE-AC-007 — Legacy admission:** migration backfills unambiguous
  missing counterparts and fails closed, with identifying diagnostics, rather
  than guessing how to split a shared operational scope.

## Production evidence and recovery

Before promotion, run a preflight over the target database for null school
scope, cross-tenant pairs, group-root pairs, duplicate school profiles per
organization, and unpaired leaf organizations. The migration may backfill a
counterpart only when the mapping is one-to-one and unambiguous; shared group
scope requires an operator-reviewed mapping and blocks promotion.

Release telemetry must count school-pair creation, replay recovery, rejected
topology mutations, and reconciliation failures without recording school or
principal PII in labels. If creation degrades, disable new group-school
provisioning while retaining only independently healthy, profile-enabled reads
and invitation operations for already-existing schools; no dependent invitation
may target the partially provisioned school. Never fall back to placing another
school under the group root. Recovery replays or reconciles the
stable `intent_id` and any returned `effect_id`, not a new create request.

## Consequences

- The design matches the authorization model already used by the majority of
  the codebase and gives every principal a mechanically isolatable school.
- It retains the `schools` table as the operational profile without pretending
  that it is an independent security boundary.
- Group-root queries must explicitly traverse child scopes, and old code that
  assumes `schools.organization_id = root.id` must be migrated.
- Supporting divisions or deeper organization trees remains possible, but only
  after their inheritance semantics are specified and proved.
