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
