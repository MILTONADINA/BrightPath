import { TenantConfigVersionService } from './tenant-config-version.service';
import { TENANT_CONFIG_KEY_REGISTRY } from './tenant-config-registry.helper';
import { rolesForDomainPersistenceCapability } from '../common/capabilities/domain-persistence.capabilities';

const TENANT = '00000000-0000-4000-8000-0000000000a1';
const SCHOOL = '00000000-0000-4000-8000-0000000000b1';
const ACTOR = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f2';

function harness() {
  const prisma = {
    organizations: { findFirst: jest.fn().mockResolvedValue({ id: SCHOOL }) },
    tenant_config_versions: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn(),
    },
    platform_catalogue: { update: jest.fn() },
    $transaction: jest.fn(),
  };
  const audit = { logAwait: jest.fn() };
  return {
    service: new TenantConfigVersionService(prisma as never, audit as never),
    prisma,
  };
}

const actor = {
  tenantId: TENANT,
  actorId: ACTOR,
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};
const dto = {
  value: { label: 'x' },
  base_version: 0,
  organization_id: SCHOOL,
  intent_id: INTENT,
};

describe('BP-TENANT-CONFIG-VERSION-001 tenant configuration versions', () => {
  it('has no registered key and no write grant until they are decided', () => {
    expect(Object.keys(TENANT_CONFIG_KEY_REGISTRY)).toEqual([]);
    expect(
      rolesForDomainPersistenceCapability('settings.config.write'),
    ).toEqual([]);
  });

  it('refuses an unregistered key without writing anything', async () => {
    const h = harness();
    await expect(
      h.service.put(actor, 'calendar.terms', dto),
    ).rejects.toMatchObject({
      response: { code: 'TENANT.CONFIG.KEY_UNKNOWN' },
    });
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.prisma.platform_catalogue.update).not.toHaveBeenCalled();
  });

  it('denies a school outside the caller scope before disclosure', async () => {
    const h = harness();
    await expect(
      h.service.put(
        { ...actor, scope: { tenantWide: false, organizationIds: [] } },
        'k',
        dto,
      ),
    ).rejects.toMatchObject({
      response: { code: 'PERSISTENCE.RESOURCE.NOT_FOUND' },
    });
  });

  it('missing tenant or school scope never selects an override', async () => {
    const h = harness();
    await expect(
      h.service.effectiveOn(
        { tenantId: null, organizationId: SCHOOL },
        'k',
        new Date('2026-01-01'),
      ),
    ).resolves.toBeNull();
    expect(h.prisma.tenant_config_versions.findFirst).not.toHaveBeenCalled();
  });

  it('reads the version effective on a historical civil day', async () => {
    const h = harness();
    h.prisma.tenant_config_versions.findFirst.mockResolvedValueOnce({
      key: 'k',
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version: 1,
      schema_version: 1,
      effective_from: new Date('2026-01-01T00:00:00Z'),
      value: { label: 'old' },
      request_digest: 'd',
    });
    const view = await h.service.effectiveOn(
      { tenantId: TENANT, organizationId: SCHOOL },
      'k',
      new Date('2026-03-01'),
    );
    expect(view).toMatchObject({ version: 1, effective_from: '2026-01-01' });
    expect(h.prisma.tenant_config_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          effective_from: { lte: new Date('2026-03-01') },
        }),
      }),
    );
  });
});
