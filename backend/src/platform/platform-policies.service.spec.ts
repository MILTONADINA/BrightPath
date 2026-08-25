import { ForbiddenException } from '@nestjs/common';
import { PlatformPoliciesService } from './platform-policies.service';

describe('PlatformPoliciesService organization scope', () => {
  const tenantId = 'tenant-1';
  const schoolScope = {
    tenantWide: false,
    organizationIds: ['school-a', 'school-b'],
  };
  const tenantWide = { tenantWide: true, organizationIds: [] };
  const organizations = { findFirst: jest.fn() };
  const policy_templates = {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    deleteMany: jest.fn(),
  };
  const prisma = {
    organizations,
    policy_templates,
    $transaction: jest.fn(async (work: (tx: unknown) => Promise<unknown>) =>
      work(prisma),
    ),
  };
  const service = new PlatformPoliciesService(prisma as never);
  const createDto = {
    organization_id: 'school-b',
    template_type: 'grading',
    name: 'Grading Policy',
    description: 'School B policy',
    template_data: { pass_mark: 50 },
  };

  beforeEach(() => jest.clearAllMocks());

  it('fails closed before any query when tenant or role-row scope is absent', async () => {
    await expect(service.getPolicies(tenantId)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.getPolicies('', schoolScope)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(policy_templates.findMany).not.toHaveBeenCalled();
  });

  it('lists only policies in every authorized school, still bound to the tenant', async () => {
    policy_templates.findMany.mockResolvedValue([{ id: 'policy-b' }]);

    await expect(service.getPolicies(tenantId, schoolScope)).resolves.toEqual([
      { id: 'policy-b' },
    ]);
    expect(policy_templates.findMany).toHaveBeenCalledWith({
      where: {
        organizations: { is: { tenant_id: tenantId } },
        organization_id: { in: ['school-a', 'school-b'] },
      },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  });

  it('preserves an explicit tenant-wide policy read without dropping tenant scope', async () => {
    policy_templates.findMany.mockResolvedValue([]);

    await service.getPolicies(tenantId, tenantWide);

    expect(policy_templates.findMany.mock.calls[0][0].where).toEqual({
      organizations: { is: { tenant_id: tenantId } },
    });
  });

  it('creates in the exact validated body organization when the caller covers it', async () => {
    organizations.findFirst.mockResolvedValue({ id: 'school-b' });
    policy_templates.create.mockResolvedValue({ id: 'policy-new' });

    await expect(
      service.createPolicy(tenantId, 'actor-1', createDto, schoolScope),
    ).resolves.toEqual({ id: 'policy-new' });

    expect(organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-b', tenant_id: tenantId },
      select: { id: true },
    });
    expect(policy_templates.create).toHaveBeenCalledWith({
      data: {
        organization_id: 'school-b',
        policy_type: 'grading',
        policy_key: 'Grading Policy',
        policy_value: {
          name: 'Grading Policy',
          description: 'School B policy',
          pass_mark: 50,
          created_by: 'actor-1',
        },
        is_active: true,
      },
    });
  });

  it('rejects a foreign-school create before resolving or writing it', async () => {
    await expect(
      service.createPolicy(
        tenantId,
        'actor-1',
        { ...createDto, organization_id: 'school-c' },
        schoolScope,
      ),
    ).rejects.toThrow('not scoped to that policy school');
    expect(organizations.findFirst).not.toHaveBeenCalled();
    expect(policy_templates.create).not.toHaveBeenCalled();
  });

  it('rejects an authorized-looking id absent from the caller tenant', async () => {
    organizations.findFirst.mockResolvedValue(null);

    await expect(
      service.createPolicy(tenantId, 'actor-1', createDto, schoolScope),
    ).rejects.toThrow('Policy organization is unavailable');
    expect(policy_templates.create).not.toHaveBeenCalled();
  });

  it('resolves and updates the policy organization inside one scoped transaction', async () => {
    policy_templates.findFirst.mockResolvedValue({
      id: 'policy-b',
      organization_id: 'school-b',
      policy_key: 'Old',
      policy_value: null,
    });
    organizations.findFirst.mockResolvedValue({ id: 'school-b' });
    policy_templates.update.mockResolvedValue({
      id: 'policy-b',
      policy_key: 'New',
    });

    await expect(
      service.updatePolicy(
        'policy-b',
        tenantId,
        { name: 'New', description: 'Updated' },
        schoolScope,
      ),
    ).resolves.toEqual({ id: 'policy-b', policy_key: 'New' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(policy_templates.findFirst).toHaveBeenNthCalledWith(1, {
      where: {
        id: 'policy-b',
        organizations: { is: { tenant_id: tenantId } },
      },
    });
    expect(policy_templates.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'policy-b', organization_id: 'school-b' },
        data: expect.objectContaining({
          policy_key: 'New',
          policy_value: { name: 'New', description: 'Updated' },
        }),
      }),
    );
  });

  it('rejects a foreign-school policy after tenant lookup and before mutation', async () => {
    policy_templates.findFirst.mockResolvedValue({
      id: 'policy-c',
      organization_id: 'school-c',
      policy_key: 'Foreign',
      policy_value: {},
    });

    await expect(
      service.updatePolicy(
        'policy-c',
        tenantId,
        { name: 'Hijacked' },
        schoolScope,
      ),
    ).rejects.toThrow('not scoped to that policy school');
    expect(policy_templates.update).not.toHaveBeenCalled();
  });

  it('deletes only the transaction-resolved policy and organization pair', async () => {
    policy_templates.findFirst.mockResolvedValue({
      organization_id: 'school-a',
    });
    organizations.findFirst.mockResolvedValue({ id: 'school-a' });
    policy_templates.deleteMany.mockResolvedValue({ count: 1 });

    await expect(
      service.deletePolicy('policy-a', tenantId, schoolScope),
    ).resolves.toEqual({ success: true });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(policy_templates.deleteMany).toHaveBeenCalledWith({
      where: { id: 'policy-a', organization_id: 'school-a' },
    });
  });
});
