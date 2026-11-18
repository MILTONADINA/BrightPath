import { LibraryLicencesController } from './library-licences.controller';

jest.mock('../common/organization-tenant-guard', () => ({
  resolveActorCapabilityOrganizationId: jest.fn(async () => 'school-1'),
}));

describe('LibraryLicencesController', () => {
  const licences = {
    listLicences: jest.fn(async () => ({ data: [] })),
    registerLicence: jest.fn(async () => ({ id: 'lic-1' })),
    changeLicence: jest.fn(async () => ({ id: 'lic-1' })),
  };
  const prisma = { tag: 'prisma' };
  const controller = new LibraryLicencesController(
    licences as never,
    prisma as never,
  );
  const req = { user: { tenant_id: 'tenant-1', sub: 'actor-1' } };

  it('lists licences for the caller', async () => {
    const query = { limit: 20 };
    await expect(
      controller.listLicences(query as never, req as never),
    ).resolves.toEqual({ data: [] });
    expect(licences.listLicences).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      query,
    );
  });

  it('registers a licence in the actor school when the body omits one', async () => {
    await controller.registerLicence(
      { entitlement_ref: 'ent-1', intent_id: 'idem-test-1' } as never,
      req as never,
    );
    expect(licences.registerLicence).toHaveBeenCalledWith(
      {
        entitlement_ref: 'ent-1',
        intent_id: 'idem-test-1',
        organization_id: 'school-1',
      },
      'tenant-1',
      'actor-1',
    );
  });

  it('changes a licence for the caller tenant and actor', async () => {
    const body = { expected_version: 2, intent_id: 'idem-test-2' };
    await expect(
      controller.changeLicence('lic-1', body as never, req as never),
    ).resolves.toEqual({ id: 'lic-1' });
    expect(licences.changeLicence).toHaveBeenCalledWith(
      'lic-1',
      'tenant-1',
      'actor-1',
      body,
    );
  });
});
