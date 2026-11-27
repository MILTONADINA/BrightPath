import { CommunicationProviderAdmissionService } from './communication-provider-admission.service';

const TENANT = '11111111-1111-4111-8111-111111111111';

describe('CommunicationProviderAdmissionService uncovered paths', () => {
  it('denies without tenant scope and writes no audit row', async () => {
    const create = jest.fn();
    const prisma = {
      audit_logs: { create },
      provider_operation_decisions: { findMany: jest.fn() },
    };
    const outcome = await new CommunicationProviderAdmissionService(
      prisma as never,
    ).admit({
      tenantId: null,
      organizationId: 'o',
      channel: 'SMS',
      actorId: null,
    } as never);
    expect(outcome).toMatchObject({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(create).not.toHaveBeenCalled();
    expect(prisma.provider_operation_decisions.findMany).not.toHaveBeenCalled();
  });

  it('still returns the denial when the audit write itself fails', async () => {
    const prisma = {
      audit_logs: {
        create: jest.fn().mockRejectedValue(new Error('audit down')),
      },
      provider_operation_decisions: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const outcome = await new CommunicationProviderAdmissionService(
      prisma as never,
    ).admit({
      tenantId: TENANT,
      organizationId: null,
      channel: 'SMS',
      actorId: null,
    } as never);
    expect(outcome).toMatchObject({
      admitted: false,
      reason: 'scope_mismatch',
    });
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });
});
