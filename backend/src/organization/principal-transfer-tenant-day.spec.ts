import { Prisma } from '@prisma/client';
import {
  activateDuePrincipalTransfers,
  decidePrincipalTransfer,
} from './principal-transfer-transition.helper';
import type { PrincipalTransferRow } from './principal-transfer-transition.helper';

/**
 * INV-TIME-001 — a calendar day MUST come from the tenant's timezone.
 *
 * `principal_transfer_requests.effective_date` is `@db.Date`: the calendar day a
 * school chose for the handover. Both places that ask "has that day arrived?"
 * used bare `CURRENT_DATE`, i.e. the Postgres session day, which is UTC on
 * Supabase — so a Praia (UTC-1) school lost its principal a day early and a
 * Nairobi (UTC+3) school gained one three hours late.
 *
 * These queries are raw SQL, so the falsifiable artefact is the SQL itself: the
 * comparison must resolve the day in the row's own tenant zone.
 */
describe('principal transfer — tenant calendar day (INV-TIME-001)', () => {
  const tenantId = '11111111-1111-1111-1111-111111111111';

  const request = (): PrincipalTransferRow => ({
    id: 'transfer-1',
    tenant_id: tenantId,
    from_principal_id: 'from-user',
    to_principal_id: 'to-user',
    reason: 'handover',
    effective_date: new Date('2026-09-01T00:00:00Z'),
  });

  const sqlText = (query: unknown): string => (query as Prisma.Sql).text;

  /** Every day-comparison in these queries must be tenant-local, not UTC. */
  const expectTenantLocalDayComparison = (query: unknown) => {
    const text = sqlText(query);
    // The zone comes from the tenant row that owns the request...
    expect(text).toContain('public.tenants');
    expect(text).toContain('AT TIME ZONE');
    // ...validated, so one bad tenants.timezone cannot raise 22023 and kill a
    // cross-tenant sweep.
    expect(text).toContain('pg_timezone_names');
    // ...and never the session (UTC) day.
    expect(text).not.toMatch(/effective_date\s*(<=|>|<|>=)\s*CURRENT_DATE/);
  };

  it('decides "is the effective day still in the future" in the tenant zone', async () => {
    const $queryRaw = jest.fn().mockResolvedValue([{ is_future: true }]);
    const tx = {
      principal_transfer_requests: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'role-1',
          role: 'principal',
          organization_id: 'org-1',
        }),
      },
      $queryRaw,
    };
    const prisma = {
      user_roles: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'role-1',
          role: 'principal',
          organization_id: 'org-1',
        }),
      },
      $queryRaw: jest.fn(),
      $transaction: jest.fn((cb: (client: unknown) => unknown) => cb(tx)),
    };

    const outcome = await decidePrincipalTransfer(
      prisma as never,
      request(),
      'reviewer-1',
      true,
    );

    expect(outcome).toBe('scheduled');
    expectTenantLocalDayComparison($queryRaw.mock.calls[0][0]);
    // The request is still addressed by id AND tenant (service_role bypasses
    // RLS, so the explicit tenant_id is the only isolation on this path).
    expect($queryRaw.mock.calls[0][0].values).toEqual(
      expect.arrayContaining(['transfer-1', tenantId]),
    );
  });

  it("sweeps due transfers against each row's own tenant day", async () => {
    const prisma = {
      user_roles: { findFirst: jest.fn() },
      $queryRaw: jest.fn().mockResolvedValue([]),
      $transaction: jest.fn(),
    };

    await expect(activateDuePrincipalTransfers(prisma as never)).resolves.toBe(
      0,
    );

    // The sweep spans every tenant in one query, so the day must be resolved
    // per row — a single shared UTC day is exactly the defect.
    expectTenantLocalDayComparison(prisma.$queryRaw.mock.calls[0][0]);
    expect(sqlText(prisma.$queryRaw.mock.calls[0][0])).toContain(
      "status = 'scheduled'",
    );
  });
});
