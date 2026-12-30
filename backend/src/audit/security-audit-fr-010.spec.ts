import { HttpException } from '@nestjs/common';
import { AuditAccessGrantService } from './audit-access-grant.service';
import { authorizeAuditDisclosure } from './audit-disclosure.helper';
import { AuditDisclosureGuard } from './audit-disclosure.guard';
import {
  PLATFORM_AUDIT_READ_PURPOSE,
  PLATFORM_DISCLOSURE_SCOPE,
} from './audit-read-scope.helper';
import {
  SECURITY_AUDIT_CAPABILITIES,
  SECURITY_AUDIT_CAPABILITY_GRANTS,
  deniedByDefaultSecurityAuditCapabilities,
  type SecurityAuditCapabilitySource,
} from '../common/capabilities/security-audit.capabilities';
import type { Reflector } from '@nestjs/core';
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
      create: jest
        .fn()
        .mockImplementation(({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({
            id: 'g-1',
            approved_at: null,
            revoked_at: null,
            ...data,
          }),
        ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    audit_disclosure_receipts: {
      create: jest.fn().mockResolvedValue({ id: 'r-1' }),
    },
    $transaction: jest.fn(),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) =>
    fn(prisma),
  );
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
    const service = new AuditAccessGrantService(
      prisma as unknown as PrismaService,
    );
    const view = await service.request(
      { userId: 'ops-1', correlationId: null },
      request,
    );
    expect(view.status).toBe('PENDING_APPROVAL');
    const data = prisma.audit_exceptional_grants.create.mock.calls[0][0].data;
    expect(data.expires_at.getTime() - data.requested_at.getTime()).toBe(
      60 * 60_000,
    );
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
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
      const service = new AuditAccessGrantService(
        prismaMock(pending) as unknown as PrismaService,
      );
      const err = await service
        .approve({ userId: approver, correlationId: null }, 'g-1', {
          tenant_id: TENANT,
        })
        .catch((e: unknown) => e);
      expect((err as HttpException).getResponse()).toMatchObject({
        code: 'AUDIT.GRANT.INVALID',
      });
    }
    const prisma = prismaMock(pending);
    await new AuditAccessGrantService(
      prisma as unknown as PrismaService,
    ).approve({ userId: 'owner-1', correlationId: null }, 'g-1', {
      tenant_id: TENANT,
    });
    expect(
      prisma.audit_exceptional_grants.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: {
        id: 'g-1',
        tenant_id: TENANT,
        approved_at: null,
        revoked_at: null,
      },
      data: { approver_id: 'owner-1' },
    });
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data.kind,
    ).toBe('GRANT_APPROVED');
  });

  it('writes a READ receipt before a tenant principal reads any fact', async () => {
    const prisma = prismaMock();
    await authorizeAuditDisclosure(
      prisma as unknown as PrismaService,
      { holds: () => false },
      {
        req: {
          user: { sub: 'admin-1', tenant_id: TENANT },
          userRoles: ['admin'],
          headers: { 'x-request-id': 'req-9' },
        },
        operation: 'READ',
        capability: null,
        targetTenantId: TENANT,
        route: 'GET /security/audit-logs',
      },
    );
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      kind: 'READ',
      actor_kind: 'TENANT_PRINCIPAL',
      tenant_id: TENANT,
      route: 'GET /security/audit-logs',
      correlation_id: 'req-9',
    });
  });
});

describe('FR-010 platform audit reads are audited by the separate receipt path', () => {
  const ROUTE = 'GET /platform/audit-logs/search';
  const OPERATOR = '55555555-5555-4555-8555-555555555555';

  function guardWith(
    prisma: ReturnType<typeof prismaMock>,
    holds: SecurityAuditCapabilitySource['holds'],
  ) {
    return new AuditDisclosureGuard(
      {
        getAllAndOverride: () => ({ route: ROUTE, scope: 'platform' }),
      } as unknown as Reflector,
      prisma as unknown as PrismaService,
      { holds },
    );
  }

  function ctx(
    user: Record<string, unknown>,
    headers: Record<string, string> = {},
  ) {
    return {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({
          user,
          userRoles: ['platform_admin'],
          headers,
          query: { tenant_id: TENANT },
        }),
      }),
    } as never;
  }

  it('keeps the platform capability deny-by-default (grants table empty)', () => {
    expect(
      SECURITY_AUDIT_CAPABILITY_GRANTS[
        SECURITY_AUDIT_CAPABILITIES.PLATFORM_READ
      ],
    ).toEqual([]);
    expect(
      deniedByDefaultSecurityAuditCapabilities.holds(
        ['platform_admin', 'super_admin'],
        SECURITY_AUDIT_CAPABILITIES.PLATFORM_READ,
      ),
    ).toBe(false);
  });

  it('writes a PLATFORM READ receipt (route, purpose, no payload) before the handler reads', async () => {
    const prisma = prismaMock();
    const allowed = await guardWith(
      prisma,
      (_r, cap) => cap === SECURITY_AUDIT_CAPABILITIES.PLATFORM_READ,
    ).canActivate(ctx({ sub: OPERATOR }, { 'x-request-id': 'req-7' }));
    expect(allowed).toBe(true);
    expect(prisma.audit_disclosure_receipts.create).toHaveBeenCalledTimes(1);
    const { data } = prisma.audit_disclosure_receipts.create.mock.calls[0][0];
    expect(data).toEqual({
      tenant_id: null,
      disclosure_scope: PLATFORM_DISCLOSURE_SCOPE,
      organization_id: null,
      actor_id: OPERATOR,
      actor_kind: 'SUPPORT',
      kind: 'READ',
      route: ROUTE,
      purpose: PLATFORM_AUDIT_READ_PURPOSE,
      correlation_id: 'req-7',
    });
    // No payload, filter value or count is ever copied onto the receipt.
    expect(JSON.stringify(data)).not.toContain(TENANT);
  });

  it('fails closed when the platform receipt cannot be written', async () => {
    const prisma = prismaMock();
    prisma.audit_disclosure_receipts.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    await expect(
      guardWith(prisma, () => true).canActivate(ctx({ sub: OPERATOR })),
    ).rejects.toThrow('db down');
  });

  it('denies without the capability, records a DENIED receipt, and stays identity-opaque', async () => {
    const prisma = prismaMock();
    const err = await guardWith(
      prisma,
      deniedByDefaultSecurityAuditCapabilities.holds,
    )
      .canActivate(ctx({ sub: OPERATOR }))
      .catch((e: unknown) => e);
    expect((err as HttpException).getStatus()).toBe(403);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
    });
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: null,
      disclosure_scope: PLATFORM_DISCLOSURE_SCOPE,
      kind: 'DENIED',
      route: ROUTE,
    });
  });

  it('denies an impersonation session even with the capability, with the same answer', async () => {
    const prisma = prismaMock();
    const err = await guardWith(prisma, () => true)
      .canActivate(ctx({ sub: OPERATOR, impersonationSessionId: 'imp-1' }))
      .catch((e: unknown) => e);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
    });
    expect(
      prisma.audit_disclosure_receipts.create.mock.calls[0][0].data.kind,
    ).toBe('DENIED');
  });

  it('a denial that cannot be receipted still answers the same opaque denial', async () => {
    const prisma = prismaMock();
    prisma.audit_disclosure_receipts.create.mockRejectedValueOnce(
      new Error('db down'),
    );
    const err = await guardWith(prisma, () => false)
      .canActivate(ctx({ sub: OPERATOR }))
      .catch((e: unknown) => e);
    expect((err as HttpException).getResponse()).toMatchObject({
      code: 'AUDIT.EXPORT.NOT_AUTHORIZED',
    });
  });
});
