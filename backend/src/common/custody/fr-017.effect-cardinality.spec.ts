import {
  EffectCardinality,
  admitEffects,
  effectsToIssueOnRetry,
} from './effect-cardinality.policy';

describe('FR-017 declared effect cardinality', () => {
  const none: EffectCardinality = { kind: 'NONE' };
  const one: EffectCardinality = {
    kind: 'ZERO_OR_ONE',
    node: 'payment.initiate',
  };
  const graph: EffectCardinality = {
    kind: 'BOUNDED_GRAPH',
    nodes: ['sms.send', 'email.send'],
    maxPerNode: 2,
  };

  it('NONE admits no effect', () => {
    expect(admitEffects(none, [], [])).toEqual({ ok: true, effects: [] });
    expect(admitEffects(none, [], [{ effectId: 'e1', node: 'x' }])).toEqual({
      ok: false,
      reason: 'EFFECT_NOT_DECLARED',
    });
  });

  it('ZERO_OR_ONE admits at most one effect on its node', () => {
    const first = { effectId: 'e1', node: 'payment.initiate' };
    expect(admitEffects(one, [], [first]).ok).toBe(true);
    expect(
      admitEffects(
        one,
        [first],
        [{ effectId: 'e2', node: 'payment.initiate' }],
      ),
    ).toEqual({
      ok: false,
      reason: 'CARDINALITY_EXCEEDED',
    });
  });

  it('rejects an attempted extra (undeclared) graph node', () => {
    expect(
      admitEffects(graph, [], [{ effectId: 'e1', node: 'push.send' }]),
    ).toEqual({
      ok: false,
      reason: 'NODE_NOT_DECLARED',
    });
  });

  it('rejects reuse of a server effect id', () => {
    const e = { effectId: 'e1', node: 'sms.send' };
    expect(
      admitEffects(graph, [e], [{ effectId: 'e1', node: 'email.send' }]),
    ).toEqual({
      ok: false,
      reason: 'EFFECT_ID_REUSED',
    });
  });

  it('bounded fan-out stops at the per-node bound', () => {
    const existing = [
      { effectId: 'e1', node: 'sms.send' },
      { effectId: 'e2', node: 'sms.send' },
    ];
    expect(
      admitEffects(graph, existing, [{ effectId: 'e3', node: 'sms.send' }]).ok,
    ).toBe(false);
  });

  it('a retry of a completed ZERO_OR_ONE intent issues nothing new', () => {
    const existing = [{ effectId: 'e1', node: 'payment.initiate' }];
    expect(effectsToIssueOnRetry(one, existing, ['payment.initiate'])).toEqual(
      [],
    );
  });

  it('a retry after partial fan-out issues only the missing declared nodes', () => {
    const existing = [{ effectId: 'e1', node: 'sms.send' }];
    expect(
      effectsToIssueOnRetry(graph, existing, [
        'sms.send',
        'email.send',
        'push.send',
      ]),
    ).toEqual(['sms.send', 'email.send']);
  });
});
