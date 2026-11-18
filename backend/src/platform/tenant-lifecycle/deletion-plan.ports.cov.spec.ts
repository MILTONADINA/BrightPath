import { UnconfiguredDeletionStoreExecutor } from './deletion-plan.ports';

describe('unconfigured deletion store', () => {
  it('leaves every effect indeterminate', async () => {
    await expect(new UnconfiguredDeletionStoreExecutor().apply()).resolves.toBe(
      'indeterminate',
    );
  });
});
