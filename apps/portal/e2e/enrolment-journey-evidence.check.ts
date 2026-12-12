import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { journeyRecord, journeyUuid, requireMembership } from './enrolment-journey-evidence.ts';

const id = '5e1f000d-0000-4000-8000-000000000003';
const expected = {
  organization_id: 'school', learner_id: 'learner', cohort_version_id: 'cohort',
  calendar_version_id: 'calendar', effective_from: '2026-12-12',
  prerequisite_record_id: 'prerequisite', intent_id: 'intent',
};
const membership = { id, ...expected, status: 'active', created_at: '2026-12-12T10:00:00.000Z' };

describe('BP-ENROLMENT-CREATE-001 membership read-back evidence (unit fixtures, not staging)', () => {
  it('accepts the exact active membership through the backend envelope', () => {
    assert.deepEqual(requireMembership({ success: true, data: membership }, expected), membership);
    assert.deepEqual(requireMembership(membership, expected), membership);
  });
  for (const field of Object.keys(expected)) {
    it(`refuses an unrelated membership with mismatched ${field}`, () => {
      assert.throws(() => requireMembership({ ...membership, [field]: 'unrelated' }, expected), /membership/);
    });
  }
  it('refuses a missing id, inactive result or malformed timestamp', () => {
    assert.throws(() => requireMembership({ ...membership, id: null }, expected), /UUID/);
    assert.throws(() => requireMembership({ ...membership, status: 'withdrawn' }, expected), /active/);
    assert.throws(() => requireMembership({ ...membership, created_at: 'not-a-time' }, expected), /timestamp/);
  });
  it('does not turn missing, array, refusal or deeply nested answers into success', () => {
    for (const json of [null, [], { error: { code: 'REFUSED' } }, { data: { data: { data: membership } } }]) {
      assert.throws(() => requireMembership(json, expected));
    }
    assert.throws(() => journeyRecord({ data: [] }), /object response/);
    assert.throws(() => journeyUuid(''), /match/);
  });
});
