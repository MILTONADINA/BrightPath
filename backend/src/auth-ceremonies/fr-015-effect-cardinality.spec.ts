import { ErrorCode } from '../common/errors/error-codes';
import {
  CEREMONY_EFFECT_CARDINALITY,
  claimEffect,
  effectDigest,
  type EffectKey,
} from './ceremony-effect.helper';

// FR-015 (INV-CONC-002/008/022/023): one-use success replays only its exact
// operation; every mutating operation declares ZERO_OR_ONE bound to operation,
// actor/scope, intent_id and effect digest.

function ledger() {
  const rows = new Map<string, { digest: string; result: string | null }>();
  return {
    $queryRaw: async (sql: {
      strings?: readonly string[];
      values?: unknown[];
    }) => {
      const text = (sql.strings ?? []).join('?');
      const v = sql.values ?? [];
      const k = `${v[0]}|${v[1]}|${v[2]}|${v[3]}`;
      if (text.includes('INSERT')) {
        if (rows.has(k)) return [];
        rows.set(k, { digest: String(v[4]), result: null });
        return [{ id: 'e1' }];
      }
      const r = rows.get(k);
      return r ? [{ effect_digest: r.digest, result_ref: r.result }] : [];
    },
  };
}

const base: EffectKey = {
  operation: 'auth.identities.link',
  actorId: '00000000-0000-4000-8000-000000000015',
  scope: 'tenant-1',
  intentId: 'intent-015-0001',
  digest: effectDigest({ provider: 'oidc', providerSubject: 's1' }),
};

describe('FR-015 ZERO_OR_ONE effect cardinality', () => {
  it('declares ZERO_OR_ONE for every feature-05 mutating operation', () => {
    expect(
      Object.values(CEREMONY_EFFECT_CARDINALITY).every(
        (c) => c === 'ZERO_OR_ONE',
      ),
    ).toBe(true);
    expect(Object.keys(CEREMONY_EFFECT_CARDINALITY)).toEqual(
      expect.arrayContaining([
        'auth.recovery.complete',
        'auth.mfa.remove',
        'applications.submit',
      ]),
    );
  });

  it('first claim wins; the same digest replays; a different digest is refused', async () => {
    const tx = ledger();
    await expect(claimEffect(tx as never, base)).resolves.toEqual({
      kind: 'first',
    });
    await expect(claimEffect(tx as never, base)).resolves.toMatchObject({
      kind: 'replay',
    });
    await expect(
      claimEffect(tx as never, {
        ...base,
        digest: effectDigest({ provider: 'oidc', providerSubject: 's2' }),
      }),
    ).rejects.toMatchObject({
      response: {
        code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      },
    });
  });

  it('binds the slot to actor and scope: another actor gets its own slot', async () => {
    const tx = ledger();
    await claimEffect(tx as never, base);
    await expect(
      claimEffect(tx as never, {
        ...base,
        actorId: '00000000-0000-4000-8000-000000000016',
      }),
    ).resolves.toEqual({ kind: 'first' });
  });

  it('digest is order-independent and ignores undefined fields', () => {
    expect(effectDigest({ a: 1, b: [1, 2], c: undefined })).toBe(
      effectDigest({ b: [1, 2], a: 1 }),
    );
    expect(effectDigest({ a: 1 })).not.toBe(effectDigest({ a: 2 }));
  });
});
