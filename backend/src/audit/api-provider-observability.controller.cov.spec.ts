import { ErrorCode } from '../common/errors/error-codes';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';

function build(allowed: boolean) {
  const observability = {
    signalSnapshot: jest.fn().mockReturnValue({ counters: {} }),
  };
  const budgets = { reserve: jest.fn().mockResolvedValue({ allowed }) };
  const controller = new ApiProviderObservabilityController(
    observability as never,
    budgets as never,
  );
  return { controller, observability, budgets };
}
const req = { user: { sub: 'op-1', tenant_id: 't1' } };

describe('ApiProviderObservabilityController', () => {
  it('meters signal reads and returns the aggregate snapshot', async () => {
    const { controller, observability, budgets } = build(true);
    await expect(controller.signals(req)).resolves.toEqual({ counters: {} });
    expect(budgets.reserve.mock.calls[0][0].operation).toBe('ops.signals.read');
    expect(observability.signalSnapshot).toHaveBeenCalledTimes(1);
  });

  it('refuses with the budget-exceeded code and reads nothing when the budget is spent', async () => {
    const { controller, observability } = build(false);
    await expect(controller.signals(req)).rejects.toMatchObject({
      code: ErrorCode.ABUSE_BUDGET_EXCEEDED,
    });
    expect(observability.signalSnapshot).not.toHaveBeenCalled();
  });
});
