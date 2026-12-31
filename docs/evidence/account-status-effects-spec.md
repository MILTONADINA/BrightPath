# Account status transition effects: criteria for this round

Written before the tests and the code. Owning clause: `features/feature-21-identity-relationships.md`
FR-016 / US-21.5 (`BP-ACCOUNT-STATUS-001`, `BP-ACCOUNT-STATUS-AC-001`, `BP-BLUEPRINT-0124-R02-AC-001`).
That file is outside this brief's lane, so AC7 to AC10 are proposed clause text for its owner.

The edge table stays empty (`DECISION::BP-ACCOUNT-STATUS-001`). It is a reviewed constant, bound
through an injection token; no environment value, database row or request can change it.

## From the brief

- AC1. With the production binding every one of the six-by-six pairs is refused with
  `IDENTITY.STATUS.EDGE_FORBIDDEN` before any write.
- AC2. With a test table an allowed edge changes exactly that account; an edge not in the table is
  refused; a status that changed between read and write is refused and nothing is written.
- AC3. A transition into restricted, compromised, suspended or closed ends the subject's sessions;
  other principals' sessions and history are untouched. The same transition forgets the subject's
  remembered (trusted) devices, so none keeps skipping the second factor, as a credential change
  does (`auth/credential-change-fence.helper.ts`). Other transitions keep them.
- AC4. A restricted or compromised account cannot reactivate itself even when the test table holds
  the edge; nobody changes the status of an account of another tenant.
- AC5. The same intent id applied twice writes once and answers the same; a different request under
  that id is refused.
- AC6. The audit record carries actor, subject, from, to and the closed reason code, no free text and
  no personal data beyond ids; a failed audit write rolls the change back.

## Added by this round (fail-closed; proposed for FR-016)

- AC7. The actor acts only on an account inside their own authority. A school-scoped actor acts only
  on an account whose every grant in the tenant is in their schools; anything else answers the
  uniform not-found. Nobody changes the status of an account holding a role above their own ceiling
  (INV-TENANCY-002).
- AC8. `profiles.status` is one value per identity, so it changes only when a bound custody source
  says that this value is the caller's tenant's alone to change. The request itself reads no other
  tenant: with the same source answer, rows another tenant holds for the identity (role, platform
  role, grant, platform grant) change neither the answer nor what is written. Production binds no
  source: it answers "not proven" without touching the database, so every new change is refused with
  `IDENTITY.STATUS.EDGE_FORBIDDEN` and nothing is written. A source may be bound only if it proves
  that the identity holds no role or live grant outside the tenant, without reading another tenant
  in the request (`INV-TENANCY-001`). AC2 to AC10 describe a change the source has allowed.
- AC9. A transition that removes access from the final tenant owner is refused. An owner whose own
  status is not `active` does not count as a remaining owner, so two owners cannot lock the tenant
  out by suspending each other.
- AC10. The subject gets one in-app notice for one applied transition, carrying no reason and no
  actor. An account with no `public.users` row gets none and the transition still applies.
- AC11. The routed operation stays disabled for an allowed edge and writes nothing, until the route
  publishes a success contract (controller, response DTO and OpenAPI are outside this lane).

## Added by repair round 1 (verifier findings; proposed for FR-016)

Written after the round's failing tests and before the report, not before the tests. Each comes from a
finding of `cloud-verify-auto-account-status-effects-report.json`.

- AC12. Every id has one spelling, the stored one. An id written in upper case, in braces or without
  hyphens gives the same lock keys, digest, effects, audit row and answer.
- AC13. Nobody changes the status of their own account, on any edge, applied or routed. This replaces
  the self-reactivation half of AC4, which it contains.
- AC14. A legacy role is judged by the role ceiling. A canonical `access_grants` role is judged by its
  closed grantors (`ROLE_GRANTORS`): a school administrator of that school for teacher and finance
  grants, the platform operator for a school administrator. An unknown role is refused. Every such
  refusal is `ACCESS.GRANT.CEILING_EXCEEDED` and names no role. A school keeps a current school
  administrator who can act (`ACCESS.GRANT.LAST_ADMINISTRATOR`); a scheduled grant makes nobody an
  administrator yet. The transition holds the grant lock of
  every school of the tenant, then the subject's identity row, which every role and grant write in any
  tenant also locks.
- AC15. The actor's authority and school scope come only from rows whose own role holds
  `account.status.transition`: user-administration role rows and canonical school administrator grants
  (INV-TENANCY-002).
- AC16. The routed refusal answers the uniform not-found for an account outside the actor's school scope.
- AC17. A stored retry record that cannot be read is refused, never answered.
- AC18. The reason code is one of a closed, reviewed list bound like the edge table. The list is empty
  until the owner decides it, so no free text reaches the audit row.
- AC19. A live platform operator (a principal with no tenant and a live `platform_operator` grant,
  read in the same transaction) may contain an account: an applied change that removes access, on a
  school administrator or, PROVISIONAL, a tenant owner. The last school administrator and the final
  owner stay protected by their own refusals. It gives nothing while impersonating, nothing from an
  operator grant on a tenant's account or from a tenant-filed label, no restoring of access, nothing
  over another account, nothing on another operator, and nothing on the routed refusal. PROVISIONAL:
  no route calls this yet; how a route derives the tenant for a tenant-less operator is undecided.

## Changed by repair round 2 (finding F4)

AC8 was rewritten before its tests and code. Until this round it was enforced by a cross-tenant
read (`reachesElsewhere`) that selected the response, which `INV-TENANCY-001` does not sanction.
That read is removed. The `INV-TENANCY-001` amendment the round 1 report asked for is not needed.
