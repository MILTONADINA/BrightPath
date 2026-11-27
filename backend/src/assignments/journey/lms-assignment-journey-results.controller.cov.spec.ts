import { LmsAssignmentJourneyResultsController } from './lms-assignment-journey-results.controller';

const req = { user: { sub: 'grader-1', tenant_id: 'tenant-test-1' } };

describe('LmsAssignmentJourneyResultsController', () => {
  const results = {
    record: jest
      .fn()
      .mockResolvedValue({
        replayed: false,
        body: { resultId: 'r1', resultVersion: 1, state: 'SAVED' },
      }),
    history: jest.fn().mockResolvedValue({ items: [{ resultVersion: 1 }] }),
  };
  const graderList = { list: jest.fn().mockResolvedValue({ items: [] }) };
  const controller = new LmsAssignmentJourneyResultsController(
    results as never,
    graderList as never,
  );
  const response = { setHeader: jest.fn(), status: jest.fn() };

  it('lists attempts and result history scoped to the tenant', async () => {
    await expect(
      controller.attempts(
        'asg-1',
        { limit: 25 } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({ items: [] });
    expect(graderList.list).toHaveBeenCalledWith(
      'tenant-test-1',
      'grader-1',
      'asg-1',
      { limit: 25 },
    );
    await expect(
      controller.history(
        'attempt-1',
        { cursor: 'c1' } as never,
        req as never,
        response as never,
      ),
    ).resolves.toEqual({
      items: [{ resultVersion: 1 }],
    });
    expect(results.history).toHaveBeenCalledWith(
      'tenant-test-1',
      'grader-1',
      'attempt-1',
      { cursor: 'c1' },
    );
  });

  it('records a result and answers 201', async () => {
    const dto = { intent_id: 'idem-test-1', score: '10', action: 'SAVE' };
    await expect(
      controller.record(
        'attempt-1',
        dto as never,
        req as never,
        response as never,
      ),
    ).resolves.toMatchObject({ resultId: 'r1' });
    expect(results.record).toHaveBeenCalledWith(
      'tenant-test-1',
      'grader-1',
      'attempt-1',
      dto,
    );
    expect(response.status).toHaveBeenCalledWith(201);
  });
});
