require('ts-node/register/transpile-only');
const assert = require('node:assert/strict');
const { resolve } = require('node:path');
const { shim } = require('./security-audit-lifecycle.pglite-adapter.cjs');
const { SecurityRoundAssignmentLifecycleService } = require('./security-round-assignment-lifecycle.service');
const { SecurityRoundObservationsService } = require('./security-round-observations.service');
const { OperationEvidencePublicationService } = require('../audit/operation-evidence-publication.service');
const { ApiProviderObservabilityService } = require('../audit/api-provider-observability.service');
const { auditRefusedAuthority } = require('../audit/integrity/denied-authority-fact.helper');
const { artifactDigest, CHAIN_LINK_KINDS, MANDATORY_EVIDENCE_KINDS } = require('../audit/api-provider-observability.helper');
const [repo, payload] = process.argv.slice(2);
const { actor, assignment } = JSON.parse(payload);
const id = (n) => `80000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = new Date('2026-12-22T09:00:00Z');
async function main() {
  const { replayChain, expectedColumns, actualColumns, compare } = await import(resolve(repo, 'scripts/lib/pglite-whole-chain-replay.mjs'));
  const { readFileSync } = require('node:fs');
  const { db, files, failures } = await replayChain(resolve(repo, 'supabase/migrations'));
  try {
    assert.deepEqual(failures, []);
    const drift = compare(expectedColumns(readFileSync(resolve(repo, 'backend/prisma/schema.prisma'), 'utf8')), await actualColumns(db));
    assert.deepEqual(drift.mismatches, []);
    await db.query("INSERT INTO public.tenants (id, name, type, slug, country_code) VALUES ($1, 'Round Evidence Proof', 'school', 'round-evidence-proof', 'KE')", [actor.tenantId]);
    await db.query("WITH school AS (INSERT INTO public.organizations (id, tenant_id, name, type) VALUES ($1, $2, 'Proof School', 'school') RETURNING id) INSERT INTO public.schools (tenant_id, organization_id, name) SELECT $2, id, 'Proof School' FROM school", [actor.schoolId, actor.tenantId]);
    for (const personId of [actor.userId, assignment.officerId, id(2)]) {
      await db.query('INSERT INTO auth.users (id) VALUES ($1)', [personId]);
      await db.query("INSERT INTO public.users (id, tenant_id, email, first_name, last_name) VALUES ($1, $2, $3, 'Round', 'Proof')", [personId, actor.tenantId, `${personId}@example.test`]);
      await db.query("INSERT INTO public.profiles (id, tenant_id, organization_id, full_name, email) VALUES ($1, $2, $3, 'Round Proof', $4)", [personId, actor.tenantId, actor.schoolId, `${personId}@example.test`]);
    }
    await db.query("INSERT INTO public.security_rounds (id, tenant_id, organization_id, checkpoint) VALUES ($1, $2, $3, 'Gate')", [assignment.roundId, actor.tenantId, actor.schoolId]);
    const state = { queries: [], failAudit: false };
    const prisma = { ...shim(db, state), $transaction: (fn) => db.transaction((connection) => fn(shim(connection, state))) };
    let appointed = true;
    const roundsAuthority = { isNamedApprover: async (...args) => {
      // Every call here is a write, so each also carries its transaction.
      assert.equal(args.length, 4);
      assert.equal(typeof args[3].$executeRaw, 'function');
      assert.deepEqual(args.slice(0, 3), [actor.schoolId, 'security.round_assignments', actor.userId]); return appointed;
    } };
    const assignments = new SecurityRoundAssignmentLifecycleService(prisma, roundsAuthority);
    const observations = new SecurityRoundObservationsService(prisma);
    await assignments.issue(actor, assignment, now);
    assert.equal((await assignments.issue(actor, assignment, now)).replayed, true);
    const before = (await db.query('SELECT * FROM public.security_round_assignments WHERE id = $1', [assignment.id])).rows[0];
    assert.deepEqual({ roundId: before.round_id, officerId: before.officer_id, checkpoints: before.required_checkpoints, rule: before.completion_rule, start: before.window_start.toISOString(), end: before.window_end.toISOString() }, {
      roundId: assignment.roundId, officerId: assignment.officerId, checkpoints: assignment.requiredCheckpoints, rule: assignment.completionRule,
      start: new Date(assignment.windowStart).toISOString(), end: new Date(assignment.windowEnd).toISOString(),
    });
    const officer = { ...actor, userId: assignment.officerId };
    const observation = { id: id(4), checkpoint: assignment.requiredCheckpoints[0], captured_at: now.toISOString(), location_present: true };
    await observations.record(officer, assignment.roundId, observation, now);
    const revocation = { id: id(5), assignmentId: assignment.id, reasonReference: 'revocation-reason-1', evidenceReference: 'revocation-evidence-1' };
    const replacement = { ...assignment, id: id(6), officerId: id(2) };
    state.failAudit = true;
    await assert.rejects(assignments.reassign(actor, revocation, replacement, now), /audit unavailable/);
    state.failAudit = false;
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.security_round_assignment_revocations')).rows[0].n, 0);
    await assignments.reassign(actor, revocation, replacement, now);
    assert.equal((await assignments.reassign(actor, revocation, replacement, now)).assignment.replayed, true);
    for (const dto of [observation, { ...observation, id: id(7) }]) await assert.rejects(observations.record(officer, assignment.roundId, dto, now), { code: 'SYNC.PRELOAD.SCOPE_REVOKED' });
    assert.deepEqual((await observations.listOwnAssignments(officer, {})).data, []);
    await assert.rejects(observations.get(officer, assignment.roundId), { code: 'SYNC.PRELOAD.SCOPE_REVOKED' });
    assert.equal((await observations.record({ ...actor, userId: id(2) }, assignment.roundId, { ...observation, id: id(8) }, now)).outcome, 'recorded');
    assert.deepEqual((await db.query('SELECT * FROM public.security_round_assignments WHERE id = $1', [assignment.id])).rows[0], before);
    appointed = false;
    await assert.rejects(auditRefusedAuthority(prisma, actor, 'security.round.assignment.issue', () => assignments.issue(actor, assignment, now)), { response: { code: 'SECURITY_ROUND_APPROVER_REQUIRED' } });
    const denied = await db.query("SELECT organization_id, principal_id, fact_class, intent_id, target_ref, reason_category FROM public.audit_facts WHERE decision = 'DENIED' AND catalogue_operation_id = 'security.round.assignment.issue'");
    assert.deepEqual(denied.rows, [{ organization_id: actor.schoolId, principal_id: actor.userId, fact_class: 'MUTATION', intent_id: null, target_ref: null, reason_category: 'approver_required' }]);
    const binding = { treeHash: 'a'.repeat(40), catalogueDigest: 'b'.repeat(64), environment: 'test' };
    let result = 'passed';
    const source = {
      // The writer asks on its own transaction.
      isNamedApprover: async (...args) => {
        assert.equal(args.length, 4);
        assert.equal(typeof args[3].$executeRaw, 'function');
        assert.deepEqual(args.slice(0, 3), [actor.schoolId, 'operation_evidence_collection', actor.userId]); return true;
      },
      currentBinding: () => binding,
      validateEvidence: async (_tx, incoming, command) => { assert.deepEqual(incoming, actor); assert.equal(command.artifactDigest, artifactDigest(binding)); return result; },
    };
    const writer = new OperationEvidencePublicationService(prisma, source);
    const reader = new ApiProviderObservabilityService(prisma, { record: () => undefined });
    reader.currentBinding = () => binding;
    const base = { id: id(20), operationId: 'school.operation-1', linkKind: 'requirement', evidenceKind: null,
      declaredEvidenceKinds: [], reference: 'requirement-1', artifactDigest: artifactDigest(binding), producerId: assignment.officerId,
      supersedesId: null, reasonReference: 'collection-reason-1', provenanceReference: 'pipeline-run-1',
      effectiveFrom: '2026-12-22T08:00:00Z', effectiveTo: '2027-01-01T00:00:00Z' };
    let n = 20;
    for (const linkKind of CHAIN_LINK_KINDS.filter((kind) => kind !== 'evidence')) await writer.record(actor, { ...base, id: id(n++), linkKind, reference: `${linkKind}-1` }, now);
    assert.equal(typeof (await prisma.audit_facts.findFirst({ where: { tenant_id: actor.tenantId } })).sequence, 'bigint');
    let authorizationId;
    for (const evidenceKind of MANDATORY_EVIDENCE_KINDS) {
      const command = { ...base, id: id(n++), linkKind: 'evidence', evidenceKind, reference: `test-${evidenceKind}` };
      await writer.record(actor, command, now);
      if (evidenceKind === 'authorization_mutation') authorizationId = command.id;
    }
    assert.equal((await reader.listOperationEvidence({}, now)).data[0].completion, 'complete');
    // A published link is refused by the database; the seal stays the second
    // line, shown by tampering with the guard switched off in this scratch copy.
    for (const sql of [`UPDATE public.operation_evidence_links SET reference = 'x' WHERE id = '${authorizationId}'`, `DELETE FROM public.operation_evidence_links WHERE id = '${authorizationId}'`]) await assert.rejects(db.exec(sql), /append only|violates foreign key/);
    await db.exec('ALTER TABLE public.operation_evidence_links DISABLE TRIGGER evidence_link_published_append_only');
    await db.query("UPDATE public.operation_evidence_links SET reference = 'tampered-evidence' WHERE id = $1", [authorizationId]);
    assert.equal((await reader.listOperationEvidence({}, now)).data[0].completion, 'incomplete');
    await db.query("UPDATE public.operation_evidence_links SET reference = 'test-authorization_mutation' WHERE id = $1", [authorizationId]);
    await db.exec('ALTER TABLE public.operation_evidence_links ENABLE TRIGGER evidence_link_published_append_only');
    for (const table of ['security_round_assignment_revocations', 'operation_evidence_publications']) {
      const denies = await db.query("SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public' AND tablename = $1 AND qual = 'false'", [table]);
      assert.equal(denies.rows[0].n, 1, `deny policy ${table}`);
    }
    assert.equal((await reader.listOperationEvidence({}, now)).data[0].completion, 'complete');
    result = 'failed';
    const failure = { ...base, id: id(40), linkKind: 'evidence', evidenceKind: 'authorization_mutation', supersedesId: authorizationId, reference: 'failed-run-1' };
    await assert.rejects(writer.record(actor, failure, now), { response: { code: 'OPERATION_EVIDENCE_RESULT_FAILED' } });
    assert.equal((await reader.listOperationEvidence({}, now)).data[0].completion, 'incomplete');
    result = 'invalid';
    const invalid = { ...failure, id: id(41), supersedesId: failure.id, reference: 'invalid-run-1' };
    await assert.rejects(writer.record(actor, invalid, now), { response: { code: 'OPERATION_EVIDENCE_RESULT_INVALID' } });
    result = 'passed';
    const correction = { ...invalid, id: id(42), supersedesId: invalid.id, reference: 'corrected-run-1' };
    state.failAudit = true;
    await assert.rejects(writer.record(actor, correction, now), { code: 'AUDIT.WRITE.FAILED' });
    state.failAudit = false;
    assert.equal((await db.query('SELECT count(*)::int AS n FROM public.operation_evidence_publications WHERE id = $1', [correction.id])).rows[0].n, 0);
    assert.equal((await writer.record(actor, correction, now)).replayed, false);
    assert.equal((await writer.record(actor, correction, now)).replayed, true);
    assert.equal((await reader.listOperationEvidence({}, now)).data[0].completion, 'complete');
    const history = await db.query('SELECT result, provenance_reference FROM public.operation_evidence_publications ORDER BY id');
    assert.equal(history.rows.length, 13);
    assert.ok(history.rows.every((r) => r.provenance_reference === 'pipeline-run-1'));
    for (const table of ['security_round_assignment_revocations', 'operation_evidence_publications']) {
      for (const sql of [`UPDATE public.${table} SET tenant_id = tenant_id`, `DELETE FROM public.${table}`, `TRUNCATE public.${table}`]) await assert.rejects(db.exec(sql), /append only/);
    }
    for (const table of ['security_round_assignment_revocations', 'operation_evidence_publications']) {
      const access = (await db.query("SELECT c.relrowsecurity AS rls, has_table_privilege('anon', c.oid, 'SELECT') AS anon, has_table_privilege('authenticated', c.oid, 'SELECT') AS authenticated FROM pg_class c WHERE c.oid = $1::regclass", [`public.${table}`])).rows[0];
      assert.deepEqual(access, { rls: true, anon: false, authenticated: false }, table);
    }
    await db.exec('SET ROLE authenticated');
    for (const table of ['security_round_assignment_revocations', 'operation_evidence_publications']) await assert.rejects(db.query(`SELECT * FROM public.${table}`), /permission denied/);
    await db.exec('RESET ROLE');
    const lockValues = state.queries.filter((q) => q.text.includes('pg_advisory_xact_lock')).flatMap((q) => q.values);
    assert.ok(lockValues.some((value) => String(value).includes('security-round-authority')));
    assert.ok(lockValues.some((value) => String(value).includes('operation-evidence-publication')));
    console.log(`R2_HANDOFF=${JSON.stringify({ actor, assignment })}`);
    console.log(`PGLITE_R2_PASS migrations=${files.length} replay_failures=0 prisma_drift=0 round_assignments=2 revocations=1 offline_replay=refused evidence_versions=13 failed_invalid=retained corrections=append_only audit_rollback=atomic rls=denied`);
  } finally { await db.close(); }
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
