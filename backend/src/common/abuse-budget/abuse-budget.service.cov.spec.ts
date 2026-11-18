import { ProductionSignalService } from '../../audit/production-signal.service';
import { AbuseBudgetService } from './abuse-budget.service';
import { ABUSE_BUDGET_CONFIG } from './abuse-budget.config';

function svc(prisma: unknown) {
  return new AbuseBudgetService(
    prisma as never,
    new ProductionSignalService(),
    ABUSE_BUDGET_CONFIG,
  );
}

describe('AbuseBudgetService coverage gaps', () => {
  it('allows operations without a configured budget and never touches the store', async () => {
    const $transaction = jest.fn();
    const verdict = await svc({ $transaction }).reserve({
      operation: 'unknown.operation',
      origin: '198.51.100.1',
    });
    expect(verdict.allowed).toBe(true);
    expect(verdict.suppressAmplification).toBe(false);
    expect($transaction).not.toHaveBeenCalled();
  });

  it('denies a single request whose cost exceeds the dimension limit without querying', async () => {
    const $queryRaw = jest.fn();
    const prisma = {
      $transaction: (fn: (tx: unknown) => Promise<unknown>) =>
        fn({ $queryRaw }),
    };
    const verdict = await svc(prisma).reserve({
      operation: 'ops.evidence.read',
      origin: '198.51.100.1',
      principalId: 'p1',
      tenantId: null,
      cost: 100000,
    });
    expect(verdict.allowed).toBe(false);
    expect(verdict.deniedDimension).toBe('principal');
    expect($queryRaw).not.toHaveBeenCalled();
  });

  it('resets the degraded fallback map once it reaches its size cap', async () => {
    const prisma = {
      $transaction: () => Promise.reject(new Error('store down')),
    };
    const service = svc(prisma);
    const now = 1_800_000_000_000;
    for (let i = 0; i < 10_001; i++) {
      await service.reserve(
        { operation: 'provider.callback', origin: `o-${i}` },
        now,
      );
    }
    const again = await service.reserve(
      { operation: 'provider.callback', origin: 'o-0' },
      now,
    );
    expect(again.allowed).toBe(true);
  });
});
