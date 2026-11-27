import {
  admitEffects,
  effectsToIssueOnRetry,
  type EffectCardinality,
  type IssuedEffect,
} from './effect-cardinality.policy';
import {
  compareIdempotencyBinding,
  validateMutationBinding,
  validateReadBinding,
  type IdempotencyBinding,
  type RequestIdentifiers,
} from './identifier-binding.helper';
import { completionWon, decideClaim, reclaimAction } from './job-lease.policy';

/**
 * US-26.3: one identifier taxonomy makes every retry the same intent
 * (composes FR-016, FR-017, FR-018 and the FR-004 lease for 0067-R01).
 */

const INTENT = '11111111-1111-4111-8111-111111111111';
const REQ_1 = '22222222-2222-4222-8222-222222222222';
const REQ_2 = '33333333-3333-4333-8333-333333333333';
const REQ_3 = '44444444-4444-4444-8444-444444444444';
const OTHER_INTENT = '55555555-5555-4555-8555-555555555555';

/**
 * Minimal server model: a key ledger that survives a lost response and a
 * server-only effect id allocator. It uses only the shipped helpers to decide.
 */
function server(declaration: EffectCardinality, nodes: string[]) {
  const ledger = new Map<
    string,
    { binding: IdempotencyBinding; effects: IssuedEffect[] }
  >();
  let nextEffect = 0;
  let issuedTotal = 0;
  function submit(ids: RequestIdentifiers, binding: IdempotencyBinding) {
    const shape = validateMutationBinding(ids);
    if (!shape.ok)
      return { status: 'REJECTED' as const, failure: shape.failure };
    const key = ids.idempotency_key as string;
    const stored = ledger.get(key) ?? null;
    const reuse = compareIdempotencyBinding(stored?.binding ?? null, binding);
    if (reuse.outcome === 'CONFLICT')
      return { status: 'CONFLICT' as const, field: reuse.field };
    const existing = stored?.effects ?? [];
    const wanted = effectsToIssueOnRetry(declaration, existing, nodes);
    const proposed = wanted.map((node) => ({
      effectId: `srv-eff-${++nextEffect}`,
      node,
    }));
    const verdict = admitEffects(declaration, existing, proposed);
    if (!verdict.ok)
      return { status: 'REJECTED' as const, failure: verdict.reason };
    issuedTotal += proposed.length;
    ledger.set(key, { binding, effects: verdict.effects });
    return { status: reuse.outcome, effects: verdict.effects };
  }
  return {
    submit,
    issuedTotal: () => issuedTotal,
    statusByIntent: (key: string) => ledger.get(key)?.effects ?? [],
  };
}

const binding: IdempotencyBinding = {
  catalogueOperationId: 'payment.initiate',
  intentId: INTENT,
  principalId: 'principal-1',
  tenantId: 'tenant-a',
  resourceScope: 'school-a1',
  semanticDigest: 'sha256:abc',
};
const ids = (
  request_id: string,
  over: RequestIdentifiers = {},
): RequestIdentifiers => ({
  catalogue_operation_id: 'payment.initiate',
  intent_id: INTENT,
  request_id,
  idempotency_key: 'key-1',
  ...over,
});

describe('US-26.3 BP-IDENTIFIER-CONTRACT-AC-001 / BP-BLUEPRINT-0021-R01-AC-001', () => {
  it.each<[string, RequestIdentifiers]>([
    ['omitted catalogue type', { catalogue_operation_id: undefined }],
    ['omitted intent', { intent_id: undefined }],
    ['omitted request', { request_id: undefined }],
    ['omitted key', { idempotency_key: undefined }],
    ['request id in the intent slot', { intent_id: 'req:not-a-uuid' }],
    ['caller-selected effect id', { effect_id: 'eff-chosen-by-client' }],
  ])('a malformed binding fails closed (%s)', (_label, over) => {
    const s = server({ kind: 'ZERO_OR_ONE', node: 'payment.initiate' }, [
      'payment.initiate',
    ]);
    expect(s.submit(ids(REQ_1, over), binding)).toMatchObject({
      status: 'REJECTED',
    });
    expect(s.issuedTotal()).toBe(0);
  });

  it('retrying one intent under distinct request ids reproduces the same server-issued set', () => {
    const s = server({ kind: 'ZERO_OR_ONE', node: 'payment.initiate' }, [
      'payment.initiate',
    ]);
    const first = s.submit(ids(REQ_1), binding);
    const second = s.submit(ids(REQ_2), binding); // response of the first was "lost"
    const third = s.submit(ids(REQ_3), binding);
    expect(first).toMatchObject({ status: 'NEW' });
    expect(second).toMatchObject({ status: 'REPLAY' });
    expect(third).toEqual(second);
    expect(s.issuedTotal()).toBe(1);
  });

  it.each<[keyof IdempotencyBinding, string]>([
    ['catalogueOperationId', 'attendance.session.commit'],
    ['intentId', OTHER_INTENT],
    ['principalId', 'principal-2'],
    ['tenantId', 'tenant-b'],
    ['resourceScope', 'school-a2'],
    ['semanticDigest', 'sha256:changed'],
  ])(
    'reusing the key under a changed %s conflicts, also after a lost response',
    (field, value) => {
      const s = server({ kind: 'ZERO_OR_ONE', node: 'payment.initiate' }, [
        'payment.initiate',
      ]);
      s.submit(ids(REQ_1), binding);
      expect(s.submit(ids(REQ_2), { ...binding, [field]: value })).toEqual({
        status: 'CONFLICT',
        field,
      });
      expect(s.issuedTotal()).toBe(1);
    },
  );

  it('a read invents no intent, key or effect id', () => {
    expect(
      validateReadBinding({
        catalogue_operation_id: 'events.read',
        request_id: REQ_1,
      }),
    ).toEqual({ ok: true });
    expect(
      validateReadBinding({
        catalogue_operation_id: 'events.read',
        request_id: REQ_1,
        intent_id: INTENT,
      }),
    ).toEqual({ ok: false, failure: 'READ_CARRIES_MUTATION_IDENTIFIER' });
  });
});

describe('US-26.3 declared cardinality fixtures', () => {
  it('NONE issues nothing on any retry', () => {
    const s = server({ kind: 'NONE' }, []);
    s.submit(ids(REQ_1), binding);
    s.submit(ids(REQ_2), binding);
    expect(s.issuedTotal()).toBe(0);
  });

  it('bounded fan-out: partial then complete, per-item replay adds nothing extra', () => {
    const graph: EffectCardinality = {
      kind: 'BOUNDED_GRAPH',
      nodes: ['sms.send', 'email.send'],
      maxPerNode: 1,
    };
    const partial = server(graph, ['sms.send']);
    expect(partial.submit(ids(REQ_1), binding)).toMatchObject({
      effects: [{ node: 'sms.send' }],
    });

    const complete = server(graph, ['sms.send', 'email.send']);
    complete.submit(ids(REQ_1), binding);
    const replay = complete.submit(ids(REQ_2), binding);
    expect(replay).toMatchObject({ status: 'REPLAY' });
    expect(complete.issuedTotal()).toBe(2);
    expect(complete.statusByIntent('key-1').map((e) => e.node)).toEqual([
      'sms.send',
      'email.send',
    ]);
  });

  it('an attempted extra graph node is refused', () => {
    const graph: EffectCardinality = {
      kind: 'BOUNDED_GRAPH',
      nodes: ['sms.send'],
      maxPerNode: 1,
    };
    expect(
      admitEffects(graph, [], [{ effectId: 'srv-1', node: 'push.send' }]),
    ).toEqual({
      ok: false,
      reason: 'NODE_NOT_DECLARED',
    });
  });
});

describe('US-26.3 BP-BLUEPRINT-0067-R01-AC-001: stale worker after reclaim', () => {
  it('reconciles the same intent and effect set; the stale completion loses CAS', () => {
    const now = new Date('2026-11-12T10:00:00Z');
    const claim = decideClaim(
      {
        id: 'job-1',
        generation: 4,
        claimedBy: 'a',
        leaseExpiresAt: new Date('2026-11-12T09:00:00Z'),
        status: 'CLAIMED',
      },
      now,
    );
    expect(claim).toEqual({ claim: true, nextGeneration: 5 });
    expect(reclaimAction(true, true)).toBe('RECONCILE_EXISTING');
    const existing: IssuedEffect[] = [
      { effectId: 'srv-eff-1', node: 'payment.initiate' },
    ];
    expect(
      effectsToIssueOnRetry(
        { kind: 'ZERO_OR_ONE', node: 'payment.initiate' },
        existing,
        ['payment.initiate'],
      ),
    ).toEqual([]);
    expect(completionWon(0)).toBe(false);
  });
});
