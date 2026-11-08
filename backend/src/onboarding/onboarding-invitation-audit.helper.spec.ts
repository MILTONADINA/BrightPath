import { recordInvitationAcceptanceAudit } from './onboarding-invitation-audit.helper';
import type { PrismaService } from '../prisma/prisma.service';

describe('recordInvitationAcceptanceAudit school attribution', () => {
  const makePrisma = () => {
    const create = jest.fn().mockResolvedValue({ id: 'audit-1' });
    return {
      prisma: { audit_logs: { create } } as unknown as PrismaService,
      create,
    };
  };
  const logger = { warn: jest.fn() };
  const base = {
    auditUserId: 'user-1',
    acceptedRole: 'teacher',
    organizationId: 'school-1',
  };

  it('writes the invitation school_id (server-side row value) onto the audit row', async () => {
    const { prisma, create } = makePrisma();
    await recordInvitationAcceptanceAudit(prisma, logger, {
      ...base,
      invitation: {
        id: 'inv-1',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        invited_by: 'admin-1',
      },
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: 'tenant-1',
          resource_type: 'invitation',
          school_id: 'school-1',
        }),
      }),
    );
  });

  it('attributes the audit row to the role organization, not the invitation school column', async () => {
    const { prisma, create } = makePrisma();
    await recordInvitationAcceptanceAudit(prisma, logger, {
      ...base,
      organizationId: 'school-2',
      invitation: {
        id: 'inv-3',
        tenant_id: 'tenant-1',
        school_id: 'school-1',
        invited_by: 'admin-1',
      },
    });
    expect(create.mock.calls[0][0].data.school_id).toBe('school-2');
  });

  it('records the school for an organization_id-only invitation (school_id unset)', async () => {
    const { prisma, create } = makePrisma();
    await recordInvitationAcceptanceAudit(prisma, logger, {
      ...base,
      organizationId: 'school-1',
      invitation: { id: 'inv-4', tenant_id: 'tenant-1', invited_by: 'admin-1' },
    });
    expect(create.mock.calls[0][0].data.school_id).toBe('school-1');
  });

  it('writes null (not a guessed school) when the role carries no organization', async () => {
    const { prisma, create } = makePrisma();
    await recordInvitationAcceptanceAudit(prisma, logger, {
      ...base,
      organizationId: null,
      invitation: { id: 'inv-2', tenant_id: 'tenant-1', invited_by: 'admin-1' },
    });
    expect(create.mock.calls[0][0].data.school_id).toBeNull();
  });
});
