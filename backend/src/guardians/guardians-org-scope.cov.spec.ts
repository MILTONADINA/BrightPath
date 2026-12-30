import { resolveGuardianListScope } from './guardians-org-scope.helper';

const ORG = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const prisma = (found: unknown = { id: ORG }) =>
  ({
    organizations: {
      count: jest.fn().mockResolvedValue(1),
      findFirst: jest.fn().mockResolvedValue(found),
    },
  }) as any;

describe('resolveGuardianListScope fail-closed paths', () => {
  it('refuses a call that carries no actor organization scope', async () => {
    const p = prisma();
    await expect(
      resolveGuardianListScope(p, 'tn', ORG, undefined),
    ).rejects.toThrow('Guardian organization scope is required');
    expect(p.organizations.findFirst).not.toHaveBeenCalled();
  });

  it('defaults a single-school actor to that school and verifies it inside the tenant', async () => {
    const p = prisma();
    const out = await resolveGuardianListScope(p, 'tn', null, {
      tenantWide: false,
      organizationIds: [ORG],
    });
    expect(p.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: ORG, tenant_id: 'tn' },
      select: { id: true },
    });
    expect(out.where).toMatchObject({ tenant_id: 'tn' });
  });

  it('answers Organization not found for a school outside the actor scope, without a lookup', async () => {
    const p = prisma();
    await expect(
      resolveGuardianListScope(p, 'tn', OTHER, {
        tenantWide: false,
        organizationIds: [ORG],
      }),
    ).rejects.toThrow('Organization not found');
    expect(p.organizations.findFirst).not.toHaveBeenCalled();
  });
});
