import { TenantPlatformLifecycleController } from './tenant-platform-lifecycle.controller';

describe('TenantPlatformLifecycleController', () => {
  const provisioning = {
    provision: jest.fn().mockResolvedValue({ id: 't' }),
    status: jest.fn().mockResolvedValue({ state: 'done' }),
  };
  const lifecycle = {
    archive: jest.fn().mockResolvedValue({ state: 'archived' }),
    restore: jest.fn().mockResolvedValue({ state: 'active' }),
  };
  const controller = new TenantPlatformLifecycleController(
    provisioning as never,
    lifecycle as never,
  );
  const req = {
    user: { sub: 'actor-1', tenant_id: 'tenant-1' },
    authorizedRoleRows: [],
  };

  it('forwards provision, status, archive and restore with the operator id', async () => {
    await controller.provision(
      req as never,
      { intent_id: 'idem-test-1' } as never,
    );
    await controller.status({ intentId: 'idem-test-1' } as never);
    await controller.archive(req as never, 'tenant-2', {
      intent_id: 'idem-test-2',
    } as never);
    await controller.restore(req as never, 'tenant-2', {
      intent_id: 'idem-test-3',
    } as never);
    expect(provisioning.provision).toHaveBeenCalledWith('actor-1', {
      intent_id: 'idem-test-1',
    });
    expect(provisioning.status).toHaveBeenCalledWith(
      expect.objectContaining({ catalogueClasses: ['PROVISIONING'] }),
      'idem-test-1',
    );
    expect(lifecycle.archive).toHaveBeenCalledWith('actor-1', 'tenant-2', {
      intent_id: 'idem-test-2',
    });
    expect(lifecycle.restore).toHaveBeenCalledWith('actor-1', 'tenant-2', {
      intent_id: 'idem-test-3',
    });
  });
});
