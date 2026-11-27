import { LmsAssignmentJourneyController } from './lms-assignment-journey.controller';

const req = {
  user: { sub: 'actor-test-1', tenant_id: 'tenant-test-1' },
  headers: { 'idempotency-key': 'idem-test-1' },
};

function res() {
  return { setHeader: jest.fn(), status: jest.fn() };
}

describe('LmsAssignmentJourneyController methods', () => {
  const publications = {
    publish: jest
      .fn()
      .mockResolvedValue({ replayed: false, body: { publicationId: 'pub-1' } }),
    listDeliveries: jest.fn().mockResolvedValue({ items: [] }),
  };
  const lateness = {
    review: jest.fn().mockResolvedValue({ replayed: true, body: { fact: 2 } }),
  };
  const deliveryRetry = {
    retry: jest.fn().mockResolvedValue({ deliveryId: 'd1', state: 'PENDING' }),
  };
  const controller = new LmsAssignmentJourneyController(
    publications as never,
    lateness as never,
    deliveryRetry as never,
  );

  it('publishes with the idempotency header and answers 201 for a new effect', async () => {
    const response = res();
    await expect(
      controller.publish(
        'asg-1',
        { intent_id: 'idem-test-1', version: 0 } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({
      publicationId: 'pub-1',
    });
    expect(publications.publish).toHaveBeenCalledWith(
      'tenant-test-1',
      'actor-test-1',
      'asg-1',
      expect.anything(),
      'idem-test-1',
    );
    expect(response.status).toHaveBeenCalledWith(201);
  });

  it('lists deliveries and retries one delivery for the same tenant', async () => {
    const response = res();
    await expect(
      controller.deliveries(
        'asg-1',
        'pub-1',
        { limit: 10 } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({ items: [] });
    expect(publications.listDeliveries).toHaveBeenCalledWith(
      'tenant-test-1',
      'actor-test-1',
      'asg-1',
      'pub-1',
      { limit: 10 },
    );
    expect(response.setHeader).toHaveBeenCalled();
    await expect(
      controller.retryDelivery(
        'asg-1',
        'pub-1',
        'd1',
        { intent_id: 'idem-test-1' } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({ deliveryId: 'd1', state: 'PENDING' });
    expect(deliveryRetry.retry).toHaveBeenCalledWith(
      'tenant-test-1',
      'actor-test-1',
      { assignmentId: 'asg-1', publicationId: 'pub-1', deliveryId: 'd1' },
      { intent_id: 'idem-test-1' },
    );
  });

  it('reviews lateness and answers 200 on replay', async () => {
    const response = res();
    await expect(
      controller.reviewLateness(
        'attempt-1',
        { outcome: 'ACCEPT' } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({
      fact: 2,
    });
    expect(lateness.review).toHaveBeenCalledWith(
      'tenant-test-1',
      'actor-test-1',
      'attempt-1',
      { outcome: 'ACCEPT' },
    );
    expect(response.status).toHaveBeenCalledWith(200);
  });
});
