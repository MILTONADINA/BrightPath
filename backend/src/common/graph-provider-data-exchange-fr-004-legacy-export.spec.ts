/**
 * FR-004 (BP-BLUEPRINT-0458-001) / INV-AUTHZ-001: the legacy export routes are
 * under the BP-EXPORT-001 lifecycle. ADMIN/PRINCIPAL rank alone never exports:
 * export.generate (deny-by-default), a stated purpose and a recipient verified
 * for it are required, each refusal is a typed DomainException with one
 * payload-free `export.refused` audit fact, and nothing is read first.
 */
import { Reflector } from '@nestjs/core';
import * as capabilities from './capabilities/provider-data-exchange.capabilities';
import { ErrorCode } from './errors/error-codes';
import * as orgGuard from './organization-tenant-guard';
import { ExportLifecycleGuard } from '../export/export-lifecycle-guard';

const T = '11111111-1111-4111-8111-111111111111';
const ORG = '22222222-2222-4222-8222-222222222222';
const ACTOR = '33333333-3333-4333-8333-333333333333';
const RCP = '44444444-4444-4444-8444-444444444444';

function context(query: Record<string, unknown>, roles = ['admin']) {
  const req: any = {
    user: { sub: ACTOR, tenant_id: T },
    authorizedRoles: roles,
    query,
  };
  const handler = () => undefined;
  Reflect.defineMetadata('bp_export_lifecycle_dataset', 'students', handler);
  return {
    req,
    ctx: {
      switchToHttp: () => ({ getRequest: () => req }),
      getHandler: () => handler,
      getClass: () => class {},
    } as any,
  };
}

function prismaWith(recipient: unknown = null): any {
  return {
    external_recipients: { findFirst: jest.fn().mockResolvedValue(recipient) },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    students: { findMany: jest.fn(), count: jest.fn() },
  };
}

describe('BP-BLUEPRINT-0458-001 FR-004 legacy exports under BP-EXPORT-001', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses ADMIN/PRINCIPAL without export.generate before any read, audited without payload', async () => {
    const prisma = prismaWith();
    const { ctx } = context(
      { purpose: 'statutory_return', recipient_id: RCP },
      ['admin', 'principal'],
    );
    await expect(
      new ExportLifecycleGuard(prisma, new Reflector()).canActivate(ctx),
    ).rejects.toMatchObject({ code: ErrorCode.EXPORT_CAPABILITY_REQUIRED });
    expect(prisma.external_recipients.findFirst).not.toHaveBeenCalled();
    expect(prisma.students.findMany).not.toHaveBeenCalled();
    const audit = prisma.audit_logs.create.mock.calls[0][0].data;
    expect(audit).toMatchObject({
      action: 'export.refused',
      status: 'denied',
      tenant_id: T,
    });
    expect(Object.keys(audit.changes).sort()).toEqual(
      ['code', 'dataset', 'purpose', 'recipient_id'].sort(),
    );
  });

  describe('with export.generate granted', () => {
    beforeEach(() => {
      jest
        .spyOn(capabilities, 'holdsProviderDataExchangeCapability')
        .mockReturnValue(true);
      jest
        .spyOn(orgGuard, 'resolveActorCapabilityOrganizationId')
        .mockResolvedValue(ORG);
    });

    it('requires a stated purpose and never logs raw input', async () => {
      const prisma = prismaWith();
      const { ctx } = context({
        purpose: '=HYPERLINK("x")',
        recipient_id: RCP,
      });
      await expect(
        new ExportLifecycleGuard(prisma, new Reflector()).canActivate(ctx),
      ).rejects.toMatchObject({
        code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
      });
      const facts = prisma.audit_logs.create.mock.calls[0][0].data.changes;
      expect(facts.purpose).toBeNull();
    });

    it('requires a recipient', async () => {
      const prisma = prismaWith();
      const { ctx } = context({ purpose: 'statutory_return' });
      await expect(
        new ExportLifecycleGuard(prisma, new Reflector()).canActivate(ctx),
      ).rejects.toMatchObject({ code: ErrorCode.RECIPIENT_NOT_VERIFIED });
    });

    it('refuses a recipient not verified for the purpose inside tenant and school', async () => {
      const prisma = prismaWith({
        verification_state: 'verified',
        expires_at: new Date(Date.now() + 86_400_000),
        purposes: ['other_purpose'],
      });
      const { ctx } = context({
        purpose: 'statutory_return',
        recipient_id: RCP,
      });
      await expect(
        new ExportLifecycleGuard(prisma, new Reflector()).canActivate(ctx),
      ).rejects.toMatchObject({ code: ErrorCode.RECIPIENT_NOT_VERIFIED });
      expect(
        prisma.external_recipients.findFirst.mock.calls[0][0].where,
      ).toMatchObject({
        tenant_id: T,
        organization_id: ORG,
        id: RCP,
      });
      expect(prisma.audit_logs.create.mock.calls[0][0].data.school_id).toBe(
        ORG,
      );
    });

    it('stays disabled in release 1 even for a verified recipient (no approved allowlist)', async () => {
      const prisma = prismaWith({
        verification_state: 'verified',
        expires_at: new Date(Date.now() + 86_400_000),
        purposes: ['statutory_return'],
      });
      const { ctx, req } = context({
        purpose: 'statutory_return',
        recipient_id: RCP,
      });
      await expect(
        new ExportLifecycleGuard(prisma, new Reflector()).canActivate(ctx),
      ).rejects.toMatchObject({
        code: ErrorCode.EXPORT_PURPOSE_NOT_AUTHORIZED,
      });
      expect(req.exportLifecycle).toBeUndefined();
    });
  });
});
