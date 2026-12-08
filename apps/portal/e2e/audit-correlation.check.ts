import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  auditFactsFromResponse,
  matchesAuditMutation,
  mutationFromExchange,
  type AuditMutation,
  type MutationExchange,
} from './audit-correlation';

const requestedAt = Date.parse('2026-12-06T23:21:02.123Z');
const completedAt = Date.parse('2026-12-06T23:21:03.456Z');
const mutation: AuditMutation = {
  actorId: 'journey-admin',
  action: 'learner_batch.committed_item',
  resourceType: 'learner_batch',
  resourceId: 'this-run-batch',
  requestedAt,
  completedAt,
};
const fact = {
  id: 'this-audit-fact',
  user_id: mutation.actorId,
  action: mutation.action,
  resource_type: mutation.resourceType,
  resource_id: mutation.resourceId,
  status: 'success',
  created_at: '2026-12-06T23:21:02.500Z',
};
const wire = (data: unknown) => ({ success: true, data, meta: {} });

// Source-shaped fixtures, not evidence that staging wrote any of these rows.
describe('R6 exact journey audit correlation (BP-AUDIT-SEARCH-001)', () => {
  it('accepts this mutation and both precise request-window boundaries', () => {
    assert.equal(matchesAuditMutation(fact, mutation), true);
    for (const at of [requestedAt, completedAt]) {
      assert.equal(
        matchesAuditMutation({ ...fact, created_at: new Date(at).toISOString() }, mutation),
        true
      );
    }
  });

  const mismatches: Record<string, Record<string, unknown>> = {
    'an unrelated resource in the recent window': { resource_id: 'another-batch' },
    'another actor on the same operation': { user_id: 'another-admin' },
    'another resource type with the same id': { resource_type: 'AcademicPublication' },
    'the validation operation on the SAME batch': { action: 'learner_batch.validated' },
    'an unrelated operation': { action: 'academic-publication.grade.submit' },
    'a stale row one millisecond before the request (same displayed minute)': {
      created_at: new Date(requestedAt - 1).toISOString(),
    },
    'a future row one millisecond after completion': {
      created_at: new Date(completedAt + 1).toISOString(),
    },
    'an invalid timestamp': { created_at: 'not-a-date' },
    'a missing timestamp': { created_at: null },
    'an unsuccessful fact': { status: 'failed' },
    'a missing actor': { user_id: null },
    'a missing resource': { resource_id: null },
    'a missing audit row identity': { id: '' },
  };
  for (const [name, mismatch] of Object.entries(mismatches)) {
    it(`rejects ${name}`, () => {
      assert.equal(matchesAuditMutation({ ...fact, ...mismatch }, mutation), false);
    });
  }

  it('cannot assemble a match from different rows or accept any recent row', () => {
    const unrelated = Object.values(mismatches).map((change) => ({ ...fact, ...change }));
    assert.equal(
      unrelated.some((row) => matchesAuditMutation(row, mutation)),
      false
    );
    assert.equal(
      [null, {}, [], 'row'].some((row) => matchesAuditMutation(row, mutation)),
      false
    );
    assert.equal(
      [...unrelated, fact].some((row) => matchesAuditMutation(row, mutation)),
      true
    );
  });

  it('rejects missing identities and invalid or inverted request windows', () => {
    for (const key of ['actorId', 'action', 'resourceType', 'resourceId']) {
      assert.equal(matchesAuditMutation(fact, { ...mutation, [key]: '' }), false);
    }
    for (const window of [
      { requestedAt: NaN },
      { completedAt: Infinity },
      { requestedAt: 0 },
      { completedAt: requestedAt - 1 },
    ]) {
      assert.equal(matchesAuditMutation(fact, { ...mutation, ...window }), false);
    }
  });
});

const learnerExchange: MutationExchange = {
  path: '/api/v1/enrollments/batches/this-run-batch/commit',
  requestBody: { intent_id: 'batch-intent' },
  responseBody: wire({ batch_id: 'this-run-batch', state: 'committed' }),
  requestedAt,
  completedAt,
};
const gradeExchange: MutationExchange = {
  path: '/api/v1/academic-publication/grades/submissions',
  requestBody: { intent_id: 'this-submit-intent', assessment_id: 'assessment' },
  responseBody: wire({
    assessment_id: 'assessment',
    versions: [{ id: 'grade-version', state: 'SUBMITTED' }],
  }),
  requestedAt,
  completedAt,
};

describe('R6 backend writer bindings and wire parsing', () => {
  it('uses the committed learner batch response id, not the intent or learner id', () => {
    assert.deepEqual(
      mutationFromExchange('learner-commit', mutation.actorId, learnerExchange),
      mutation
    );
  });

  it('uses the grade SUBMIT request intent as audit resource, not assessment or version id', () => {
    const submitted = mutationFromExchange('grade-submit', 'journey-teacher', gradeExchange);
    assert.equal(submitted.action, 'academic-publication.grade.submit');
    assert.equal(submitted.resourceType, 'AcademicPublication');
    assert.equal(submitted.resourceId, 'this-submit-intent');
    assert.equal(submitted.actorId, 'journey-teacher');
    const gradeFact = {
      ...fact,
      user_id: submitted.actorId,
      action: submitted.action,
      resource_type: submitted.resourceType,
      resource_id: submitted.resourceId,
    };
    assert.equal(matchesAuditMutation(gradeFact, submitted), true);
    assert.equal(
      matchesAuditMutation(
        { ...gradeFact, action: 'academic-publication.grade.draft.save' },
        submitted
      ),
      false
    );
    assert.equal(
      matchesAuditMutation({ ...gradeFact, resource_id: 'assessment' }, submitted),
      false
    );
  });

  it('refuses a learner response for another batch, a draft, or a missing id', () => {
    for (const body of [
      { batch_id: 'another-batch', state: 'committed' },
      { batch_id: 'this-run-batch', state: 'validated' },
      { state: 'committed' },
    ]) {
      assert.throws(() =>
        mutationFromExchange('learner-commit', mutation.actorId, {
          ...learnerExchange,
          responseBody: wire(body),
        })
      );
    }
  });

  it('refuses a grade response for another assessment, empty cohort, or unsubmitted versions', () => {
    for (const body of [
      { assessment_id: 'other', versions: [{ state: 'SUBMITTED' }] },
      { assessment_id: 'assessment', versions: [] },
      { assessment_id: 'assessment', versions: [{ state: 'DRAFT' }] },
      { assessment_id: 'assessment', versions: [{ state: 'SUBMITTED' }, { state: 'DRAFT' }] },
    ]) {
      assert.throws(() =>
        mutationFromExchange('grade-submit', 'journey-teacher', {
          ...gradeExchange,
          responseBody: wire(body),
        })
      );
    }
  });

  it('refuses missing request identity, wrong endpoint, actor or request clock', () => {
    for (const change of [
      { requestBody: null },
      { requestBody: { assessment_id: 'assessment' } },
      { path: '/api/v1/academic-publication/grades/drafts' },
      { requestedAt: NaN },
    ]) {
      assert.throws(() =>
        mutationFromExchange('grade-submit', 'journey-teacher', { ...gradeExchange, ...change })
      );
    }
    assert.throws(() => mutationFromExchange('grade-submit', '', gradeExchange));
  });

  it('reads the real double-layer audit page and rejects malformed or unrelated response bodies', () => {
    assert.deepEqual(auditFactsFromResponse(wire({ data: [fact], meta: {} })), [fact]);
    assert.deepEqual(auditFactsFromResponse({ data: [], meta: {} }), []);
    for (const body of [null, [], wire([fact]), wire({ items: [fact] }), wire({ data: [null] })]) {
      assert.throws(() => auditFactsFromResponse(body));
    }
  });
});
