import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { attendancePolicyFromExchange, requirePolicyAuditFacts } from './attendance-policy-audit';

const requestedAt = Date.parse('2026-12-07T21:30:00.100Z');
const completedAt = requestedAt + 1_000;
const wire = (data: unknown[], hasMore = false) => ({
  success: true,
  data: { data, meta: { hasMore, nextCursor: hasMore ? 'next' : null } },
});
const exchange = (phase: 'draft' | 'publish') => ({
  path:
    phase === 'draft'
      ? '/api/v1/attendance/policies'
      : '/api/v1/attendance/policies/policy-id/publish',
  requestBody: { intent_id: 'this-intent' },
  responseBody: {
    success: true,
    data: {
      id: 'policy-id',
      version_no: 3,
      status: phase === 'draft' ? 'draft' : 'published',
      published_by: phase === 'draft' ? null : 'admin-id',
    },
  },
  requestedAt,
  completedAt,
});
const draft = () => attendancePolicyFromExchange('draft', 'admin-id', exchange('draft'));
const published = () => attendancePolicyFromExchange('publish', 'admin-id', exchange('publish'));
const fact = {
  id: 'audit-id',
  user_id: 'admin-id',
  action: 'workflow.transition.committed',
  resource_type: 'attendance_policy_version',
  resource_id: 'policy-id',
  status: 'success',
  created_at: new Date(requestedAt + 10).toISOString(),
};

describe('CTO-ATTENDANCE-AUDIT-001 policy journey contract (unit fixtures, not staging records)', () => {
  it('requires no audit fact for draft creation', () => {
    assert.equal(requirePolicyAuditFacts(draft(), wire([])), undefined);
    assert.throws(
      () => requirePolicyAuditFacts(draft(), wire([fact])),
      /DRAFT produces no audit fact/
    );
  });
  it('requires exactly one correlated fact for authoritative publication', () => {
    assert.deepEqual(requirePolicyAuditFacts(published(), wire([fact])), fact);
    assert.throws(() => requirePolicyAuditFacts(published(), wire([])), /exactly one/);
    assert.throws(
      () => requirePolicyAuditFacts(published(), wire([fact, { ...fact, id: 'duplicate' }])),
      /exactly one/
    );
  });
  for (const [name, change] of Object.entries({
    actor: { user_id: 'other-admin' },
    action: { action: 'attendance.policy.draft' },
    type: { resource_type: 'TransitionRecord' },
    resource: { resource_id: 'unrelated-policy' },
    stale: { created_at: new Date(requestedAt - 1).toISOString() },
    future: { created_at: new Date(completedAt + 1).toISOString() },
    outcome: { status: 'failed' },
  })) {
    it(`rejects an authoritative fact with the wrong ${name}`, () => {
      assert.throws(
        () => requirePolicyAuditFacts(published(), wire([{ ...fact, ...change }])),
        /correlated/
      );
    });
  }
  it('does not treat a partial or malformed audit search as proof of absence/cardinality', () => {
    for (const observation of [draft(), published()]) {
      assert.throws(
        () => requirePolicyAuditFacts(observation, wire([], true)),
        /complete search page/
      );
      assert.throws(
        () => requirePolicyAuditFacts(observation, { data: [], meta: {} }),
        /complete search page/
      );
    }
  });
  it('binds the draft/publish response state, request path and publishing principal', () => {
    for (const phase of ['draft', 'publish'] as const) {
      assert.throws(
        () =>
          attendancePolicyFromExchange(phase, 'admin-id', {
            ...exchange(phase),
            path: '/unrelated',
          }),
        /policy exchange/
      );
      assert.throws(
        () =>
          attendancePolicyFromExchange(phase, 'admin-id', {
            ...exchange(phase),
            responseBody: { id: 'policy-id', version_no: 3, status: 'superseded' },
          }),
        /policy exchange/
      );
      assert.throws(
        () => attendancePolicyFromExchange(phase, '', exchange(phase)),
        /policy exchange/
      );
      assert.throws(
        () =>
          attendancePolicyFromExchange(phase, 'admin-id', {
            ...exchange(phase),
            completedAt: requestedAt - 1,
          }),
        /policy exchange/
      );
    }
    assert.throws(
      () => attendancePolicyFromExchange('publish', 'wrong-actor', exchange('publish')),
      /policy exchange/
    );
  });
  it('takes the publication event/resource vocabulary from the existing workflow contract', () => {
    const registry = readFileSync(
      new URL(
        '../../../backend/src/common/workflow-contract/workflow-contract.registry.ts',
        import.meta.url
      ),
      'utf8'
    );
    assert.match(registry, /aggregate_id: 'attendance_policy_version'/);
    assert.match(registry, /audit_event: 'workflow.transition.committed'/);
  });
  it('checks draft absence before publishing, then checks the authoritative fact after read-back', () => {
    const journey = readFileSync(new URL('list-a-audit.ts', import.meta.url), 'utf8');
    assert.match(journey, /captureAttendancePolicy\(page, 'draft'/);
    assert.match(journey, /expectPolicyAuditSearch\(page, draft\)/);
    assert.match(journey, /captureAttendancePolicy\(page, 'publish'/);
    assert.match(journey, /expectPolicyAuditSearch\(page, published\)/);
    assert.ok(
      journey.indexOf('expectPolicyAuditSearch(page, draft)') <
        journey.indexOf("captureAttendancePolicy(page, 'publish'")
    );
    assert.ok(
      journey.indexOf('page.reload(', journey.indexOf("captureAttendancePolicy(page, 'publish'")) <
        journey.indexOf('expectPolicyAuditSearch(page, published)')
    );
  });
});
