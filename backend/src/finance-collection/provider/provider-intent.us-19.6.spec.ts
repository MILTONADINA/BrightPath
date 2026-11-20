import type { ProviderInitiationOutcome } from './provider-adapter.interface';
import {
  ACTOR,
  harness,
  intentDto,
  OPERATION,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

/**
 * US-19.6: initiate a provider payment exactly zero-or-once.
 * Independent test: drop the initiation response after the provider accepts;
 * the operation stays indeterminate with its reservation and no second
 * charge until authoritative evidence arrives.
 */
describe('US-19.6 initiate a provider payment exactly zero-or-once', () => {
  it('a dropped response after provider acceptance stays indeterminate; retries never charge again', async () => {
    let accepted = 0;
    const h = harness({
      script: () => {
        accepted += 1; // the provider accepted the charge...
        return Promise.reject(new Error('response lost')); // ...but the answer never arrived
      },
    });
    const dto = intentDto();
    const first = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000040',
      dto,
    );
    expect(first.state).toBe('indeterminate');
    expect(first.reserved_amount).toBe('1500.00');
    for (let i = 0; i < 3; i += 1) {
      const retry = await h.intents.initiate(
        TENANT,
        h.scope,
        ACTOR,
        'key-00000040',
        dto,
      );
      expect(retry.effect_id).toBe(first.effect_id);
      expect(retry.state).toBe('indeterminate');
    }
    expect(accepted).toBe(1);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('a new intent for the same obligation cannot charge while the first is indeterminate', async () => {
    const h = harness({ script: () => Promise.reject(new Error('timeout')) });
    await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000041',
      intentDto(),
    );
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000042', intentDto()),
    ).rejects.toThrow();
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('an authentic callback before the initiation response settles the original intent once', async () => {
    const ctx = {} as { h: ReturnType<typeof harness> };
    const h = (ctx.h = harness({
      script: async (req): Promise<ProviderInitiationOutcome> => {
        const cb = signedCallback(successEvent(req.effect_id));
        await ctx.h.callbacks.receive(OPERATION, cb.raw, cb.headers);
        await ctx.h.callbacks.receive(OPERATION, cb.raw, cb.headers); // provider retry
        return { kind: 'accepted', provider_reference: 'prov-ref-1' };
      },
    }));
    const dto = intentDto();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000043',
      dto,
    );
    expect(res.state).toBe('settled');
    expect(h.db.provider_settlements.rows).toHaveLength(1);
    const again = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000043',
      dto,
    );
    expect(again.effect_id).toBe(res.effect_id);
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });

  it('initiation alone never yields a settled state or a settlement fact', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000044',
      intentDto(),
    );
    expect(['reserved', 'indeterminate']).toContain(res.state);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });

  it('after revocation a retry of an indeterminate intent never re-contacts the provider', async () => {
    const h = harness({ script: () => Promise.reject(new Error('timeout')) });
    const dto = intentDto();
    await h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000045', dto);
    (h.capability.organizationsWith as jest.Mock).mockResolvedValue([]);
    const retry = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000045',
      dto,
    );
    expect(retry.state).toBe('indeterminate');
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
  });
});

describe('BP-PAYMENT-INITIATE-001 US-19.6 initiate a provider payment exactly zero-or-once', () => {
  it('BP-PAYMENT-INITIATE-001 US-19.6 a proven no-effect failure releases the reservation for one new intent while its own retry never charges, and a held reservation blocks a second charge', async () => {
    let call = 0;
    const h = harness({
      script: () => {
        call += 1;
        return Promise.resolve<ProviderInitiationOutcome>(
          call === 1
            ? { kind: 'rejected_no_effect' }
            : { kind: 'accepted', provider_reference: 'prov-ref-2' },
        );
      },
    });
    const dtoA = intentDto();
    const failed = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000050',
      dtoA,
    );
    expect(failed.state).toBe('failed');
    // The same intent retried is the one stored fact: no second provider call.
    const retry = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000050',
      dtoA,
    );
    expect(retry.effect_id).toBe(failed.effect_id);
    expect(retry.state).toBe('failed');
    expect(h.initiateSpy).toHaveBeenCalledTimes(1);
    // A different intent now holds the full headroom once.
    const next = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000051',
      intentDto(),
    );
    expect(next.effect_id).not.toBe(failed.effect_id);
    expect(next.reserved_amount).toBe('1500.00');
    expect(h.initiateSpy).toHaveBeenCalledTimes(2);
    // While it holds the reservation a third intent cannot charge.
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000052', intentDto()),
    ).rejects.toThrow();
    expect(h.initiateSpy).toHaveBeenCalledTimes(2);
    expect(h.db.provider_settlements.rows).toHaveLength(0);
  });
});
