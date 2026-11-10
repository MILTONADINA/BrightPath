import { HttpException } from '@nestjs/common';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { authorizeAuditDisclosure } from './audit-disclosure.helper';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-010: access to audit facts is audited by a separate receipt path (the
 * auditor of the auditor); exceptional support disclosure is purpose-bound,
 * time-limited (<= 60 minutes) and two-person approved.
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const GRANTEE = '22222222-2222-4222-8222-222222222222';

function prismaMock(grant: Record<string, unknown> | null = null) {
  const prisma = {
    audit_exceptional_grants: {
      findFirst: jest.fn().mockResolvedValue(grant),
      create: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ id: 'g-1', approved_at: null, revoked_at: null, ...data })),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_disclosure_receipts: { create: jest.fn().mockResolvedValue({ id: 'r-1' }) },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
  return prisma;
}

const request = {
  intent_id: '33333333-3333-4333-8333-333333333333',
  tenant_id: TENANT,
  grantee_id: GRANTEE,
  purpose: 'INCIDENT_INVESTIGATION' as const,
  purpose_reference: 'INC-42',
  duration_minutes: 60,
};

describe('FR-010 auditor of the auditor and two-person exceptional grants', () => {
  it('records a time-limited grant request with its own receipt', async () => {
    const prisma = prismaMock();
    const service = new AuditAccessGrantService(prisma as unknown as PrismaService);
    const view = await service.request({ userId: 'ops-1', correlationId: null }, request);
    expect(view.status).toBe('PENDING_APPROVAL');
    const data = prisma.audit_exceptional_grants.create.mock.calls[0][0].data;
    expect(data.expires_at.getTime() - data.requested_at.getTime()).toBe(60 * 60_000);
    expect(prisma.audit_disclosure_receipts.create.mock.calls[0][0].data).toMatchObject({
      kind: 'GRANT_REQUESTED',
      actor_kind: 'SUPPORT',
      grant_id: 'g-1',
    });
  });

  it('refuses self-approval by the requester or the grantee', async () => {
    const pending = {
      id: 'g-1',
      tenant_id: TENANT,
      grantee_id: GRANTEE,
      requester_id: 'ops-1',
      purpose: 'INCIDENT_INVESTIGATION',
      requested_at: new Date(),
      approved_at: null,
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
    };
    for (const approver of ['ops-1', GRANTEE]) {
      const service = new AuditAccessGrantService(prismaMock(pending) as unknown as PrismaService);
      const err = await service.approve({ userId: approver, correlationId: null }, 'g-1', { tenant_id: TENANT }).catch((e: unknown) => e);
      expect((err as HttpException).getResponse()).toMatchObject({ code: 'AUDIT.GRANT.INVALID' });
    }
    const prisma = prismaMock(pending);
    await new AuditAccessGrantService(prisma as unknown as PrismaService).approve(
      { userId: 'owner-1', correlationId: null },
      'g-1',
      { tenant_id: TENANT },
    );
    expect(prisma.audit_exceptional_grants.updateMany.mock.calls[0][0]).toMatchObject({
      where: { id: 'g-1', tenant_id: TENANT, approved_at: null, revoked_at: null },
      data: { approver_id: 'owner-1' },
    });
    expect(prisma.audit_disclosure_receipts.create.mock.calls[0][0].data.kind).toBe('GRANT_APPROVED');
  });

  it('writes a READ receipt before a tenant principal reads any fact', async () => {
    const prisma = prismaMock();
    await authorizeAuditDisclosure(prisma as unknown as PrismaService, { holds: () => false }, {
      req: { user: { sub: 'admin-1', tenant_id: TENANT }, userRoles: ['admin'], headers: { 'x-request-id': 'req-9' } },
      operation: 'READ',
      capability: null,
      targetTenantId: TENANT,
      route: 'GET /security/audit-logs',
    });
    expect(prisma.audit_disclosure_receipts.create.mock.calls[0][0].data).toMatchObject({
      kind: 'READ',
      actor_kind: 'TENANT_PRINCIPAL',
      tenant_id: TENANT,
      route: 'GET /security/audit-logs',
      correlation_id: 'req-9',
    });
  });
});
