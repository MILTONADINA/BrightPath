import { AuditIntegrityController } from './audit-integrity.controller';

describe('AuditIntegrityController', () => {
  const events = { search: jest.fn().mockResolvedValue({ data: [] }) };
  const integrity = { verify: jest.fn().mockResolvedValue({ verified: true }) };
  const controller = new AuditIntegrityController(
    events as never,
    integrity as never,
  );
  const operator = {
    user: { sub: 'user-1' },
    authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
    organizationScope: { organizationIds: [] },
  };

  it('searches as a global operator when the session has no tenant', async () => {
    await controller.search({} as never, operator as never);
    expect(events.search).toHaveBeenCalledWith(
      expect.objectContaining({
        principalId: 'user-1',
        operator: true,
        tenantId: null,
      }),
      {},
    );
  });

  it('verifies the chain for the same operator', async () => {
    await controller.verify({} as never, operator as never);
    expect(integrity.verify).toHaveBeenCalledWith(
      expect.objectContaining({ principalId: 'user-1', operator: true }),
      {},
    );
  });

  it('does not treat a tenant-scoped admin as a global operator', async () => {
    await controller.search(
      {} as never,
      {
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
        authorizedRoleRows: [{ role: 'platform_admin', organization_id: null }],
      } as never,
    );
    expect(events.search).toHaveBeenCalledWith(
      expect.objectContaining({ operator: false, tenantId: 'tenant-1' }),
      {},
    );
  });
});
