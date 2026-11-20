import {
  admitEffects,
  declaredLimit,
  effectsToIssueOnRetry,
  type EffectCardinality,
} from './effect-cardinality.policy';
import {
  compareIdempotencyBinding,
  validateMutationBinding,
  validateReadBinding,
  type IdempotencyBinding,
} from './identifier-binding.helper';

/** Credited proofs for BP-IDENTIFIER-CONTRACT-001 (one title per row). */
const U1 = '11111111-1111-4111-8111-111111111111';
const U2 = '22222222-2222-4222-8222-222222222222';
const mutation = {
  catalogue_operation_id: 'fees.refund.issue',
  intent_id: U1,
  request_id: U2,
  idempotency_key: 'ik-7',
};
const stored: IdempotencyBinding = {
  catalogueOperationId: 'fees.refund.issue',
  intentId: U1,
  principalId: 'pr-1',
  tenantId: 'te-1',
  resourceScope: 'sch-a',
  semanticDigest: 'sha256:aa',
};
const one: EffectCardinality = { kind: 'ZERO_OR_ONE', node: 'refund.initiate' };
const graph: EffectCardinality = {
  kind: 'BOUNDED_GRAPH',
  nodes: ['sms.send', 'push.send'],
  maxPerNode: 1,
};

describe('BP-IDENTIFIER-CONTRACT-001 identifier taxonomy credited rows', () => {
  it('BP-IDENTIFIER-CONTRACT-001 FR-016: each identifier is required by its own role, a client effect_id is refused and a changed binding field conflicts', () => {
    expect(validateMutationBinding(mutation)).toEqual({ ok: true });
    const drop = (k: keyof typeof mutation) =>
      validateMutationBinding({ ...mutation, [k]: undefined });
    expect(drop('catalogue_operation_id')).toEqual({
      ok: false,
      failure: 'MISSING_CATALOGUE_OPERATION_ID',
    });
    expect(drop('intent_id')).toEqual({
      ok: false,
      failure: 'MISSING_INTENT_ID',
    });
    expect(drop('request_id')).toEqual({
      ok: false,
      failure: 'MISSING_REQUEST_ID',
    });
    expect(drop('idempotency_key')).toEqual({
      ok: false,
      failure: 'MISSING_IDEMPOTENCY_KEY',
    });
    // The intent id and the request id are different identifiers: an alias is malformed.
    expect(
      validateMutationBinding({ ...mutation, intent_id: 'req-alias' }),
    ).toEqual({ ok: false, failure: 'MALFORMED_INTENT_ID' });
    expect(validateMutationBinding({ ...mutation, effect_id: 'ef-1' })).toEqual(
      { ok: false, failure: 'CLIENT_SUPPLIED_EFFECT_ID' },
    );
    expect(compareIdempotencyBinding(stored, { ...stored })).toEqual({
      outcome: 'REPLAY',
    });
    expect(
      compareIdempotencyBinding(stored, { ...stored, tenantId: 'te-2' }),
    ).toEqual({ outcome: 'CONFLICT', field: 'tenantId' });
    expect(
      compareIdempotencyBinding(stored, {
        ...stored,
        catalogueOperationId: 'fees.refund.void',
      }),
    ).toEqual({
      outcome: 'CONFLICT',
      field: 'catalogueOperationId',
    });
  });

  it('BP-IDENTIFIER-CONTRACT-001 FR-017: a retry returns the same effect set, adds no undeclared node and ZERO_OR_ONE never exceeds one', () => {
    const first = { effectId: 'ef-1', node: 'refund.initiate' };
    expect(admitEffects(one, [], [first])).toEqual({
      ok: true,
      effects: [first],
    });
    expect(effectsToIssueOnRetry(one, [first], ['refund.initiate'])).toEqual(
      [],
    );
    expect(
      admitEffects(
        one,
        [first],
        [{ effectId: 'ef-2', node: 'refund.initiate' }],
      ),
    ).toEqual({ ok: false, reason: 'CARDINALITY_EXCEEDED' });
    expect(
      admitEffects(graph, [], [{ effectId: 'ef-3', node: 'email.send' }]),
    ).toEqual({ ok: false, reason: 'NODE_NOT_DECLARED' });
    const sms = { effectId: 'ef-4', node: 'sms.send' };
    expect(
      effectsToIssueOnRetry(
        graph,
        [sms],
        ['sms.send', 'push.send', 'email.send'],
      ),
    ).toEqual(['push.send']);
    expect(declaredLimit({ kind: 'NONE' }, 'x')).toBe(0);
  });

  it('BP-IDENTIFIER-CONTRACT-001 FR-018: a read needs operation and request ids, invents no intent, key or effect and a malformed binding fails closed', () => {
    const read = { catalogue_operation_id: 'events.feed.read', request_id: U2 };
    expect(validateReadBinding(read)).toEqual({ ok: true });
    for (const extra of ['intent_id', 'idempotency_key', 'effect_id']) {
      expect(validateReadBinding({ ...read, [extra]: U1 })).toEqual({
        ok: false,
        failure: 'READ_CARRIES_MUTATION_IDENTIFIER',
      });
    }
    expect(validateReadBinding({ request_id: U2 })).toEqual({
      ok: false,
      failure: 'MISSING_CATALOGUE_OPERATION_ID',
    });
    expect(validateReadBinding({ ...read, request_id: 'not-uuid' })).toEqual({
      ok: false,
      failure: 'MALFORMED_REQUEST_ID',
    });
    // Reuse of the same key under a changed digest conflicts, also after a lost response.
    expect(
      compareIdempotencyBinding(stored, {
        ...stored,
        semanticDigest: 'sha256:bb',
      }),
    ).toEqual({
      outcome: 'CONFLICT',
      field: 'semanticDigest',
    });
  });

  it('BP-IDENTIFIER-CONTRACT-001 US-26.3: a replayed intent is the same logical mutation while a swapped scope or type is a conflict', () => {
    expect(compareIdempotencyBinding(null, stored)).toEqual({ outcome: 'NEW' });
    expect(compareIdempotencyBinding(stored, { ...stored })).toEqual({
      outcome: 'REPLAY',
    });
    expect(
      compareIdempotencyBinding(stored, { ...stored, resourceScope: 'sch-b' }),
    ).toEqual({ outcome: 'CONFLICT', field: 'resourceScope' });
    expect(
      compareIdempotencyBinding(stored, { ...stored, intentId: U2 }),
    ).toEqual({ outcome: 'CONFLICT', field: 'intentId' });
    expect(
      validateMutationBinding({
        ...mutation,
        catalogue_operation_id: 'bad id!',
      }),
    ).toEqual({
      ok: false,
      failure: 'MALFORMED_CATALOGUE_OPERATION_ID',
    });
  });
});
