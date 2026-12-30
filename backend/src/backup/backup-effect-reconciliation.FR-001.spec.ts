import { classifyRetry } from '../common/graph-security-operations-incidents-policy-helper';
import {
  reconcileAfterRestore,
  type ProviderEffectLookup,
} from './backup-effect-reconciliation.helper';

const snapshotAt = new Date('2026-11-10T08:00:00.000Z');
const effects = [
  {
    operationId: 'finance.mobile_money.collect',
    idempotencyKey: 'k-after',
    committedAt: new Date('2026-11-10T09:00:00.000Z'),
    localState: 'COMMITTED' as const,
  },
  {
    operationId: 'finance.mobile_money.collect',
    idempotencyKey: 'k-before',
    committedAt: new Date('2026-11-10T07:00:00.000Z'),
    localState: 'COMMITTED' as const,
  },
];

describe('FR-001 retries are declared per operation and possibly-completed effects are reconciled, never repeated', () => {
  it('FR-001 a timeout on a non-idempotent external effect is INDETERMINATE and an undeclared operation is never retried', () => {
    const declaration = {
      operationId: 'finance.mobile_money.collect',
      effectClass: 'NON_IDEMPOTENT_EXTERNAL' as const,
      maxAttempts: 3,
      timeoutMs: 5000,
      circuit: { failureThreshold: 3, openMs: 30000 },
      disabled: false,
    };
    expect(
      classifyRetry({
        declaration,
        attempt: 1,
        lastOutcome: 'TIMEOUT',
        circuitOpen: false,
      }).decision,
    ).toBe('MARK_INDETERMINATE');
    expect(
      classifyRetry({
        declaration,
        attempt: 1,
        lastOutcome: 'TRANSIENT_ERROR',
        circuitOpen: false,
      }).decision,
    ).toBe('DO_NOT_RETRY');
    expect(
      classifyRetry({
        declaration,
        attempt: 1,
        lastOutcome: 'REJECTED_BEFORE_SEND',
        circuitOpen: false,
      }).decision,
    ).toBe('RETRY');
    expect(
      classifyRetry({
        declaration,
        attempt: 1,
        lastOutcome: 'REJECTED_BEFORE_SEND',
        circuitOpen: true,
      }).decision,
    ).toBe('DO_NOT_RETRY');
    expect(
      classifyRetry({
        declaration: { ...declaration, disabled: true },
        attempt: 1,
        lastOutcome: 'REJECTED_BEFORE_SEND',
        circuitOpen: false,
      }).decision,
    ).toBe('DISABLED');
    expect(
      classifyRetry({
        declaration: undefined,
        attempt: 1,
        lastOutcome: 'TRANSIENT_ERROR',
        circuitOpen: false,
      }).decision,
    ).toBe('UNDECLARED');
  });

  it('FR-001 effects restored over are matched by their original key through the lookup port and never re-sent', async () => {
    const calls: string[][] = [];
    const lookup: ProviderEffectLookup = {
      findByIdempotencyKeys: async (_tenant, keys) => {
        calls.push([...keys]);
        return [
          {
            idempotencyKey: 'k-after',
            providerReference: 'prov-1',
            status: 'SUCCEEDED',
          },
        ];
      },
    };
    const out = await reconcileAfterRestore(
      'tenant-1',
      snapshotAt,
      effects,
      lookup,
    );
    expect(calls).toEqual([['k-after']]);
    expect(out).toMatchObject({ restoredOver: 1, reissued: 0 });
    expect(out.results).toEqual([
      expect.objectContaining({
        idempotencyKey: 'k-after',
        state: 'RECONCILED',
        action: 'MATCHED',
        providerReference: 'prov-1',
        reissue: false,
      }),
    ]);
  });

  it('FR-001 with no provider adapter configured the effects stay INDETERMINATE awaiting the provider', async () => {
    const out = await reconcileAfterRestore(
      'tenant-1',
      snapshotAt,
      effects,
      null,
    );
    expect(out.results).toEqual([
      expect.objectContaining({
        state: 'INDETERMINATE',
        action: 'AWAIT_PROVIDER',
        reissue: false,
      }),
    ]);
  });
});
