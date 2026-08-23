import { SecurityEventsController } from './security-events.controller';

describe('SecurityEventsController', () => {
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
      expect.objectContaining({ ip_address: '198.51.100.7' }),
    );
  });
});
