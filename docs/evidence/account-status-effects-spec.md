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
- AC8. `profiles.status` is one value per identity, so an account holding any grant outside the
  actor's tenant is refused and nothing is written.
- AC9. A transition that removes access from the final tenant owner is refused. An owner whose own
  status is not `active` does not count as a remaining owner, so two owners cannot lock the tenant
  out by suspending each other.
- AC10. The subject gets one in-app notice for one applied transition, carrying no reason and no
  actor. An account with no `public.users` row gets none and the transition still applies.
- AC11. The routed operation stays disabled for an allowed edge and writes nothing, until the route
  publishes a success contract (controller, response DTO and OpenAPI are outside this lane).
