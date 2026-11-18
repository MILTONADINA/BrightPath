import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SyncRetainedReportService } from './sync-retained-report.service';

/**
 * FR-005 / BP-OFFLINE-DOCUMENT-CUSTODY-AC-001: a retained encrypted report
 * shows its as-of identity and locks or purges at expiry or revocation; offline
 * viewing never renews read authority or implies current data.
 *
 * The fake store evaluates the exact predicates the service sends to Prisma
 * (equality, and `{ in: [...] }` for the school scope), so tenant, principal
 * and school isolation are exercised through the real service code path.
 */

const TENANT_A = '11111111-1111-4111-8111-111111111111';
const TENANT_B = '22222222-2222-4222-8222-222222222222';
const SCHOOL_A = 'aaaaaaa1-0000-4000-8000-000000000001';
const SCHOOL_B = 'aaaaaaa1-0000-4000-8000-000000000002';
const PRINCIPAL = 'bbbbbbb1-0000-4000-8000-000000000001';
const OTHER_PRINCIPAL = 'bbbbbbb1-0000-4000-8000-000000000002';
const REPORT_A = 'ccccccc1-0000-4000-8000-000000000001';
const REPORT_EXPIRED = 'ccccccc1-0000-4000-8000-000000000002';
const REPORT_REVOKED = 'ccccccc1-0000-4000-8000-000000000003';
const REPORT_SIBLING_SCHOOL = 'ccccccc1-0000-4000-8000-000000000004';
const REPORT_OTHER_TENANT = 'ccccccc1-0000-4000-8000-000000000005';
const REPORT_OTHER_PRINCIPAL = 'ccccccc1-0000-4000-8000-000000000006';

const OBSERVED = new Date('2026-11-10T08:00:00.000Z');
const NOW = new Date('2026-11-10T12:00:00.000Z');

interface ReportRow {
  id: string;
  tenant_id: string;
  organization_id: string;
  principal_id: string;
  report_kind: string;
  as_of_identity: string;
  as_of_observed_at: Date;
  expires_at: Date;
  revoked_at: Date | null;
}

function row(overrides: Partial<ReportRow> & { id: string }): ReportRow {
  return {
    tenant_id: TENANT_A,
    organization_id: SCHOOL_A,
    principal_id: PRINCIPAL,
    report_kind: 'attendance_summary',
    as_of_identity: 'attendance-summary@v12 observed 2026-11-10T08:00Z',
    as_of_observed_at: OBSERVED,
    expires_at: new Date('2026-11-11T08:00:00.000Z'),
    revoked_at: null,
    ...overrides,
  };
}

const REPORTS: ReportRow[] = [
  row({ id: REPORT_A }),
  row({
    id: REPORT_EXPIRED,
    expires_at: new Date('2026-11-10T09:00:00.000Z'),
  }),
  row({ id: REPORT_REVOKED, revoked_at: new Date('2026-11-10T10:00:00.000Z') }),
  row({ id: REPORT_SIBLING_SCHOOL, organization_id: SCHOOL_B }),
  row({ id: REPORT_OTHER_TENANT, tenant_id: TENANT_B }),
  row({ id: REPORT_OTHER_PRINCIPAL, principal_id: OTHER_PRINCIPAL }),
];

/** Roles the principal holds: school A only (a school-scoped actor). */
const ROLE_ROWS = [{ role: 'teacher', organization_id: SCHOOL_A }];

function matches(record: ReportRow, where: Record<string, unknown>): boolean {
  return Object.entries(where).every(([field, expected]) => {
    const actual = (record as unknown as Record<string, unknown>)[field];
    if (expected && typeof expected === 'object' && 'in' in expected) {
      const list = (expected as { in: unknown[] }).in;
      return list.includes(actual);
    }
    return actual === expected;
  });
}

function fakePrisma() {
  const seen: Record<string, unknown>[] = [];
  const prisma = {
    user_roles: {
      findMany: jest.fn(async ({ where }: { where: Record<string, string> }) =>
        where.user_id === PRINCIPAL && where.tenant_id === TENANT_A
          ? ROLE_ROWS
          : [],
      ),
    },
    sync_retained_reports: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) => {
          seen.push(where);
          return REPORTS.find((r) => matches(r, where)) ?? null;
        },
      ),
    },
  };
  return { prisma, seen };
}

function service() {
  const { prisma, seen } = fakePrisma();
  const svc = new SyncRetainedReportService(prisma as never);
  return { svc, seen };
}

describe('SyncRetainedReportService (FR-005, BP-OFFLINE-DOCUMENT-CUSTODY-AC-001)', () => {
  it('FR-005: shows the as-of identity and never renews read authority or implies current data', async () => {
    const { svc } = service();
    const view = await svc.read(REPORT_A, TENANT_A, PRINCIPAL, NOW);
    expect(view).toEqual({
      reportId: REPORT_A,
      reportKind: 'attendance_summary',
      asOfIdentity: 'attendance-summary@v12 observed 2026-11-10T08:00Z',
      asOfObservedAt: OBSERVED.toISOString(),
      expiresAt: '2026-11-11T08:00:00.000Z',
      readAuthority: 'NOT_RENEWED',
      currentDataImplied: false,
    });
  });

  it('FR-005: locks with SYNC.REPORT.EXPIRED (410) at expiry, even when the server clock is exact', async () => {
    const { svc } = service();
    const atExpiry = new Date('2026-11-10T09:00:00.000Z');
    await expect(
      svc.read(REPORT_EXPIRED, TENANT_A, PRINCIPAL, atExpiry),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_REPORT_EXPIRED,
      status: 410,
    });
    await expect(
      svc.read(REPORT_EXPIRED, TENANT_A, PRINCIPAL, NOW),
    ).rejects.toBeInstanceOf(DomainException);
  });

  it('FR-005: locks with SYNC.REPORT.REVOKED (403) on revocation regardless of expiry', async () => {
    const { svc } = service();
    await expect(
      svc.read(REPORT_REVOKED, TENANT_A, PRINCIPAL, NOW),
    ).rejects.toMatchObject({
      code: ErrorCode.SYNC_REPORT_REVOKED,
      status: 403,
    });
  });

  it('FR-005: a sibling-school report answers the identical 404 (ADR-006)', async () => {
    const { svc } = service();
    await expect(
      svc.read(REPORT_SIBLING_SCHOOL, TENANT_A, PRINCIPAL, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('FR-005: another tenant and another principal answer the identical 404', async () => {
    const { svc, seen } = service();
    await expect(
      svc.read(REPORT_OTHER_TENANT, TENANT_A, PRINCIPAL, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      svc.read(REPORT_OTHER_PRINCIPAL, TENANT_A, PRINCIPAL, NOW),
    ).rejects.toBeInstanceOf(NotFoundException);
    // The lookup carries tenant, principal and school predicates explicitly
    // (service_role bypasses RLS, so these are the only isolation).
    expect(seen.length).toBeGreaterThan(0);
    for (const where of seen) {
      expect(where).toMatchObject({
        tenant_id: TENANT_A,
        principal_id: PRINCIPAL,
        organization_id: { in: [SCHOOL_A] },
      });
    }
  });

  it('FR-005: an unknown report answers the same 404 as a foreign one', async () => {
    const { svc } = service();
    await expect(
      svc.read(
        'ccccccc1-0000-4000-8000-0000000000ff',
        TENANT_A,
        PRINCIPAL,
        NOW,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
