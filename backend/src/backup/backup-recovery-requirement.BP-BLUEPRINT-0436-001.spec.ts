import { Test } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import {
  RECOVERY_CLASSES,
  evaluateRecoveryRehearsal,
  type RecoveryRehearsalReceipt,
} from '../common/graph-security-operations-incidents-policy-helper';
import { OPERATION_RETRY_POLICY_CATALOGUE } from '../common/resilience/operation-retry-policy.catalogue';
import {
  decideOperationRetry,
  isInternalOnlyOperation,
  resolveOperationForRoute,
} from '../common/resilience/operation-retry-policy.helper';
import { PrismaService } from '../prisma/prisma.service';
import { reconcileAfterRestore } from './backup-effect-reconciliation.helper';
import { BackupRestoreService } from './backup-restore.service';
import { describeRestoreNotUndone } from './backup-restore-hardening.helper';
import { CASCADE_DESCENDANTS } from './backup-restore-guard.helper';
import type { BackupExportResult } from './backup.service';

const T0 = new Date('2026-11-10T08:00:00.000Z');
const receipt = (
  over: Partial<RecoveryRehearsalReceipt> = {},
): RecoveryRehearsalReceipt => ({
  artifactDigest: 'sha256:abc',
  recoveryClass: 'BACKUP_RESTORE',
  scenario: 'restore prior snapshot in staging',
  failureAt: T0,
  lastRecoverablePointAt: new Date(T0.getTime() - 3600_000),
  serviceRestoredAt: new Date(T0.getTime() + 1800_000),
  recordedAt: T0,
  effectsReconciled: 2,
  effectsReissued: 0,
  evidenceRef: 'ev-1',
  realArtifact: true,
  signalRef: 'sig-1',
  runbookRef: 'rb-1',
  ...over,
});
const ctx = (now: Date, heartbeatAt: Date | null) => ({
  artifactDigest: 'sha256:abc',
  now,
  heartbeatAt,
});
const targets = { rtoSeconds: 4 * 3600, rpoSeconds: 24 * 3600 };

describe('BP-BLUEPRINT-0436-001 FR-001 retry is declared per operation and a possibly-completed effect is reconciled', () => {
  it('BP-BLUEPRINT-0436-001 FR-001 the catalogue declares email as non-idempotent so a timeout is INDETERMINATE and never retried', () => {
    expect(
      decideOperationRetry('communication.email.send', 1, 'TIMEOUT').decision,
    ).toBe('MARK_INDETERMINATE');
    expect(
      decideOperationRetry('communication.email.send', 1, 'TRANSIENT_ERROR')
        .decision,
    ).toBe('DO_NOT_RETRY');
    expect(
      decideOperationRetry(
        'communication.email.send',
        1,
        'REJECTED_BEFORE_SEND',
      ).decision,
    ).toBe('RETRY');
    expect(
      decideOperationRetry(
        'communication.email.send',
        3,
        'REJECTED_BEFORE_SEND',
      ).reason,
    ).toBe('attempts_exhausted');
    expect(
      decideOperationRetry('communication.email.send', 1, 'PROVIDER_ACCEPTED')
        .reason,
    ).toBe('completed');
  });

  it('BP-BLUEPRINT-0436-001 FR-001 an operation with no declaration is never retried and the destructive restore gets one attempt', () => {
    expect(
      decideOperationRetry('undeclared.op', 1, 'REJECTED_BEFORE_SEND').decision,
    ).toBe('UNDECLARED');
    expect(
      decideOperationRetry('backup.tenant.restore', 1, 'REJECTED_BEFORE_SEND')
        .decision,
    ).toBe('DO_NOT_RETRY');
    const mapped = resolveOperationForRoute(
      'post',
      '/api/v1/backup/restore?x=1',
    );
    expect(mapped?.operationId).toBe('backup.tenant.restore');
    expect(isInternalOnlyOperation(mapped)).toBe(true);
    expect(
      isInternalOnlyOperation(resolveOperationForRoute('POST', '/unmapped')),
    ).toBe(false);
    for (const entry of OPERATION_RETRY_POLICY_CATALOGUE)
      expect(entry.maxAttempts).toBeGreaterThanOrEqual(1);
  });

  it('BP-BLUEPRINT-0436-001 FR-001 after a snapshot restore only effects committed later are looked up by their original key and none is re-issued', async () => {
    const seen: string[][] = [];
    const out = await reconcileAfterRestore(
      'tenant-1',
      T0,
      [
        {
          operationId: 'communication.email.send',
          idempotencyKey: 'k-late',
          committedAt: new Date(T0.getTime() + 1000),
          localState: 'COMMITTED',
        },
        {
          operationId: 'communication.email.send',
          idempotencyKey: 'k-early',
          committedAt: new Date(T0.getTime() - 1000),
          localState: 'COMMITTED',
        },
      ],
      {
        findByIdempotencyKeys: async (_t, keys) => {
          seen.push([...keys]);
          return [
            {
              idempotencyKey: 'k-late',
              providerReference: 'p-1',
              status: 'SUCCEEDED',
            },
            {
              idempotencyKey: 'other-key',
              providerReference: 'p-2',
              status: 'SUCCEEDED',
            },
          ];
        },
      },
    );
    expect(seen).toEqual([['k-late']]);
    expect(out.reissued).toBe(0);
    expect(out.results).toHaveLength(1);
    expect(out.results[0]).toMatchObject({
      state: 'RECONCILED',
      providerReference: 'p-1',
      reissue: false,
    });
  });

  it('BP-BLUEPRINT-0436-001 FR-001 a provider outage leaves the effect INDETERMINATE awaiting the provider rather than re-sent', async () => {
    const out = await reconcileAfterRestore(
      'tenant-1',
      T0,
      [
        {
          operationId: 'communication.email.send',
          idempotencyKey: 'k',
          committedAt: new Date(T0.getTime() + 1),
          localState: 'COMMITTED',
        },
      ],
      { findByIdempotencyKeys: async () => null },
    );
    expect(out.results[0]).toMatchObject({
      state: 'INDETERMINATE',
      action: 'AWAIT_PROVIDER',
      reissue: false,
    });
  });
});

describe('BP-BLUEPRINT-0436-001 FR-002 recovery classes carry measured RTO and RPO bound to the exact artifact', () => {
  it('BP-BLUEPRINT-0436-001 FR-002 a complete real-artifact receipt is measured, MET and claimable only while the heartbeat is green', () => {
    const now = new Date(T0.getTime() + 86_400_000);
    const ok = evaluateRecoveryRehearsal(
      receipt(),
      targets,
      ctx(now, new Date(now.getTime() - 3600_000)),
    );
    expect(ok).toMatchObject({
      verdict: 'MET',
      measuredRtoSeconds: 1800,
      measuredRpoSeconds: 3600,
      claimableRtoSeconds: 2700,
      claimable: true,
    });
    const red = evaluateRecoveryRehearsal(
      receipt(),
      targets,
      ctx(now, new Date(now.getTime() - 27 * 3600_000)),
    );
    expect(red).toMatchObject({ verdict: 'MET', claimable: false });
    expect(red.reasons).toContain('heartbeat_red');
    expect(
      evaluateRecoveryRehearsal(receipt(), targets, ctx(now, null)).claimable,
    ).toBe(false);
  });

  it('BP-BLUEPRINT-0436-001 FR-002 a missing, stale (over 35 days), synthetic or other-artifact receipt makes the claim UNAVAILABLE', () => {
    const now = new Date(T0.getTime() + 10 * 86_400_000);
    const hb = new Date(now.getTime() - 1000);
    expect(
      evaluateRecoveryRehearsal(null, targets, ctx(now, hb)),
    ).toMatchObject({ verdict: 'UNAVAILABLE', reasons: ['missing_receipt'] });
    const stale = evaluateRecoveryRehearsal(
      receipt(),
      targets,
      ctx(new Date(T0.getTime() + 36 * 86_400_000), hb),
    );
    expect(stale.reasons).toContain('stale_receipt');
    expect(
      evaluateRecoveryRehearsal(
        receipt(),
        targets,
        ctx(
          new Date(T0.getTime() + 35 * 86_400_000),
          new Date(T0.getTime() + 35 * 86_400_000),
        ),
      ).reasons,
    ).not.toContain('stale_receipt');
    expect(
      evaluateRecoveryRehearsal(
        receipt({ realArtifact: false }),
        targets,
        ctx(now, hb),
      ).reasons,
    ).toContain('synthetic_artifact');
    expect(
      evaluateRecoveryRehearsal(
        receipt({ artifactDigest: 'sha256:other' }),
        targets,
        ctx(now, hb),
      ).reasons,
    ).toContain('artifact_mismatch');
  });

  it('BP-BLUEPRINT-0436-001 FR-002 a missing signal, runbook or evidence reference is UNAVAILABLE and undecided targets are never defaulted', () => {
    const now = new Date(T0.getTime() + 1000);
    const hb = now;
    const r = evaluateRecoveryRehearsal(
      receipt({ signalRef: null, runbookRef: null, evidenceRef: '' }),
      targets,
      ctx(now, hb),
    );
    expect(r.verdict).toBe('UNAVAILABLE');
    expect(r.reasons).toEqual(
      expect.arrayContaining([
        'missing_signal',
        'missing_runbook',
        'missing_evidence',
      ]),
    );
    const undecided = evaluateRecoveryRehearsal(
      receipt(),
      { rtoSeconds: null, rpoSeconds: null },
      ctx(now, hb),
    );
    expect(undecided).toMatchObject({
      verdict: 'UNAVAILABLE',
      reasons: ['targets_undecided'],
      claimable: false,
      measuredRtoSeconds: 1800,
    });
  });

  it('BP-BLUEPRINT-0436-001 FR-002 an exceeded RTO or RPO or any re-issued effect is MISSED, and every named recovery class is enumerated', () => {
    const now = new Date(T0.getTime() + 1000);
    const slow = evaluateRecoveryRehearsal(
      receipt({ serviceRestoredAt: new Date(T0.getTime() + 3 * 3600_000) }),
      targets,
      ctx(now, now),
    );
    expect(slow).toMatchObject({ verdict: 'MISSED', claimable: false });
    expect(slow.reasons).toContain('rto_exceeded');
    const lossy = evaluateRecoveryRehearsal(
      receipt({
        lastRecoverablePointAt: new Date(T0.getTime() - 25 * 3600_000),
      }),
      targets,
      ctx(now, now),
    );
    expect(lossy.reasons).toContain('rpo_exceeded');
    expect(
      evaluateRecoveryRehearsal(
        receipt({ effectsReissued: 1 }),
        targets,
        ctx(now, now),
      ).reasons,
    ).toContain('reissued_effect');
    expect(
      evaluateRecoveryRehearsal(
        receipt({ serviceRestoredAt: new Date(T0.getTime() - 1) }),
        targets,
        ctx(now, now),
      ).reasons,
    ).toContain('inconsistent_instants');
    expect([...RECOVERY_CLASSES]).toEqual([
      'BACKUP_RESTORE',
      'MIGRATION',
      'MIXED_VERSION',
      'FEATURE_DISABLE',
      'PROVIDER_OUTAGE',
      'REGIONAL_DEPENDENCY_FAILURE',
      'MANUAL_OPERATION',
    ]);
  });
});

const envelope = (over: Record<string, unknown> = {}): BackupExportResult =>
  ({
    exportedAt: '2026-11-10T00:00:00Z',
    tenantId: 't1',
    tables: { subjects: [{ id: 's-1', name: 'Math' }] },
    metadata: {
      version: '1.0.0',
      tableCount: 1,
      totalRecords: 1,
      complete: true,
    },
    ...over,
  }) as unknown as BackupExportResult;

function prismaBoundary() {
  const order: string[] = [];
  const model = (name: string) => ({
    count: jest.fn().mockResolvedValue(0),
    findMany: jest.fn().mockResolvedValue([]),
    findFirst: jest.fn().mockResolvedValue(null),
    deleteMany: jest.fn(async () => {
      order.push(`delete:${name}`);
      return { count: 0 };
    }),
    createMany: jest.fn(async () => {
      order.push(`create:${name}`);
      return { count: 1 };
    }),
  });
  const p: Record<string, any> = {};
  const all = new Set<string>([
    'departments',
    'academic_years',
    'terms',
    'subjects',
  ]);
  for (const children of Object.values(CASCADE_DESCENDANTS))
    for (const c of children) all.add(c);
  for (const t of all) p[t] = model(t);
  p.schools = { findMany: jest.fn().mockResolvedValue([]) };
  p.organizations = { findMany: jest.fn().mockResolvedValue([]) };
  p.staff = { findMany: jest.fn().mockResolvedValue([]) };
  p.$queryRaw = jest.fn((q: any) => {
    const text = [
      Array.isArray(q?.strings) ? q.strings.join(' ') : '',
      typeof q?.sql === 'string' ? q.sql : '',
    ].join(' ');
    if (/FOR UPDATE/.test(text)) {
      order.push('lock');
      return Promise.resolve([]);
    }
    return Promise.resolve([{ count: BigInt(0) }]);
  });
  p.$transaction = jest.fn((fn: any, opts: unknown) => {
    order.push(`tx:${JSON.stringify(opts)}`);
    return fn(p);
  });
  return { p, order };
}

async function build(p: Record<string, any>) {
  const mod = await Test.createTestingModule({
    providers: [BackupRestoreService, { provide: PrismaService, useValue: p }],
  }).compile();
  return mod.get(BackupRestoreService);
}

describe('BP-BLUEPRINT-0436-001 FR-003 a tenant restore stays tenant-scoped, guarded and reports what it cannot undo', () => {
  it('BP-BLUEPRINT-0436-001 FR-003 a cross-tenant or incomplete envelope is refused before any transaction or destructive call', async () => {
    const { p } = prismaBoundary();
    const svc = await build(p);
    await expect(
      svc.restoreData('t1', envelope({ tenantId: 't2' })),
    ).rejects.toThrow(/Cross-tenant restore is not allowed/);
    await expect(
      svc.restoreData(
        't1',
        envelope({
          metadata: {
            version: '1.0.0',
            tableCount: 1,
            totalRecords: 1,
            complete: false,
          },
        }),
      ),
    ).rejects.toThrow(/incomplete and cannot be restored/);
    await expect(
      svc.restoreData('t1', envelope({ tables: { payments: [{ id: 'x' }] } })),
    ).rejects.toThrow(BadRequestException);
    expect(p.$transaction).not.toHaveBeenCalled();
    expect(p.subjects.deleteMany).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0436-001 FR-003 an accepted restore locks parents first, runs SERIALIZABLE and deletes only the caller tenant rows', async () => {
    const { p, order } = prismaBoundary();
    const svc = await build(p);
    const out = await svc.restoreData('t1', envelope());
    expect(out).toMatchObject({
      success: true,
      restoredTables: ['subjects'],
      totalRecords: 1,
    });
    expect(order[0]).toMatch(/^tx:.*Serializable/);
    expect(order.indexOf('lock')).toBeGreaterThan(0);
    expect(order.indexOf('lock')).toBeLessThan(
      order.indexOf('delete:subjects'),
    );
    expect(p.subjects.deleteMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1' },
    });
    expect(p.subjects.createMany.mock.calls[0][0].data[0]).toMatchObject({
      tenant_id: 't1',
      id: 's-1',
    });
  });

  it('BP-BLUEPRINT-0436-001 FR-003 the restore result names the provider effects, messages and audit records it did not undo', () => {
    const items = describeRestoreNotUndone(
      ['subjects'],
      ['subjects', 'payments'],
    );
    expect(items.map((i) => i.effectClass)).toEqual([
      'PROVIDER_EFFECTS',
      'DELIVERED_MESSAGES',
      'AUDIT_AND_IDEMPOTENCY_RECORDS',
      'TABLES_OUTSIDE_RESTORE_ALLOWLIST',
    ]);
    expect(items[0].remedy).toBe('RECONCILE_BY_ORIGINAL_IDENTITY');
    expect(items[3].tables).toEqual(['payments']);
  });
});
