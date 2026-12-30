import { auditFactsTableFake } from '../audit/integrity/testing/audit-facts.spec-helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { IdentityInvitationsService } from './identity-invitations.service';
import type { PrismaService } from '../prisma/prisma.service';
import { UNCONFIGURED_INVITATION_PORTS } from './identity-invitation.ports';

const NOW = new Date('2024-06-01T00:00:00.000Z');
const ctx = {
  tenantId: 'tenant-1',
  actorUserId: 'actor-1',
  scope: { tenantWide: true, organizationIds: [] },
  now: NOW,
};

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'inv-1',
    organization_id: 'org-1',
    capability_ceiling_ref: 'ceiling:teacher',
    state: 'pending',
    expires_at: NOW,
    version: 3,
    revoke_intent_id: null,
    ...over,
  };
}

function service(found: unknown, count = 1, spent: unknown = null) {
  const tx = {
    // pg_advisory_xact_lock on (tenant, intent) before any read.
    $executeRaw: jest.fn().mockResolvedValue(1),
    identity_invitations: {
      // Resolve the authorized target before checking a spent intent.
      findFirst: jest.fn(({ where }: { where: { NOT?: unknown } }) =>
        Promise.resolve(where.NOT === undefined ? found : spent),
      ),
      updateMany: jest.fn().mockResolvedValue({ count }),
    },
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    ...auditFactsTableFake(),
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $transaction: (fn: (t: typeof tx) => Promise<unknown>) => fn(tx),
  };
  return {
    tx,
    svc: new IdentityInvitationsService(
      prisma as PrismaService,
      found === null
        ? undefined
        : {
            ...UNCONFIGURED_INVITATION_PORTS,
            withinInviterCeiling: ({ capabilityCeilingRef }) =>
              Promise.resolve(capabilityCeilingRef === 'ceiling:teacher'),
          },
    ),
  };
}

describe('IdentityInvitationsService.issue and accept', () => {
  it('delegates issue and accept to the unconfigured ports', async () => {
    const prisma = {
      identity_invitations: { findFirst: jest.fn().mockResolvedValue(null) },
      ...auditFactsTableFake(),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(),
    };
    const svc = new IdentityInvitationsService(prisma as never);
    await expect(
      svc.issue(ctx, {
        intent_id: 'idem-test-1',
        organization_id: 'org-1',
        contact_email: 'ada@school.example',
        capability_ceiling_ref: 'ceil-1',
      }),
    ).rejects.toBeDefined();
    await expect(
      svc.accept(
        { tenantId: 'tenant-1', actorUserId: 'actor-1', now: NOW } as never,
        {
          intent_id: 'idem-test-1',
          token: 'not-a-secret',
        },
      ),
    ).rejects.toBeDefined();
  });
});

describe('IdentityInvitationsService.revoke', () => {
  it('uses the unconfigured ports when none are injected and hides a missing row', async () => {
    const { svc } = service(null);
    await expect(
      svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
  });

  it('returns the first outcome when the same revoke intent is repeated', async () => {
    const { tx, svc } = service(
      row({ revoke_intent_id: 'idem-test-1', state: 'revoked', version: 4 }),
    );
    await expect(
      svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).resolves.toEqual({
      id: 'inv-1',
      state: 'revoked',
      expires_at: NOW.toISOString(),
      version: 4,
    });
    expect(tx.identity_invitations.updateMany).not.toHaveBeenCalled();
  });

  it('refuses an intent already spent on another invitation before any write', async () => {
    const { tx, svc } = service(row(), 1, { id: 'inv-2' });
    await expect(
      svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    });
    expect(tx.$executeRaw).toHaveBeenCalledTimes(1);
    expect(tx.identity_invitations.updateMany).not.toHaveBeenCalled();
    expect(tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('conflicts when the version moved or the compare-and-set loses', async () => {
    const stale = service(row({ version: 9 }));
    await expect(
      stale.svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.IDENTITY_INVITATION_CONFLICT,
    });
    const lost = service(row(), 0);
    await expect(
      lost.svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).rejects.toBeInstanceOf(DomainException);
    expect(lost.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it('revokes a pending invitation inside the tenant and writes the audit row', async () => {
    const { tx, svc } = service(row());
    await expect(
      svc.revoke(ctx, 'inv-1', {
        intent_id: 'idem-test-1',
        expected_version: 3,
      }),
    ).resolves.toEqual({
      id: 'inv-1',
      state: 'revoked',
      expires_at: NOW.toISOString(),
      version: 4,
    });
    expect(tx.identity_invitations.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'inv-1',
          tenant_id: 'tenant-1',
          state: 'pending',
          version: 3,
        },
        data: expect.objectContaining({
          revoke_intent_id: 'idem-test-1',
          revoked_by: 'actor-1',
        }),
      }),
    );
    expect(tx.audit_logs.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          school_id: 'org-1',
          resource_id: 'inv-1',
        }),
      }),
    );
  });

  it('scopes the lookup to the actor organizations when the scope is not tenant-wide', async () => {
    const { tx, svc } = service(row());
    await svc.revoke(
      { ...ctx, scope: { tenantWide: false, organizationIds: ['org-1'] } },
      'inv-1',
      { intent_id: 'idem-test-1', expected_version: 3 },
    );
    expect(tx.identity_invitations.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: { in: ['org-1'] },
          tenant_id: 'tenant-1',
        }),
      }),
    );
  });
});
