import { OfflinePreloadDatasetController } from './offline-preload-dataset.controller';

describe('OfflinePreloadDatasetController (feature 57 FR-001)', () => {
  const datasets = { describe: jest.fn() };
  const controller = new OfflinePreloadDatasetController(datasets as never);

  it('FR-001: the dataset policy route delegates the validated dataset id and returns no tenant data', () => {
    datasets.describe.mockReturnValue({ dataset_id: 'staff_offline_preload' });
    expect(
      controller.describeDataset({ datasetId: 'staff_offline_preload' }),
    ).toEqual({ dataset_id: 'staff_offline_preload' });
    expect(datasets.describe).toHaveBeenCalledWith('staff_offline_preload');
  });
});
