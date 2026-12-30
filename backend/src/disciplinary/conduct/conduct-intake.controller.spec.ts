import { ConductIntakeController } from './conduct-intake.controller';
import * as throttle from './conduct-throttle';

describe('ConductIntakeController', () => {
  const intake = { recordAllegation: jest.fn() };
  const prisma = {};
  const rateLimit = {};
  const controller = new ConductIntakeController(
    intake as never,
    prisma as never,
    rateLimit as never,
  );
  let budget: jest.SpyInstance;
  beforeEach(() => {
    jest.resetAllMocks();
    budget = jest.spyOn(throttle, 'assertConductSchoolIntakeBudget');
  });
  afterEach(() => budget.mockRestore());

  it('meters the school budget before recording the allegation', async () => {
    budget.mockResolvedValue(undefined);
    intake.recordAllegation.mockResolvedValue('allegation');
    const res = {} as never;
    const dto = { student_id: 's1' } as never;
    const out = await controller.recordAllegation(
      dto,
      { user: { tenant_id: 't1', sub: 'a1' } } as never,
      res,
    );
    expect(out).toBe('allegation');
    expect(budget).toHaveBeenCalledWith(
      prisma,
      rateLimit,
      res,
      't1',
      'a1',
      's1',
    );
    expect(budget.mock.invocationCallOrder[0]).toBeLessThan(
      intake.recordAllegation.mock.invocationCallOrder[0],
    );
    expect(intake.recordAllegation).toHaveBeenCalledWith('t1', 'a1', dto);
  });

  it('does not record when the budget is exhausted', async () => {
    budget.mockRejectedValue(new Error('too many'));
    await expect(
      controller.recordAllegation(
        { student_id: 's1' } as never,
        { user: { tenant_id: 't1', sub: 'a1' } } as never,
        {} as never,
      ),
    ).rejects.toThrow('too many');
    expect(intake.recordAllegation).not.toHaveBeenCalled();
  });

  it('rejects a request without tenant identity', async () => {
    await expect(
      controller.recordAllegation(
        {} as never,
        { user: undefined } as never,
        {} as never,
      ),
    ).rejects.toThrow();
    expect(budget).not.toHaveBeenCalled();
  });
});
