import { ErrorCode } from '../common/errors/error-codes';
import { ApiProviderObservabilityController } from './api-provider-observability.controller';

function build(allowed: boolean) {
  const observability = {
    listOperationEvidence: jest.fn().mockResolvedValue({ data: [] }),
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
  it('meters evidence reads per principal on the control plane, then reads', async () => {
    const { controller, observability, budgets } = build(true);
    const query = { limit: 5 } as never;
    await expect(controller.evidence(query, req)).resolves.toEqual({
      data: [],
    });
    expect(budgets.reserve).toHaveBeenCalledWith({
      operation: 'ops.evidence.read',
      origin: 'control-plane',
      principalId: expect.anything(),
    });
    expect(observability.listOperationEvidence).toHaveBeenCalledWith(query);
  });

  it('meters signal reads and returns the aggregate snapshot', async () => {
    const { controller, observability, budgets } = build(true);
    await expect(controller.signals(req)).resolves.toEqual({ counters: {} });
    expect(budgets.reserve.mock.calls[0][0].operation).toBe('ops.signals.read');
    expect(observability.signalSnapshot).toHaveBeenCalledTimes(1);
  });

  it('refuses with the budget-exceeded code and reads nothing when the budget is spent', async () => {
    const { controller, observability } = build(false);
    await expect(controller.evidence({} as never, req)).rejects.toMatchObject({
      code: ErrorCode.ABUSE_BUDGET_EXCEEDED,
    });
    await expect(controller.signals(req)).rejects.toMatchObject({
      code: ErrorCode.ABUSE_BUDGET_EXCEEDED,
    });
    expect(observability.listOperationEvidence).not.toHaveBeenCalled();
    expect(observability.signalSnapshot).not.toHaveBeenCalled();
  });
});
