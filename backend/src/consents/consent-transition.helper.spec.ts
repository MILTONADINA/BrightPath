import { Prisma } from '@prisma/client';
import {
  grantTenantConsent,
  revokeTenantConsent,
} from './consent-transition.helper';

function textOf(query: unknown): string {
  return ((query as Prisma.Sql).strings ?? []).join(' ').replace(/\s+/g, ' ');
}

describe('tenant consent transition serialization', () => {
  type Ledger = {
    active: number;
    markers: number;
    grantWrites: number;
    markerWrites: number;
  };

  function harness(initial: Partial<Ledger> = {}) {
    const ledger: Ledger = {
      active: 0,
      markers: 0,
      grantWrites: 0,
      markerWrites: 0,
      ...initial,
    };
    let lockTail = Promise.resolve();

    const prisma = {
      $transaction: jest.fn(
        async (operation: (tx: unknown) => Promise<void>) => {
          let release: (() => void) | undefined;
          const tx = {
            $executeRaw: jest.fn(async (query: Prisma.Sql) => {
              const sql = textOf(query);
              if (sql.includes('pg_advisory_xact_lock')) {
                const predecessor = lockTail;
                lockTail = new Promise<void>((resolve) => {
                  release = resolve;
                });
                await predecessor;
                return 0;
              }
              if (sql.includes('UPDATE public.data_processing_consents')) {
                if (ledger.active === 0) return 0;
                ledger.active = 0;
                return 1;
              }
              if (sql.includes('VALUES') && sql.includes('true')) {
                ledger.active += 1;
                ledger.grantWrites += 1;
                return 1;
              }
              if (sql.includes('VALUES') && sql.includes('false')) {
                ledger.markers += 1;
                ledger.markerWrites += 1;
                return 1;
              }
              throw new Error(`Unexpected SQL: ${sql}`);
            }),
            $queryRaw: jest.fn(async (query: Prisma.Sql) => {
              const sql = textOf(query);
              // Yield once so removing the lock lets both operations observe the
              // same pre-state before either write.
              await Promise.resolve();
              if (sql.includes('granted = true')) {
                return ledger.active > 0 ? [{ id: 'active-tag' }] : [];
              }
              if (sql.includes('granted = false')) {
                return ledger.markers > 0 ? [{ id: 'marker-tag' }] : [];
              }
              throw new Error(`Unexpected SQL: ${sql}`);
            }),
          };
          try {
            await operation(tx);
          } finally {
            release?.();
          }
        },
      ),
    };
    return { prisma: prisma as never, ledger };
  }

  it('serializes two concurrent grants into one active row', async () => {
    const { prisma, ledger } = harness();
    await Promise.all([
      grantTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
      grantTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
    ]);

    expect(ledger.active).toBe(1);
    expect(ledger.grantWrites).toBe(1);
  });

  it('serializes two concurrent never-granted revokes into one marker', async () => {
    const { prisma, ledger } = harness();
    await Promise.all([
      revokeTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
      revokeTenantConsent(prisma, 'tenant-A', 'user-A', 'sms'),
    ]);

    expect(ledger.markers).toBe(1);
    expect(ledger.markerWrites).toBe(1);
  });

  it('preserves a legitimate grant and a legitimate active-row revoke', async () => {
    const grant = harness();
    await grantTenantConsent(grant.prisma, 'tenant-A', 'user-A', 'email');
    expect(grant.ledger.active).toBe(1);
    expect(grant.ledger.grantWrites).toBe(1);

    const revoke = harness({ active: 1 });
    await revokeTenantConsent(revoke.prisma, 'tenant-A', 'user-A', 'email');
    expect(revoke.ledger.active).toBe(0);
    expect(revoke.ledger.markers).toBe(0);
  });
});

// ---------------------------------------------------------------------------
// Feature 45 Test Coverage Map, D4 behaviour anchor (BP-BLUEPRINT-0715).
// ---------------------------------------------------------------------------
import { AlumniWithdrawalBoundaryService } from '../alumni/alumni-withdrawal-boundary.service';
import type { AlumniFieldGrantPort } from '../alumni/alumni-field-grants.port';
import type { FieldGrant } from '../common/graph-alumni-directory-mentorship-policy-helper';

describe('graph-alumni-directory-mentorship D4 behaviour', () => {
  /** Ledger keyed by tenant|user|type; records the predicates of every write. */
  function scopedLedger() {
    const active = new Set<string>();
    const markers = new Set<string>();
    const writes: string[] = [];
    const prisma = {
      $transaction: jest.fn(async (op: (tx: unknown) => Promise<void>) => {
        const tx = {
          $executeRaw: jest.fn(async (q: Prisma.Sql) => {
            const sql = textOf(q);
            const [a, b, c] = q.values as string[];
            if (sql.includes('pg_advisory_xact_lock')) return 0;
            writes.push(sql);
            if (sql.includes('UPDATE')) return active.delete(`${a}|${b}|${c}`) ? 1 : 0;
            // INSERT values are (user, tenant, type)
            if (sql.includes('granted, granted_at')) active.add(`${b}|${a}|${c}`);
            else markers.add(`${b}|${a}|${c}`);
            return 1;
          }),
          $queryRaw: jest.fn(async (q: Prisma.Sql) => {
            const sql = textOf(q);
            const [a, b, c] = q.values as string[];
            const key = `${a}|${b}|${c}`;
            if (sql.includes('granted = true')) return active.has(key) ? [{ id: 'x' }] : [];
            return markers.has(key) ? [{ id: 'm' }] : [];
          }),
        };
        await op(tx);
      }),
    };
    return { prisma: prisma as never, active, markers, writes };
  }

  it('BP-BLUEPRINT-0715-AC-001 Withdrawal applies to every boundary', async () => {
    const l = scopedLedger();
    await grantTenantConsent(l.prisma, 'tenant-A', 'alum-1', 'alumni_directory');
    await grantTenantConsent(l.prisma, 'tenant-B', 'alum-1', 'alumni_directory');
    await revokeTenantConsent(l.prisma, 'tenant-A', 'alum-1', 'alumni_directory');
    // the withdrawal closes the active row in its own tenant only ...
    expect(l.active.has('tenant-A|alum-1|alumni_directory')).toBe(false);
    expect(l.active.has('tenant-B|alum-1|alumni_directory')).toBe(true);
    const update = l.writes.find((w) => w.includes('UPDATE')) ?? '';
    expect(update).toContain('tenant_id =');
    expect(update).toContain('user_id =');
    expect(update).toContain('revoked_at IS NULL');
    // ... and a never-granted withdrawal still leaves an enforceable opt-out.
    await revokeTenantConsent(l.prisma, 'tenant-A', 'alum-2', 'alumni_directory');
    expect(l.markers.has('tenant-A|alum-2|alumni_directory')).toBe(true);

    // Boundaries outside the directory reads re-evaluate current state:
    // a queued message is re-checked at dequeue and a cached projection made
    // before the withdrawal is unusable (only the bounded cache may remain).
    const PAST = new Date('2026-01-01T00:00:00Z');
    let grants: FieldGrant[] = [
      { field: 'EMPLOYER', audience: 'STAFF', purpose: 'DIRECTORY', windowStart: PAST, windowEnd: null, revokedAt: null },
    ];
    const port: AlumniFieldGrantPort = {
      discoveryRecords: jest.fn(async (_t: string, _o: string, ids: readonly string[]) =>
        new Map(ids.map((id) => [id, { alumniId: id, grants, discoverySuspended: false }])),
      ),
      currentPurposeGrant: jest.fn().mockResolvedValue(null),
    };
    const svc = new AlumniWithdrawalBoundaryService(port);
    const scope = { tenantId: 'tenant-A', organizationId: 'school-1', actorId: 'staff-1' };
    const queued = { alumniId: 'alum-1', field: 'EMPLOYER' as const, purpose: 'DIRECTORY' as const, relationshipActive: true, producedAt: new Date() };
    await expect(svc.dequeueAllowed(scope, queued)).resolves.toBe(true);
    const restrictedAt = new Date();
    grants = grants.map((g) => ({ ...g, revokedAt: new Date(restrictedAt.getTime() - 1) }));
    await expect(svc.dequeueAllowed(scope, queued)).resolves.toBe(false);
    await expect(svc.cacheUsable(scope, { ...queued, producedAt: new Date(restrictedAt.getTime() - 1000) }, restrictedAt)).resolves.toBe(false);
    // a removed relationship denies even with a live grant.
    grants = grants.map((g) => ({ ...g, revokedAt: null }));
    await expect(svc.dequeueAllowed(scope, { ...queued, relationshipActive: false })).resolves.toBe(false);
    // grants were re-read with tenant + school scope on every call.
    expect(port.discoveryRecords).toHaveBeenCalledWith('tenant-A', 'school-1', ['alum-1'], expect.any(Date));
  });
});
