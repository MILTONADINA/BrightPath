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
