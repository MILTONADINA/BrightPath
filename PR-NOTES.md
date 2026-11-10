# PR notes: feature-92 TVET placement (round 2)

## Rows closed in this round

- FR-003 (commits dd0d37dce, 73c38156f): approval refuses the proposer, the placement's learner account (students.profile_id) and any actor with a declaration (placement_conflict_declarations), with PLACEMENT.ACTOR.CONFLICTED. Spec: backend/src/tvet/tvet-placement-conflict.spec.ts.
- FR-007 (commit 2bb9f238f): learner attestation of an exact entry version (attachment_logbooks.entry_version, placement_log_attestations). Spec: backend/src/tvet/tvet-logbook-attest.spec.ts.

## Open gaps (spec gaps, not implemented)

- Fuller conflict-of-interest relations: the spec defines only the proposer. Declarations cover the other actors. Relation kinds, reasons taxonomy and withdrawal of a declaration are not modelled (declarations are append-only).
- Site supervisor as a conflicted party: no principal link exists (industry_attachments.supervisor_name is free text). Covered only by an explicit declaration.
- Supervisor-kind attestation (FR-007): the table accepts kind = 'supervisor', but no route creates it, because the schema has no supervisor principal. FR-009 (supervisor replacement) depends on it.
- Organization scope on placement_approvals: the CTO round-1 answer asked for organization_id on placement_approvals. The FR-004 migration (20261110142611) does not add it. Not changed in this round.
- Pre-migration placements (proposed_by NULL): approval refuses them with PLACEMENT.ACTOR.CONFLICTED (fail closed, CTO 2026-10 decision). No real data exists before ship. The approval specs that used a NULL proposer as a success fixture now record a proposer.
- The entry_version bump trigger was verified by executing the migration on pglite with stub tables, not against the full Supabase replay. The CTO Docker replay is still required.

## Not verified here

- Canonical backend verification (scripts/canonical-backend-verification.mjs) was not run, per the brief's code-first rule.
- The Dart SDK legacy surface has no TVET APIs, so regenerate_contract_apis.sh --write produced no change for these routes.

## FR-008 (quarantined evidence, superseding entries)

- Evidence rows start `quarantined`. No release/scan-verdict writer exists yet, so no evidence item can satisfy minimum evidence. Open: who releases an item, and the release route.
- Minimum-evidence rule for attestation is not in the spec or any published policy; attestation is unchanged. Open question: the approved minimum evidence per programme version.
- Storage path binding checks an unexpired upload intent issued to the caller; the intent's `category` is not yet matched to the evidence purpose. Open question.
- `dart-sdk` regeneration (`regenerate_contract_apis.sh --write`) also rewrote pre-existing drift for unrelated academic/alumni models; that drift is included in this commit as generator output.

## FR-009 (supervisor of record, disputed hold, attestation stops)

- Routes: POST /tvet/attachments/:id/supervisor, POST /tvet/logbook/:id/attest-supervisor, POST /tvet/logbook/:id/dispute, POST /tvet/logbook-disputes/:disputeId/resolve, GET /tvet/logbook/:id/claim-state. Spec: backend/src/tvet/tvet-placement-supervision.spec.ts.
- Capabilities live in backend/src/common/capabilities/tvet-placement.capabilities.ts. The only grant source provided is DenyAllPlacementGrantSource (OWNER-GRANT-001, no grant source exists): assigning a supervisor and resolving a dispute refuse with PLACEMENT.CAPABILITY.UNGRANTED until the CTO binds a real PlacementGrantSource in TvetModule. The route door (`@Roles`) is only a coarse staff gate; authority is the supervisor assignment or the capability.
- External-supervisor attestation is out of release 1 (no credential, OWNER-IDENTITY-001-EXTERNAL-CREDENTIALS): an external_contact assignment is a recorded name and can never attest.
- A suspended or terminated placement stops all new attestations (PLACEMENT.SITE.SUSPENDED, details.recovery names the human emergency/transfer route). No writer sets those statuses until the FR-012 outcome route (suspended/terminated) and FR-015 recovery cases exist.
- Employer outage has no state of its own in FR-009: nothing time-based ever writes an attestation or resolves a dispute, and claim-state takes no time input. An explicit outage record is FR-015.
- Open question: supervisor-as-learner. The supervisor attest route does not check that the supervisor is not the learner's own account (FR-003 conflict set is proposer, learner, declared actors only).
- Prior bug class fixed: an attestation intent replayed by another signer or for another version is now IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST instead of returning the stored row.
- Unbounded findMany calls from earlier rounds (conflict declarations, evidence records) are now bounded; more than 100 conflict declarations fails closed.
- placement_approvals.organization_id (CTO round-1 answer) is still not added.

## FR-010 (approved placement assessment schema)

- Data, no defaults: placement_assessment_schemas / _schema_components hold per-programme versioned components, scales (categorical labels or a numeric range), passing rule, optional weight and the assessor roles each component requires; a second assessor exists only where a second role is listed. No schema published -> PLACEMENT.SCHEMA.UNCONFIGURED. Routes: POST /tvet/programs/:programId/placement-assessment-schemas (capability placement.assessment.schema.publish, deny-by-default), GET .../current, GET /tvet/attachments/:id/assessment-requirements. Spec: backend/src/tvet/tvet-placement-assessment-schema.spec.ts.
- Weights are stored and validated (all or none, sum to exactly 100) but nothing computes an outcome from them. Open question: whether the accreditor rule ever derives a result from weights; until answered no code does.
- The legacy /grade 50/50 route is retired in the FR-011 commit.

## FR-011 (independent assessor component outcomes)

- POST /tvet/attachments/:id/assessments: one assessor role records every component the approved schema requires that role to record (PLACEMENT.SCHEMA.MISMATCH names missing, unknown, duplicate and out-of-scale components and lists the required roles). Capability placement.assessment.record is asked per assessor role (grant query `scope` = role label); deny by default. Immutable rows (placement_assessment_components): unique per (component, role) and per (component, assessor), so one person cannot fill two roles of a component. Not the learner, not a declared conflict. A stale schema version is WORKFLOW.VERSION.STALE. Spec: backend/src/tvet/tvet-placement-assessment.spec.ts.
- The legacy POST /tvet/attachments/:id/grade (plain average of two 0-100 scores that also completed the placement) is retired: it authenticates the tenant, then refuses with PLACEMENT.SCHEMA.MISMATCH naming the replacement. Its request DTO is unchanged so generated clients keep their types.
- Portal: the staff grading and completion actions still call /grade and /complete and now receive the coded refusal. Rebuilding those dialogs on /assessments and /outcomes (MUI + backendApi) is not done in this PR.
- Open question: how a person is bound to an assessor role. The grant source is asked per role label; the binding of a user to a role is the OWNER-GRANT-001 grant source, which does not exist yet.

## FR-012 (reasoned, versioned, idempotent outcomes)

- POST /tvet/attachments/:id/outcomes records completed, incomplete, suspended or terminated with reason, evidence references (log entries / assessment components of the same placement), base_version and intent_id. Capability placement.outcome.record (deny by default); the learner and declared conflicts cannot decide. The status flip is a compare-and-set on the base version in the same transaction as the immutable placement_outcomes row and its audit. Spec: backend/src/tvet/tvet-placement-outcome.spec.ts.
- `completed` is derived from the approved schema's own rule (every required role has a recorded outcome for every component, each meets that component's passing rule, the placement was started, no open or upheld dispute on a live entry). No date is read; an absent schema or absent passing rule refuses (no default grade). Weights are not used.
- The legacy POST /tvet/attachments/:id/complete (wrote final_score and completed) is retired the same way as /grade (PLACEMENT.OUTCOME.REQUIRED).
- Open questions: (1) evidence is optional for incomplete/suspended/terminated (an urgent unsafe-site stop must not be blocked on evidence) and required for completed; confirm. (2) The outcome is not yet "published" or appealable: FR-013 adds publication, supersession and appeal. Until then nothing may read an outcome into the award/grade projection. (3) Allowed source statuses (ongoing; suspended for incomplete/terminated) are the most fail-closed reading of the spec; the spec does not enumerate them.
