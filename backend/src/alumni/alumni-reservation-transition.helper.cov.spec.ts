import { consumedUnits } from './alumni-reservation-transition.helper';

describe('consumedUnits', () => {
  it('adds reserved guests to consuming participant reservations', async () => {
    const tx = {
      alumni_event_reservations: { count: jest.fn().mockResolvedValue(2) },
      alumni_event_guests: { count: jest.fn().mockResolvedValue(3) },
    };
    const ctx = { tenantId: 'tenant-test-1' };
    await expect(consumedUnits(tx as never, ctx as never, 'evt-1', 'org-test-1')).resolves.toBe(5);
    expect(tx.alumni_event_reservations.count).toHaveBeenCalledWith({
      where: expect.objectContaining({
        tenant_id: 'tenant-test-1',
        organization_id: 'org-test-1',
        event_id: 'evt-1',
      }),
    });
  });
});
