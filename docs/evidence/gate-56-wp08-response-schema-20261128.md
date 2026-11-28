# Gate [56] WP-08 (disciplinary, security-ops): response schemas (2026-11-28)

Package WP-08 of `docs/evidence/gate-56-response-schema-plan-20261127.md`.
Local implementation evidence only; not graph admission, release or live
status. Gate [56] still fails overall (other packages remain).

## Result

- 37 of the 40 WP-08 operations now publish the DTO their service returns
  (23 `disciplinary/conduct`, 14 `security-ops`). DTOs:
  `backend/src/disciplinary/dto/conduct-response.dto.ts` and
  `backend/src/security-ops/dto/security-operations-response.dto.ts`.
  `ConductCommandReceiptView` (`{ id, replayed }`) is shared by the allegation
  decision, appeal filing, conflict check and investigator assignment; the
  keyset pages reuse one `{ data, has_more, next_cursor }` shape per item type.
- Swagger decorators of two appeal routes and two evidence routes moved to
  `conduct-appeal-docs.helper.ts` and `conduct-evidence-custody-docs.helper.ts`
  so both controllers stay within 150 lines.
- Proof: one `*.controller.response-shape.spec.ts` per controller (16), using
  the shared `routeResponseMismatches` helper against the real services on
  in-memory Prisma doubles that honour `select` and the schema's create
  defaults (`conduct-shape-db.spec-helper.ts`, `security-ops-shape.spec-helper.ts`).
- A fresh export moved the checker from `grew by 483` to `grew by 446`; the
  only changed paths are the 37 operations' 200/201 responses (no other
  operation field, no description), plus 38 new component schemas and no
  modified or removed component.

## Left alone (status, not schema), for the follow-up package

1. `POST /api/v1/disciplinary/conduct/retention-runs`
   (`ConductRetentionController.executeRun`): always throws
   `CONDUCT_RETENTION_CONCURRENCY_UNAVAILABLE` (503); its 201 is unreachable
   (already listed in the plan).
2. `POST /api/v1/disciplinary/incidents/{id}/decision-support`
   (`ConductDecisionSupportController.propose`): documented "Proposal built;
   nothing persisted" yet answers Nest's default 201 Created. New candidate
   for a 200 decision.
3. `POST /api/v1/security-ops/incidents/{id}/actors`
   (`SecurityIncidentRecordsController.changeActor`): `action: 'end'` is a
   transition that closes an actor window and creates nothing, yet answers
   201. New candidate (the `add` branch does create a row).
