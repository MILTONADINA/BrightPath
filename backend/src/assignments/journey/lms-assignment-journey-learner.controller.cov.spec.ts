import { LmsAssignmentJourneyLearnerController } from './lms-assignment-journey-learner.controller';

const req = { user: { sub: 'learner-1', tenant_id: 'tenant-test-1' } };

describe('LmsAssignmentJourneyLearnerController', () => {
  const attempts = {
    publishedVersion: jest.fn().mockResolvedValue({ version: 3 }),
    listMine: jest.fn().mockResolvedValue({ items: [{ id: 'a1' }] }),
  };
  const results = {
    learnerResults: jest.fn().mockResolvedValue({ items: [] }),
    markRead: jest.fn().mockResolvedValue(undefined),
  };
  const controller = new LmsAssignmentJourneyLearnerController(
    attempts as never,
    results as never,
  );
  const response = { setHeader: jest.fn() };

  it('reads the published version, own attempts and own results for the caller', async () => {
    await expect(
      controller.publishedVersion('asg-1', req as never, response as never),
    ).resolves.toEqual({ version: 3 });
    expect(attempts.publishedVersion).toHaveBeenCalledWith(
      'tenant-test-1',
      'learner-1',
      'asg-1',
    );
    await expect(
      controller.myAttempts(
        'asg-1',
        { limit: 5 } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({
      items: [{ id: 'a1' }],
    });
    expect(attempts.listMine).toHaveBeenCalledWith(
      'tenant-test-1',
      'learner-1',
      'asg-1',
      { limit: 5 },
    );
    await expect(
      controller.myResults('asg-1', req as never, response as never),
    ).resolves.toEqual({ items: [] });
    expect(results.learnerResults).toHaveBeenCalledWith(
      'tenant-test-1',
      'learner-1',
      'asg-1',
    );
    expect(response.setHeader).toHaveBeenCalled();
  });

  it('records a read receipt for the verified learner', async () => {
    await expect(
      controller.markRead('result-1', req as never),
    ).resolves.toBeUndefined();
    expect(results.markRead).toHaveBeenCalledWith(
      'tenant-test-1',
      'learner-1',
      'result-1',
    );
  });
});
