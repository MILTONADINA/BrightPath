# ADR-007 amendment proposal, for the 2026-11-15 checkpoint

- **Status:** proposal only, prepared 2026-10-07 by LANE-RELEASE. ADR-007 stays
  unamended and `Proposed` (owner decision D3.5). Nothing in this file changes
  any requirement, gate or clause. If the owner adopts an item, it becomes a
  reviewed ADR edit with its own clause updates, independent review and receipt.
- **Purpose:** the delivery plan
  ([`../RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md`](../RELEASE_AUTHORITY_FIRST_SCHOOL_PLAN.md))
  does **not** fit ADR-007 as written. Its scope and its estimates rely on
  A1, A2 and A4. The plan's §4.1 prices the literal reading at 25–55 extra
  engineer-days, which moves both the 2026-11-28 and 2026-12-12 dates. A3 is a
  clarification. A5–A7 tighten an owner choice or record a limit of the
  current design. None of them adds an allow path.
- **Admissibility test applied to every item:** after the change, every
  operation that was denied is still denied, unless an admitted, signed and
  owner-approved profile enables it with complete evidence. An item that fails
  this test is not proposed.

## A1. Profile-scoped acceptance-criterion applicability

**Today:** RELEASE-AUTH-AC-001 through AC-012 read as global obligations,
including AC-008 (byte capabilities), AC-009 (provider callbacks) and AC-011
(native coexistence). The first-school profile enables none of those classes.

**Proposal:** an AC whose operation class the profile does not enable is
satisfied by a reviewed `N/A:<receipt>` plus a denial proof. The denial proof is
a test showing every operation of that class is refused before any work in the
profile's environment. Once the profile enables any operation of the class, the
full AC applies.

**Why it is not a weakening:** disabled classes stay denied, and the denial
itself is proven. Only the elaborate behavior proofs, for behavior that cannot
run, are deferred.

**Saves:** roughly 3–8 engineer-days (AC-008 and AC-009 suites), plus 3–6 for
AC-011 native coexistence, for the first school. AC-011 under the literal
reading also needs an Android artifact, and the first cohort has none (D3.6).
The plan's §4.1 shows the date impact.

## A2. Semantic metadata completeness at admission, totality at build

**Today:** ADR-007 §3 says "Missing ... metadata fails the production build and
startup." Read literally, every one of the about 1,819 catalogue nodes would
need its atomic requirement, data class and effect graph before any release.
The current count is 1,820.

**Proposal:** split the rule.

- The build and startup require a total catalogue: one generated entry per
  executable binding, with nothing missing, duplicate, orphan or unknown.
- Full semantic metadata is required at profile admission, for every operation
  the profile enables and its dependency closure.
- `UNCLASSIFIED` is an explicit catalogue value that no profile can enable.

**Why it is not a weakening:** an unclassified operation can never execute in a
deployed runtime. This is the same guarantee, enforced where it is decidable.
It also matches owner decision D6.

**Saves:** classification of about 1,600 operations the first profile never
enables. That is roughly 15–35 engineer-days of engineering metadata (low
confidence), plus the requirement bindings, which would otherwise wait on global
Blueprint reconciliation that D6 does not require for the controlled release.

## A3. Two-stage enforcement order (clarification)

**Today:** ADR-007 §7 lists one conjunction. The selection term depends on the
authenticated tenant or school, but NestJS runs global guards before
controller-level authentication.

**Proposal:** state that the conjunction is evaluated in two stages.

1. Before authentication, for the publication context: catalogue, lock, boot
   policy, selection and enabled set.
2. After authentication, before the handler and again before the first response
   byte: exact `TENANT` or `SCHOOL` selection, cohort, relationship and fence.

Until stage two exists, stage one admits only `PUBLICATION`-scope operations,
whatever manifest is selected and whether or not a cohort is staged. The code
has enforced this since commit `0f862b846`: `release-envelope.service.ts`
returns `REQUIRES_PRINCIPAL_SCOPE`. The readiness check also refuses an open
lock unless `ReleaseStageTwoInterceptor` exists, is registered as
`APP_INTERCEPTOR` and defines `recheckFenceBeforeFirstByte`. Before that commit
the code denied `TENANT` and `SCHOOL` operations only while a `STAGED` manifest
was live; review found and closed that gap. Stage two must also recompute the
discovery projection per principal. Until it does, discovery answers the 503
while any cohort is staged (plan §6).

**Why it is not a weakening:** every term of the conjunction is still required.
Only the evaluation order is made explicit.

## A4. Edge artifacts outside the first profile's artifact manifest

**Today:** ADR-007 §3 binds Edge Functions into the artifact manifest.

**Proposal:** when a profile enables no Edge operation, its artifact manifest
records Edge as `N/A:<receipt>`. The deployed Edge artifacts stay under
`release-contained-serve` (hosted means 503 before any work). The profile
admission validator refuses Edge operations until an Edge-side verifier exists.

**Why it is not a weakening:** Edge stays fully contained, and the N/A applies
only while nothing in the class is enabled.

**Saves:** an Edge-side verifier and fence (roughly 4–6 engineer-days) before
the first school.

## A5. Time-boxed single-signer quorum (only if the owner chooses Q-A in LB-10)

**Today:** ADR-007 delegates quorum to the owner, so no ADR change is strictly
needed.

**Proposal:** record in the ADR that a 1-of-1 `release-approver` quorum is valid
only with the compensating controls named in LB-10 D10-1:

- a matching CI build attestation;
- a mandatory `STAGED` observation period;
- an append-only receipt with out-of-band notice; and
- a sunset to multi-person quorum before general availability.

**Why it is not a weakening:** it tightens an otherwise unconstrained owner
choice.

## A6. Publication-context selector (alternative to LB-10 D10-9 option (a))

**Today:** ADR-007 §6 says pre-authentication traffic uses "its bound
host/channel publication context". The manifest schema has no host or channel
field, and stage one selects with no cohort. A `STAGED` manifest is therefore
never selected for pre-authentication traffic. With only a `STAGED` manifest
live, all 17 `PUBLIC` handlers and the future BFF login are refused, so a staged
cohort cannot sign in.

**Proposal:** add an exact publication-context selector, such as the configured
publication host or channel, to the manifest schema and the selection context.
Its value comes from trusted deployment configuration, never from a request
header. A staged profile could then bind pre-authentication traffic for one
host.

**Why it is not a weakening:** it narrows selection; ambiguity still denies.

**Cost and alternative:** about 2–4 engineer-days (medium) plus AC-004 tests.
The alternative needs no amendment: a cohort-free `ENABLED` publication
baseline before the staged cohort (LB-10 D10-9 option (a), the
recommendation).

## A7. Surface and channel dimension

**Today:** ADR-007 §4 requires the exact "environment, surface/channel" in the
manifest. The schema binds only environment, project, commit, catalogue digest
and a cohort selector, and stage one sees only the handler identity. "Portal
only" is therefore a property of the enabled operation set. The envelope cannot
refuse a direct Bearer client that the authentication guards accept.

**Proposal:** two options, decided at the checkpoint:

- **(i) Implement the dimension.** Stage two adds a transport class (BFF
  session cookie or Bearer) to the selection context, and admission refuses a
  manifest whose operations do not name the channels they serve. This is about
  2–3 engineer-days inside the stage-two work.
- **(ii) Record the limit.** Defer the dimension until a second surface (the
  Android app, D3.6) is enabled, and state the limit in the release profile.

**Why it is not a weakening:** option (i) narrows. Option (ii) changes no
behavior; it records an existing limit instead of implying enforcement.

## Items considered and rejected

- **An environment variable to enable a profile on staging.** Rejected: it is an
  allow path by configuration, which INV-AUTHZ-028 and the guard's contract
  forbid.
- **Caching positive decisions to save database reads.** Rejected for now. The
  saving is negligible at first-school volume, and an unproven coherency design
  would widen authority during revocation.
- **Treating a feature flag or a module list as a profile.** Rejected: ADR-007
  §3 forbids family-level substitutes for atomic operations.
