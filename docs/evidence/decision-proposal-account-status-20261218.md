# Decision proposal: account status edges (US-21.5 / FR-016) and the age transition (US-21.7 / FR-013)

Date: 2026-12-18. Worker: cloud task B3 on `feature/b80-cloud5-account-status-20261218`
(base `feature/b80-cloud-row-honesty-20261217` at `dc0ed25016`). Read-only research
first; it decides what may be built without inventing a product or legal decision.

Decision ids: `DECISION::BP-ACCOUNT-STATUS-001`, `DECISION::BP-ACCOUNT-AGE-TRANSITION-001`.

## 1. Sentences that constrain account status

| # | Source (file:line) | Quote | What it settles |
|---|---|---|---|
| S1 | `features/feature-21-identity-relationships.md:58-60` | "As a school administrator or platform operator / I want to move an account between pending, active, restricted, compromised, suspended and closed under a proven edge" | The six states and two actor kinds. Not which actor may take which edge. |
| S2 | same `:63` | "Suspend an account with live web and native sessions: the next protected action observes the revocation scope; history is retained; a forbidden edge is refused." | Some edge into `suspended` exists, and suspension blocks the next protected action. The source state, actor and scope are not named. |
| S3 | same `:138` (FR-016) | "apply one explicit pending/active/restricted/compromised/suspended/closed account transition ... every allowed and forbidden edge, session/device effect, notice/appeal, staff exit, reactivation and retained-history outcome is independently proven" | Requires a table, notice/appeal and reactivation outcomes; supplies none of them. |
| S4 | same `:221` | "AccountStatus: pending, active, restricted, compromised, suspended or closed, with an allowed-edge table and session effects." | A table must exist; its rows are not given. |
| S5 | same `:239` | "Transition account status ... One allowed edge; fences sessions ... `account.status.transition`; edge table ... `ZERO_OR_ONE`" | Capability name, idempotency class, session fence on every edge. |
| S6 | same `:501` | "Allowed-edge table; one open change per principal ... Every edge audited with actor and reason ... Status edges fence sessions; restricted/compromised states cannot self-reactivate" | Audit fields (actor, reason); one open change per principal; FORBIDDEN: self `restricted->active` and self `compromised->active`. |
| S7 | same `:537`, `:540` | "retention per account status and LB-08"; "Account status and contact change history ... Security records; retained as lawful history" | History is retained; retention period is LB-08 (counsel). |
| S8 | same `:552` | "a runbook for fencing a compromised account" | A compromise fence is expected; no edge rows. |
| S9 | same `:563` | "OWNER-IDENTITY-001 (delegated) turns all four off for release 1 and uses revoke-and-reinvite instead." | Release 1: off. |
| S10 | same `:574` | "OPEN (decision id `DECISION::BP-ACCOUNT-STATUS-001`): the allowed-edge table and appeal path" | The spec itself declares the table and the appeal path OPEN. |
| S11 | `docs/product/owner-decisions/OWNER-IDENTITY-001.md:39-42` | "account status transitions, contact changes and age transitions stay off in every option. Staff exit is grant revocation plus session revocation" | Owner decision: no status transition in any release-1 option; staff exit is NOT a status edge in release 1. |
| S12 | `BLUEPRINT.md:424-426` | "Merge/split mistaken person identities, ... contact change, account compromise, staff exit and minor/adult transition need explicit versioned workflows before the identity model is production-complete." | Workflows required; not specified. |
| S13 | `BLUEPRINT.md:809-811` | "Logout, compromise, membership removal, tenant suspension and school moves deny new NestJS-authorized work and capability issuance/renewal at the next protected boundary." | DETERMINED block: compromise denies new work and renewal. |
| S14 | `BLUEPRINT.md:1092-1094` | "Logout, compromise, password reset/change, account suspension, tenant suspension, and role removal revoke or invalidate the applicable Supabase sessions and BrightPath BFF sessions." | DETERMINED block: suspension and compromise revoke sessions. |
| S15 | `docs/product/PRODUCT_SPEC.md:211` | "Account ... may be pending, active, restricted, compromised, suspended or closed without rewriting the provider identity" | A status edge never rewrites the provider identity. |
| S16 | `docs/product/PRODUCT_SPEC.md:902` | same text as S3 | Same. |
| S17 | `docs/architecture/RBAC.md:28`, `:53-54`, `:56-57` | "Live conditions: Account/session status, MFA elevation, delegation ceiling, separation of duties ..."; "Approval, preparation, reconciliation, correction and break-glass operations are separate capabilities where policy requires separation of duties."; "No numeric level, role rank, wildcard permission or 'higher than' comparison is an authorization decision." | Account status is a live condition of every authorization; authority only by capability. Which capability per edge: not stated. |
| S18 | `backend/src/common/capabilities/identity.capabilities.ts:33-36` | "Role -> capabilities. Empty until OWNER-GRANT-001 is decided." | No actor holds `account.status.transition`. |
| S19 | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv:10` | `BP-ACCOUNT-STATUS-001 ... PILOT_TEMPLATE_UNAPPROVED ... BLUEPRINT_DERIVED_PENDING_RECONCILIATION` | Requirement approved in shape only; pending reconciliation. |
| S20 | `docs/architecture/specs/SECURITY_SPEC.md` | No sentence names an account status edge (searched: suspend, compromis, account status, closed, reactivat, appeal). | Nothing. |

## 2. Derived edge table (6 x 6 = 30 ordered edges, self-loops excluded)

No sentence names a source state, a target state and the actor allowed to take
that edge together. S2 implies that some edge into `suspended` exists, and S11
says no edge exists in release 1. In both cases the account is principal-level
(S15, PRODUCT_SPEC `:211`), while a school administrator is bound to one leaf
school (PRODUCT_SPEC `:241`). Whether a school administrator may suspend an account
that also has memberships in another tenant or school is therefore not decided
anywhere. That is a scope decision, not an implementation detail.

| Edge class | Edges | Verdict | What is missing / who decides |
|---|---|---|---|
| `active -> suspended` | 1 | UNDECIDED | Implied to exist (S2), but no source state, actor, scope or appeal is named. S11 keeps it off in release 1. Owner: which capability holder (school admin for this school's membership only, or platform operator for the whole account), the reversal edge and the appeal path. |
| `active -> compromised`, `restricted -> compromised`, `suspended -> compromised` | 3 | UNDECIDED | S8/S13/S14 decide the effect, not the edge, the actor or the exit. Owner plus security: who declares compromise; whether the subject may self-declare. |
| `compromised -> active`, `restricted -> active` | 2 | UNDECIDED for others; FORBIDDEN for self (S6) | The self-reactivation ban is already enforced (`isSelfReactivationForbidden`, `identity-account-status.rules.ts:43-53`). Who else may reactivate, and after what recovery proof, is OPEN. |
| `pending -> active` | 1 | UNDECIDED | Today activation is invitation acceptance (US-21.2/21.3), not this operation. Whether this edge exists at all is OPEN. |
| `* -> closed` | 5 | UNDECIDED | Staff exit is grant plus session revocation, not closure (S11). Closure, retention (LB-08, S7) and whether closure can be reversed are OPEN. |
| `closed -> *` | 5 | UNDECIDED (reactivation) | FR-016 names "reactivation"; there is no rule for it. |
| `* -> restricted`, remaining `* -> pending`, `suspended -> active`, others | 13 | UNDECIDED | `restricted` has no stated meaning (what it blocks) anywhere. |

Result: **0 of 30 edges are DETERMINED-BY-DOCUMENTS.** Two self edges are
DETERMINED FORBIDDEN (S6) and already enforced. `ALLOWED_STATUS_EDGES` stays
empty.

### What each state must block

| State | Sign-in / next protected action | Session refresh / renewal | Grants | Verdict |
|---|---|---|---|---|
| suspended | denied (S2, S14) | denied (S13, S14) | no new work (S13) | DETERMINED; already in `DISABLED_PROFILE_STATUSES` |
| compromised | denied (S13, S14) | denied (S13) | no new work (S13) | DETERMINED; **was missing from every access-ending list: fixed in this branch (INV-AUTHZ-195)** |
| closed | not stated | not stated | not stated | UNDECIDED (fail-closed recommendation below) |
| restricted | not stated | not stated | not stated | UNDECIDED: the meaning of `restricted` is not defined |
| pending | not stated | not stated | not stated | UNDECIDED |
| active | none | none | per live grants | DETERMINED |

Audit record (DETERMINED, S6): actor and reason on every edge; the empty table
`identity_account_status_events` (`backend/prisma/schema.prisma:28713-28729`)
already carries tenant, principal, from, to, effective time, actor, reason,
intent id and request digest. Idempotency: `ZERO_OR_ONE` by intent (S5).
Reversibility and appeal: UNDECIDED (S3, S10).

## 3. Recommendation (for the owner/CTO to accept or change; NOT built)

1. Scope: a school administrator may change only the status of the account's
   membership in their own leaf school (equivalently, a grant suspension). An
   account-wide status (all tenants) belongs to the platform operator, under a
   separate capability, with separation of duty from the person who reported it.
2. Minimal release-2 table: `active->suspended`, `suspended->active` (not self),
   `active->compromised`, `compromised->active` (not self, after a recovery
   ceremony), `{active,suspended}->closed` (platform operator only, retention
   per LB-08). Leave `pending` and `restricted` out until each has a defined
   meaning.
3. Fail closed for `closed` now: add it to `DISABLED_PROFILE_STATUSES` once the
   owner confirms that a closed account never has residual access (expected, but
   not written anywhere).
4. Appeal: name the channel (school office or platform support), the notice
   content and the deadline. Counsel decides whether a statutory appeal applies
   (staff employment law, LB-08).
5. Grant `account.status.transition` in `IDENTITY_CAPABILITY_GRANTS` only
   through OWNER-GRANT-001.

## 4. Age transition (US-21.7 / FR-013)

| Sentence | Source | Settles |
|---|---|---|
| "move a learner from guardian-mediated to adult authority at the jurisdiction-approved time" | `features/feature-21-identity-relationships.md:79` | The time is jurisdiction-defined. |
| "Jurisdiction-approved age of adult authority and custody rules ... Counsel via LB-08" | same `:433` | Owner of the value: counsel. |
| "the age of adult authority and custody rules are jurisdiction values from counsel's matrix (LB-08)" | same `:544` | No value in product documents. |
| "OPEN (decision id `DECISION::BP-ACCOUNT-AGE-TRANSITION-001`)" | same `:573` | Open. |
| "Q-01 Jurisdiction and age of adult authority. No value exists; counsel is to supply it via LB-08" | `docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md:144-146` | Confirms no value. |
| "18+ / Adult / Self-consent" | `docs/legal/CHILD_DATA_GUIDANCE.md:22-26` | A generic consent table that cites COPPA/GDPR/FERPA/POPIA. It is not a jurisdiction-approved authority age, says nothing about custody or the effective time, and conflicts with Q-01. **Not used.** The CTO should get it reconciled with LB-08 so that no one reads it as the decided value. |

Verdict: **UNDECIDED.** Needed: (a) per jurisdiction in the selected cohort, the
age (or event) of adult authority over education records and communications,
from counsel via LB-08; (b) the rules for how guardian authority ends or narrows
(custody orders, disabilities, consent carry-over); (c) the source and dispute
process for the date of birth (a disputed age holds the transition); (d) who is
notified, and when. Authority: counsel (LB-08) for (a)-(b), the owner for
(c)-(d). Nothing is built; the route stays `RELEASE.OPERATION.DISABLED`.

## 5. Row credit

US-21.5 and FR-016 stay NOT_PROVEN: every part of the row sentence (allowed edges,
notice/appeal, reactivation, staff exit) depends on UNDECIDED edges or on the
appeal path. Built fraction: 0 of 30 edges. Of the row's six obligations, one
(the session/device effect of the decided blocking states suspended and
compromised) is enforced, and the two self-reactivation bans are enforced.
US-21.7 and FR-013 stay NOT_PROVEN.
