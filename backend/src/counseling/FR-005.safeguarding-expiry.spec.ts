import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  ApprovedHoldRetention,
  expireHoldUnderPolicy,
  expireSafeguardingHold,
  HoldExpiryScope,
  resolveHoldRetention,
} from './counseling-safeguarding-expiry.helper';
import { toHoldDto } from './counseling-safeguarding.helper';

/**
 * FR-005 (BP-COUNSEL-SAFEGUARDING-EVIDENCE-001): the platform MUST preserve
 * safeguarding evidence under its own restricted purpose with explicit expiry or
 * legal-hold treatment. Edge case: a safeguarding hold exists and the retention
 * period elapses: expiry follows the approved contract and is blocked while a
 * legal hold is active.
 */
const TENANT = '10000000-0000-4000-8000-0000000f0051';
const SCHOOL = '20000000-0000-4000-8000-0000000f0051';
const CASE_ID = '60000000-0000-4000-8000-0000000f0051';
const HOLD_ID = '70000000-0000-4000-8000-0000000f0051';
const NOW = new Date('2026-11-12T12:00:00.000Z');
const PAST = new Date('2026-11-01T00:00:00.000Z');
const FUTURE = new Date('2027-11-01T00:00:00.000Z');

const scope: HoldExpiryScope = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  caseId: CASE_ID,
  holdId: HOLD_ID,
};
const approved: ApprovedHoldRetention = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  policyVersionId: '80000000-0000-4000-8000-0000000f0051',
};

type Row = Record<string, unknown>;

function world(hold: Row | null) {
  const holds = {
    findFirst: jest.fn().mockResolvedValue(hold),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = { counseling_safeguarding_holds: holds };
  const prisma = {
    $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
  } as unknown as PrismaService;
  const audit = {
    logAwait: jest.fn().mockResolvedValue(undefined),
    log: jest.fn(),
  } as unknown as AuditService;
  return { prisma, audit, holds };
}

function heldRow(overrides: Row = {}): Row {
  return { state: 'ACTIVE', legal_hold: false, expires_at: PAST, ...overrides };
}

async function codeOf(p: Promise<unknown>): Promise<string> {
  try {
    await p;
  } catch (err) {
    return (err as DomainException).getResponse
      ? JSON.stringify((err as DomainException).getResponse())
      : String(err);
  }
  return 'resolved';
}

describe('FR-005 BP-COUNSEL-SAFEGUARDING-EVIDENCE-001 safeguarding evidence with explicit expiry or legal-hold treatment', () => {
  describe('retention values are never invented', () => {
    it('no published policy version supplies retention, so the approved retention is absent', () => {
      expect(resolveHoldRetention()).toBeNull();
    });

    it('expiry is a disabled no-op returning COUNSELING.POLICY.ABSENT while no policy supplies retention', async () => {
      const w = world(heldRow());
      const result = await expireHoldUnderPolicy(w.prisma, w.audit, scope);
      expect(result).toEqual({
        enabled: false,
        code: ErrorCode.COUNSELING_POLICY_ABSENT,
        expired: false,
        state: 'ACTIVE',
      });
      expect(w.holds.updateMany).not.toHaveBeenCalled();
      expect(w.audit.logAwait).not.toHaveBeenCalled();
    });

    it('a retention value from another tenant or school is treated as absent', async () => {
      const w = world(heldRow());
      const result = await expireSafeguardingHold(
        { prisma: w.prisma, audit: w.audit },
        scope,
        { ...approved, organizationId: '20000000-0000-4000-8000-0000000f00ff' },
        NOW,
      );
      expect(result.enabled).toBe(false);
      expect(w.holds.updateMany).not.toHaveBeenCalled();
    });

    it('a hold projection returns expires_at, null while no approved value set it', () => {
      const dto = toHoldDto({
        id: HOLD_ID,
        purpose: 'child_protection',
        retention_authority_ref: 'ref-1',
        legal_hold: false,
        state: 'ACTIVE',
        request_digest: 'd',
        placed_at: NOW,
        released_at: null,
        expires_at: null,
      });
      expect(dto.expires_at).toBeNull();
    });
  });

  describe('expiry is blocked while a legal hold is active', () => {
    it('refuses with COUNSELING.LEGAL_HOLD.ACTIVE even when no policy supplies retention', async () => {
      const w = world(heldRow({ legal_hold: true }));
      const code = await codeOf(
        expireHoldUnderPolicy(w.prisma, w.audit, scope),
      );
      expect(code).toContain(ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE);
      expect(w.holds.updateMany).not.toHaveBeenCalled();
    });

    it('refuses with COUNSELING.LEGAL_HOLD.ACTIVE when an approved retention has elapsed', async () => {
      const w = world(heldRow({ legal_hold: true }));
      const code = await codeOf(
        expireSafeguardingHold(
          { prisma: w.prisma, audit: w.audit },
          scope,
          approved,
          NOW,
        ),
      );
      expect(code).toContain(ErrorCode.COUNSELING_LEGAL_HOLD_ACTIVE);
      expect(w.holds.updateMany).not.toHaveBeenCalled();
      expect(w.audit.logAwait).not.toHaveBeenCalled();
    });
  });

  describe('expiry follows the approved contract', () => {
    it('a hold without an expiry or with a future expiry is not expired', async () => {
      for (const expires_at of [null, FUTURE]) {
        const w = world(heldRow({ expires_at }));
        const result = await expireSafeguardingHold(
          { prisma: w.prisma, audit: w.audit },
          scope,
          approved,
          NOW,
        );
        expect(result).toMatchObject({ enabled: true, expired: false });
        expect(w.holds.updateMany).not.toHaveBeenCalled();
      }
    });

    it('an elapsed hold is marked EXPIRED, never deleted, with a scoped guarded update and an in-transaction audit fact', async () => {
      const w = world(heldRow());
      const result = await expireSafeguardingHold(
        { prisma: w.prisma, audit: w.audit },
        scope,
        approved,
        NOW,
      );
      expect(result).toEqual({
        enabled: true,
        code: null,
        expired: true,
        state: 'EXPIRED',
      });
      const call = w.holds.updateMany.mock.calls[0][0];
      expect(call.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_ID,
        id: HOLD_ID,
        state: 'ACTIVE',
        legal_hold: false,
      });
      expect(call.data).toEqual({ state: 'EXPIRED' });
      const [fact, opts] = (w.audit.logAwait as jest.Mock).mock.calls[0];
      expect(opts).toHaveProperty('tx');
      expect(fact.changes).toEqual({
        category: 'safeguarding',
        scope: 'hold.expired',
        purpose: 'safeguarding.retention_expiry',
      });
    });

    it('a hold outside the tenant and school scope is the existence-hiding 404', async () => {
      const w = world(null);
      const code = await codeOf(
        expireSafeguardingHold(
          { prisma: w.prisma, audit: w.audit },
          scope,
          approved,
          NOW,
        ),
      );
      expect(code).toContain(ErrorCode.COUNSELING_CASE_NOT_FOUND);
      expect(w.holds.findFirst.mock.calls[0][0].where).toEqual({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        case_id: CASE_ID,
        id: HOLD_ID,
      });
    });

    it('a concurrent change between read and write writes nothing and conflicts', async () => {
      const w = world(heldRow());
      w.holds.updateMany.mockResolvedValue({ count: 0 });
      const code = await codeOf(
        expireSafeguardingHold(
          { prisma: w.prisma, audit: w.audit },
          scope,
          approved,
          NOW,
        ),
      );
      expect(code).toContain(ErrorCode.COUNSELING_VERSION_CONFLICT);
      expect(w.audit.logAwait).not.toHaveBeenCalled();
    });
  });
});
