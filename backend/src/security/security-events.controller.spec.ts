import { SecurityEventsController } from './security-events.controller';
import { SKIP_ROLES_KEY } from '../auth/skip-roles.decorator';

describe('SecurityEventsController', () => {
  it('admits every authenticated role to the self-attributed producer', () => {
    expect(
      Reflect.getMetadata(
        SKIP_ROLES_KEY,
        SecurityEventsController.prototype.logEvent,
      ),
    ).toBe(true);
  });

  it('records the server-observed request IP, never a body claim', async () => {
    const security = {
      assertUserInTenant: jest.fn(),
      logSecurityEvent: jest.fn().mockResolvedValue({ id: 'event-1' }),
    };
    const controller = new SecurityEventsController(security as never);

    await controller.logEvent(
      {
        event_type: 'role-change',
        description: 'role changed',
        ip_address: '203.0.113.99',
      } as never,
      {
        ip: '198.51.100.7',
        user: { sub: 'user-1', tenant_id: 'tenant-1' },
      } as never,
    );

    expect(security.logSecurityEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        tenant_id: 'tenant-1',
        user_id: 'user-1',
        ip_address: '198.51.100.7',
      }),
    );
  });
});
