import { FixtureProvider } from './provider-operation-fixture-provider';
import { NoLiveProviderAdapter } from '../../finance/provider-operation-adapter';
import type { ProviderDispatchRequest } from '../../finance/provider-operation-adapter';

const req = (
  operation: ProviderDispatchRequest['operation'],
): ProviderDispatchRequest => ({
  operation,
  effectId: `effect-${operation}`,
  provider: 'fixture',
  accountRef: 'acct-1',
  environment: 'SANDBOX',
  country: 'KE',
  amountMinor: operation === 'TOKENIZE' ? null : '1000',
  currency: operation === 'TOKENIZE' ? null : 'KES',
  counterpartyRef: 'payer-1',
});

describe('FR-010 FixtureProvider records the four operations and makes no real provider call', () => {
  it('FR-010 records every dispatch and query per operation and follows its script', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch' as never);
    const fixture = new FixtureProvider({
      PAYOUT: 'FAILED',
      PROMPT: 'TIMEOUT_AFTER_SEND',
    });
    for (const op of ['MANDATE', 'PAYOUT', 'PROMPT', 'TOKENIZE'] as const) {
      await fixture.dispatch(req(op));
    }
    expect(fixture.dispatchCount()).toBe(4);
    expect(fixture.dispatchCount('PAYOUT')).toBe(1);
    expect((await fixture.dispatch(req('PAYOUT'))).outcome).toBe('FAILED');
    expect((await fixture.dispatch(req('PROMPT'))).outcome).toBe(
      'TIMEOUT_AFTER_SEND',
    );
    const token = await fixture.dispatch(req('TOKENIZE'));
    expect(token.providerToken).toMatch(/^fixture-tok-/);
    fixture.setQueryOutcome('SUCCEEDED');
    expect((await fixture.query(req('PROMPT'))).outcome).toBe('SUCCEEDED');
    expect(fixture.calls.filter((c) => c.kind === 'query')).toHaveLength(1);
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('FR-010 the production binding sends nothing to any provider', async () => {
    const adapter = new NoLiveProviderAdapter();
    expect((await adapter.dispatch()).outcome).toBe('NOT_SENT');
    expect((await adapter.query()).outcome).toBe('NOT_SENT');
  });
});
