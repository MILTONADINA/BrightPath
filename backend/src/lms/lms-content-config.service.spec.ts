import { LmsContentConfigService } from './lms-content-config.service';

const ENTRY = {
  host: 'learn.example.org',
  allow_subdomains: false,
  path_prefix: '/',
  redirect_policy: 'none',
  tracking_params_allowed: false,
  age_safety_status: 'approved',
  accessibility_status: 'approved',
  link_status: 'available',
  alternative_url: null,
};

function build(registryBySchool: Record<string, unknown[]>) {
  const prisma: any = {
    lms_capability_profile: {
      findMany: jest.fn().mockResolvedValue([
        { capability: 'materials', enabled: true, outcome_id: 'OUT-1' },
        { capability: 'quiz', enabled: true, outcome_id: 'OUT-1' },
      ]),
    },
    lms_governance_versions: { findFirst: jest.fn() },
    lms_external_resource_registry: {
      findMany: jest.fn(
        async ({ where }: any) => registryBySchool[where.organization_id] ?? [],
      ),
    },
    organizations: {
      findMany: jest
        .fn()
        .mockResolvedValue(Object.keys(registryBySchool).map((id) => ({ id }))),
    },
  };
  return { prisma, service: new LmsContentConfigService(prisma) };
}

describe('LmsContentConfigService', () => {
  it('FR-001 / FR-002: capabilities lists only what the tenant profile projection enables, tenant-scoped, and unknown names enable nothing', async () => {
    const { prisma, service } = build({});
    await expect(service.capabilities('t1')).resolves.toEqual(['materials']);
    expect(
      prisma.lms_capability_profile.findMany.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: 't1',
      enabled: true,
    });
  });

  it('FR-007 / US-66.4: validate accepts an approved link and never fetches it', async () => {
    const fetchSpy = jest.spyOn(globalThis, 'fetch');
    const { service } = build({ 'school-a': [ENTRY] });
    await expect(
      service.validateExternal(
        't1',
        { tenantWide: false, organizationIds: ['school-a'] },
        'https://learn.example.org/a',
      ),
    ).resolves.toEqual({
      accepted: true,
      reason: null,
      normalized_url: 'https://learn.example.org/a',
    });
    await expect(
      service.validateExternal(
        't1',
        { tenantWide: false, organizationIds: ['school-a'] },
        'https://learn.example.org/a?next=https://tracker.invalid/x',
      ),
    ).resolves.toEqual({
      accepted: false,
      reason: 'EXTERNAL_REDIRECT',
      normalized_url: null,
    });
    expect(fetchSpy).not.toHaveBeenCalled();
    fetchSpy.mockRestore();
  });

  it('FR-007: the empty registry refuses every link, and a school outside the caller scope contributes nothing', async () => {
    const empty = build({ 'school-a': [] });
    await expect(
      empty.service.validateExternal(
        't1',
        { tenantWide: false, organizationIds: ['school-a'] },
        'https://learn.example.org/a',
      ),
    ).resolves.toMatchObject({
      accepted: false,
      reason: 'EXTERNAL_NOT_APPROVED',
    });

    const other = build({ 'school-a': [], 'school-b': [ENTRY] });
    await expect(
      other.service.validateExternal(
        't1',
        { tenantWide: false, organizationIds: ['school-a'] },
        'https://learn.example.org/a',
      ),
    ).resolves.toMatchObject({ accepted: false });
    expect(
      other.prisma.lms_external_resource_registry.findMany.mock.calls.map(
        (c: any) => c[0].where,
      ),
    ).toEqual([{ tenant_id: 't1', organization_id: 'school-a' }]);
  });

  it('FR-007: a tenant-wide author is checked against every school of the tenant, tenant-scoped', async () => {
    const { prisma, service } = build({ 'school-a': [], 'school-b': [ENTRY] });
    await expect(
      service.validateExternal(
        't1',
        { tenantWide: true, organizationIds: [] },
        'https://learn.example.org/a',
      ),
    ).resolves.toMatchObject({ accepted: true });
    expect(prisma.organizations.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 't1',
    });
  });
});
