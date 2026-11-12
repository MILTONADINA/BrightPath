import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
  ProviderOperationAdapter,
} from '../../finance/provider-operation-adapter';

/**
 * FR-010 FixtureProvider (test only): an isolated, approved provider double.
 * It records every dispatch and query for the four operations, makes no
 * network call and touches no real account. A scripted outcome per operation
 * lets a test simulate acceptance, failure, a lost post-send response or
 * throttling; the recorded calls are the evidence that a denied operation
 * reached the provider zero times (SC-002) and a retried one exactly once
 * (SC-003).
 */
export type FixtureScript = Partial<
  Record<ProviderDispatchRequest['operation'], ProviderDispatchResult['outcome']>
>;

export interface FixtureCall {
  readonly kind: 'dispatch' | 'query';
  readonly request: ProviderDispatchRequest;
}

export class FixtureProvider implements ProviderOperationAdapter {
  readonly calls: FixtureCall[] = [];
  private queryOutcome: ProviderDispatchResult['outcome'] = 'SUCCEEDED';

  constructor(
    private script: FixtureScript = {},
    private readonly reported: {
      accountRef?: string;
      currency?: string | null;
    } = {},
  ) {}

  setScript(script: FixtureScript): void {
    this.script = script;
  }

  setQueryOutcome(outcome: ProviderDispatchResult['outcome']): void {
    this.queryOutcome = outcome;
  }

  dispatchCount(operation?: ProviderDispatchRequest['operation']): number {
    return this.calls.filter(
      (c) =>
        c.kind === 'dispatch' &&
        (operation === undefined || c.request.operation === operation),
    ).length;
  }

  dispatch(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    this.calls.push({ kind: 'dispatch', request });
    return Promise.resolve(
      this.result(request, this.script[request.operation] ?? 'ACCEPTED'),
    );
  }

  query(request: ProviderDispatchRequest): Promise<ProviderDispatchResult> {
    this.calls.push({ kind: 'query', request });
    return Promise.resolve(this.result(request, this.queryOutcome));
  }

  private result(
    request: ProviderDispatchRequest,
    outcome: ProviderDispatchResult['outcome'],
  ): ProviderDispatchResult {
    const sent = outcome !== 'NOT_SENT' && outcome !== 'THROTTLED';
    const tokenize = request.operation === 'TOKENIZE' && sent;
    return {
      outcome,
      providerRef: sent ? `fixture-ref-${request.effectId}` : null,
      accountRef: this.reported.accountRef ?? request.accountRef,
      currency:
        this.reported.currency === undefined
          ? request.currency
          : this.reported.currency,
      hostedEntryRef: tokenize ? `fixture-hosted-${request.effectId}` : null,
      providerToken: tokenize ? `fixture-tok-${request.effectId}` : null,
      cardBrand: tokenize ? 'Fixture' : null,
      cardLast4: tokenize ? '4242' : null,
    };
  }
}
