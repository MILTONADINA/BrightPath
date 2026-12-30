import type {
  ProviderDispatchRequest,
  ProviderDispatchResult,
  ProviderOperationAdapter,
} from '../../finance/provider-operation-adapter';
import type {
  MandateEntitlementChecker,
  MandateEntitlementStatus,
  PayoutEntitlementReserver,
  PayoutEntitlementVerdict,
} from '../../finance/provider-operation-reservation.helper';
import type { ProviderEntitlementPorts } from '../../finance/provider-operation-dispatch.helper';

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
  Record<
    ProviderDispatchRequest['operation'],
    ProviderDispatchResult['outcome']
  >
>;

export interface FixtureCall {
  readonly kind: 'dispatch' | 'query';
  readonly request: ProviderDispatchRequest;
}

export class FixtureProvider implements ProviderOperationAdapter {
  readonly calls: FixtureCall[] = [];
  private queryOutcome: ProviderDispatchResult['outcome'] = 'SUCCEEDED';
  private observer: ((request: ProviderDispatchRequest) => void) | null = null;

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

  /** Called synchronously at the moment of each dispatch (ordering evidence). */
  observeDispatch(observer: (request: ProviderDispatchRequest) => void): void {
    this.observer = observer;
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
    this.observer?.(request);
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

/** Fixture provider that also confirms mandate revocations (records each). */
export class RevocableFixtureProvider extends FixtureProvider {
  readonly revokes: ProviderDispatchRequest[] = [];
  revokeOutcome: ProviderDispatchResult['outcome'] = 'SUCCEEDED';

  revokeMandate(
    request: ProviderDispatchRequest,
  ): Promise<ProviderDispatchResult> {
    this.revokes.push(request);
    return Promise.resolve({
      outcome: this.revokeOutcome,
      providerRef: `fixture-revoke-${request.effectId}`,
      accountRef: request.accountRef,
      currency: request.currency,
    });
  }
}

/**
 * FR-014 test-only payout entitlement: approves with a deterministic ref, or
 * denies when `deny` is set. Production binds the fail-closed reserver.
 */
export class FixturePayoutEntitlementReserver implements PayoutEntitlementReserver {
  readonly reserved: string[] = [];
  deny = false;

  reserve(
    _tx: unknown,
    intent: { id: string },
  ): Promise<PayoutEntitlementVerdict> {
    if (this.deny)
      return Promise.resolve({
        outcome: 'deny',
        reason: 'payout_entitlement_denied',
      });
    this.reserved.push(intent.id);
    return Promise.resolve({
      outcome: 'reserved',
      entitlementRef: `fixture-payout-entitlement-${intent.id}`,
    });
  }
}

/** FR-014 test-only school mandate entitlement with a settable status. */
export class FixtureMandateEntitlementChecker implements MandateEntitlementChecker {
  status: MandateEntitlementStatus = { status: 'current' };
  checks = 0;

  check(): Promise<MandateEntitlementStatus> {
    this.checks += 1;
    return Promise.resolve(this.status);
  }
}

/** Approving entitlement ports for fixtures whose subject is not FR-014. */
export function approvingFixtureEntitlements(): ProviderEntitlementPorts & {
  payout: FixturePayoutEntitlementReserver;
  mandate: FixtureMandateEntitlementChecker;
} {
  return {
    payout: new FixturePayoutEntitlementReserver(),
    mandate: new FixtureMandateEntitlementChecker(),
  };
}
