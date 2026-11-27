import { LmsAssignmentJourneyLatenessController } from './lms-assignment-journey-lateness.controller';

describe('LmsAssignmentJourneyLatenessController', () => {
  it('lists facts for the session tenant and sets no-store', async () => {
    const facts = {
      list: jest.fn().mockResolvedValue({ items: [{ version: 1 }] }),
    };
    const controller = new LmsAssignmentJourneyLatenessController(
      facts as never,
    );
    const response = { setHeader: jest.fn() };
    const req = { user: { sub: 'staff-1', tenant_id: 'tenant-test-1' } };
    await expect(
      controller.list(
        'attempt-1',
        { limit: 20 } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({
      items: [{ version: 1 }],
    });
    expect(facts.list).toHaveBeenCalledWith(
      'tenant-test-1',
      'staff-1',
      'attempt-1',
      { limit: 20 },
    );
    expect(response.setHeader).toHaveBeenCalled();
  });
});
