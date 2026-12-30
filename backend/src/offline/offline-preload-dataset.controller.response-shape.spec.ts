import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { OfflinePreloadDatasetController } from './offline-preload-dataset.controller';
import { PRELOAD_DATASET_ID } from './offline-preload-dataset.helper';
import { OfflinePreloadDatasetService } from './offline-preload-dataset.service';

/** INV-CONTRACT-023: the dataset route publishes `PreloadDatasetPolicy`. */
describe('INV-CONTRACT-023 preload dataset response matches its published DTO', () => {
  it('describeDataset: the named dataset policy (unset expiry is UNAVAILABLE)', () => {
    const controller = new OfflinePreloadDatasetController(
      new OfflinePreloadDatasetService(),
    );
    const body = controller.describeDataset({ datasetId: PRELOAD_DATASET_ID });
    expect(body.dataset_id).toBe(PRELOAD_DATASET_ID);
    expect(
      routeResponseMismatches(
        OfflinePreloadDatasetController,
        'describeDataset',
        body,
      ),
    ).toEqual([]);
  });
});
