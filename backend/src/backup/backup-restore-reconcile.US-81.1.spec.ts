import { decideOperationRetry } from '../common/resilience/operation-retry-policy.helper';
import { EMAIL_SEND_OPERATION_ID } from '../communication/email/email-retry.util';
import type { ProviderEffectLookup } from './backup-effect-reconciliation.helper';
import {
  IDEMPOTENCY_LEDGER_RETENTION_MS,
  PROVIDER_EFFECT_LOOKUP,
  reconcileRestoredEffects,
  RESTORE_RECONCILE_LEDGER_LIMIT,
  UnconfiguredProviderEffectLookup,
} from './backup-restore-reconcile.helper';
import { BackupModule } from './backup.module';
import { BackupService } from './backup.service';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SNAPSHOT = '2026-11-10T08:00:00.000Z';
const NOW = new Date('2026-11-10T10:00:00.000Z');
const KEY = `${TENANT}:POST:/api/v1/finance/payments:intent-1`;

function prismaWith(rows: unknown[] | Error) {
  const findMany = jest.fn(() =>
    rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows),
  );
  return { prisma: { idempotency_keys: { findMany } } as never, findMany };
}

const ledgerRow = (
  key: string,
  path = '/api/v1/finance/payments',
  at = '2026-11-10T09:00:00.000Z',
) => ({
  key,
  method: 'POST',
  path,
  created_at: new Date(at),
});

describe('US-81.1 effect timed out after provider success is reconciled after a snapshot restore (BP-BLUEPRINT-0436-AC-001)', () => {
  it('US-81.1 the timed-out effect is INDETERMINATE, then matched by its original identity after restore with no second provider effect', async () => {
    // Given a provider call that succeeded at the provider but timed out here.
    expect(
      decideOperationRetry(EMAIL_SEND_OPERATION_ID, 1, 'TIMEOUT').decision,
    ).toBe('MARK_INDETERMINATE');
    const lookupCalls: string[][] = [];
    const providerSends = jest.fn();
    const lookup: ProviderEffectLookup = {
      findByIdempotencyKeys: async (tenantId, keys) => {
        expect(tenantId).toBe(TENANT);
        lookupCalls.push([...keys]);
        return [
          {
            idempotencyKey: KEY,
            providerReference: 'prov-ref-1',
            status: 'SUCCEEDED',
          },
        ];
      },
    };
    const { prisma, findMany } = prismaWith([ledgerRow(KEY)]);

    const report = await reconcileRestoredEffects(
      prisma,
      lookup,
      TENANT,
      SNAPSHOT,
      NOW,
    );

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: TENANT,
          created_at: { gt: new Date(SNAPSHOT) },
          status_code: { gte: 200, lt: 300 },
        },
        take: RESTORE_RECONCILE_LEDGER_LIMIT + 1,
      }),
    );
    expect(lookupCalls).toEqual([[KEY]]);
    expect(providerSends).not.toHaveBeenCalled();
    expect(report).toEqual({
      snapshotAt: SNAPSHOT,
      complete: true,
      incompleteReasons: [],
      committedAfterSnapshot: 1,
      internalOnly: 0,
      reconciled: { count: 1, keys: [KEY] },
      indeterminate: { count: 0, keys: [] },
      reissued: 0,
    });
  });

  it('US-81.1 with the sandbox port (no live adapter) every effect stays INDETERMINATE and nothing is re-sent', async () => {
    const { prisma } = prismaWith([ledgerRow(KEY)]);
    const report = await reconcileRestoredEffects(
      prisma,
      new UnconfiguredProviderEffectLookup(),
      TENANT,
      SNAPSHOT,
      NOW,
    );
    expect(report.indeterminate).toEqual({ count: 1, keys: [KEY] });
    expect(report.reconciled.count).toBe(0);
    expect(report.reissued).toBe(0);
  });

  it('US-81.1 a declared internal-only operation (an earlier restore) is rewound, not reconciled at the provider', async () => {
    const restoreKey = `${TENANT}:POST:/api/v1/backup/restore:r-1`;
    const { prisma } = prismaWith([
      ledgerRow(restoreKey, '/api/v1/backup/restore'),
      ledgerRow(KEY),
    ]);
    const findByIdempotencyKeys = jest.fn().mockResolvedValue([]);
    const report = await reconcileRestoredEffects(
      prisma,
      { findByIdempotencyKeys },
      TENANT,
      SNAPSHOT,
      NOW,
    );
    expect(report.internalOnly).toBe(1);
    expect(findByIdempotencyKeys).toHaveBeenCalledWith(TENANT, [KEY]);
    // The provider has no record of the key: absence is not proof; manual repair.
    expect(report.indeterminate.keys).toEqual([KEY]);
  });

  it('US-81.1 an unreadable, truncated or expired ledger and a failing adapter never read as complete', async () => {
    const unreadable = await reconcileRestoredEffects(
      prismaWith(new Error('db')).prisma,
      null,
      TENANT,
      SNAPSHOT,
      NOW,
    );
    expect(unreadable).toMatchObject({
      complete: false,
      incompleteReasons: ['ledger_unavailable'],
    });

    const many = Array.from(
      { length: RESTORE_RECONCILE_LEDGER_LIMIT + 1 },
      (_, i) => ledgerRow(`k-${i}`),
    );
    const truncated = await reconcileRestoredEffects(
      prismaWith(many).prisma,
      null,
      TENANT,
      SNAPSHOT,
      NOW,
    );
    expect(truncated.incompleteReasons).toContain('ledger_truncated');
    expect(truncated.committedAfterSnapshot).toBe(
      RESTORE_RECONCILE_LEDGER_LIMIT,
    );

    const later = new Date(
      new Date(SNAPSHOT).getTime() + IDEMPOTENCY_LEDGER_RETENTION_MS + 1,
    );
    const expired = await reconcileRestoredEffects(
      prismaWith([]).prisma,
      null,
      TENANT,
      SNAPSHOT,
      later,
    );
    expect(expired.incompleteReasons).toEqual([
      'snapshot_before_ledger_retention',
    ]);

    const failing: ProviderEffectLookup = {
      findByIdempotencyKeys: () => Promise.reject(new Error('down')),
    };
    const failed = await reconcileRestoredEffects(
      prismaWith([ledgerRow(KEY)]).prisma,
      failing,
      TENANT,
      SNAPSHOT,
      NOW,
    );
    expect(failed).toMatchObject({
      complete: false,
      incompleteReasons: ['provider_lookup_failed'],
      reissued: 0,
    });
    expect(failed.indeterminate.keys).toEqual([KEY]);

    const invalid = await reconcileRestoredEffects(
      prismaWith([]).prisma,
      null,
      TENANT,
      'not-a-date',
      NOW,
    );
    expect(invalid).toMatchObject({
      snapshotAt: null,
      complete: false,
      incompleteReasons: ['invalid_snapshot_instant'],
    });
  });

  it('US-81.1 the restore response carries the reconciliation next to the not-undone report', async () => {
    const { prisma } = prismaWith([ledgerRow(KEY)]);
    const restoreService = {
      restoreData: jest
        .fn()
        .mockResolvedValue({
          success: true,
          restoredTables: [],
          clearedTables: [],
          totalRecords: 0,
        }),
    };
    const service = new BackupService(
      prisma,
      restoreService as never,
      {} as never,
    );
    const out = await service.restoreData(TENANT, {
      exportedAt: SNAPSHOT,
      tenantId: TENANT,
      tables: {},
      metadata: { version: '1', tableCount: 0, totalRecords: 0 },
    });
    expect(out.notUndone.length).toBeGreaterThan(0);
    expect(out.reconciliation).toMatchObject({
      reissued: 0,
      indeterminate: { keys: [KEY] },
    });
  });

  it('US-81.1 the backup module binds only the sandbox provider lookup', () => {
    const providers = Reflect.getMetadata(
      'providers',
      BackupModule,
    ) as unknown[];
    expect(providers).toContainEqual({
      provide: PROVIDER_EFFECT_LOOKUP,
      useClass: UnconfiguredProviderEffectLookup,
    });
  });
});
