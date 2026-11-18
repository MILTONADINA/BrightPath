import { runStoreEffects } from './deletion-plan-execution.helper';

describe('deletion store effect failures', () => {
  it('records an executor exception as failed', async () => {
    const item = { id: 'item-1', store: 'files', data_class: 'exports' };
    const results = await runStoreEffects(
      { apply: jest.fn().mockRejectedValue(new Error('store down')) },
      { tenant_id: 't1', id: 'plan-1' } as never,
      [item as never],
    );
    expect(results).toEqual([{ item, result: 'failed' }]);
  });
});
