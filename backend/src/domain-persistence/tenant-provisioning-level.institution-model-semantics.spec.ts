/**
 * BP-INSTITUTION-MODEL-SEMANTICS-001 for feature 14 tenant provisioning. The
 * spec's ProvisionTenantDto has no institution level and institution_type is
 * not the level vocabulary, so the aggregate writes schools.level = null (fail
 * closed) rather than a guessed mapping; institution_type stays schools.type.
 */
import { writeProvisioningAggregate } from './tenant-provisioning-aggregate.helper';

describe('BP-INSTITUTION-MODEL-SEMANTICS-001 provisioning never guesses schools.level', () => {
  it('BP-INSTITUTION-MODEL-SEMANTICS-001 the provisioned school leaf has a null level and keeps institution_type as type', async () => {
    const tx = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
      tenants: { create: jest.fn().mockResolvedValue({ id: 'tenant-1' }) },
      organizations: { create: jest.fn().mockResolvedValue({ id: 'org-1' }) },
      schools: { create: jest.fn().mockResolvedValue({ id: 'school-1' }) },
      user_roles: { create: jest.fn() },
      tenant_provisioning_intents: { update: jest.fn() },
    };
    await writeProvisioningAggregate(tx as never, {
      intentRowId: 'row-1',
      intentId: '00000000-0000-4000-8000-0000000000ab',
      subject: '00000000-0000-4000-8000-0000000000aa',
      dto: {
        institution_type: 'secondary',
        institution_name: 'Fixture School',
      } as never,
      preset: { id: 'KE', currency: 'KES', timezone: 'Africa/Nairobi' },
      operatorId: 'op-1',
    });
    expect(tx.schools.create).toHaveBeenCalledWith({
      data: {
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        name: 'Fixture School',
        type: 'secondary',
        level: null,
      },
    });
  });
});
