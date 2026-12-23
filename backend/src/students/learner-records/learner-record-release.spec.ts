import {
  releaseAnswer,
  releaseManifestScenarios,
} from '../../departments/school-records/school-record-route.spec-helper';
import { LearnerRecordController } from './learner-record.controller';

/**
 * feature 03 FR-017: these routes are in the router through StudentsModule and
 * ActivitiesModule, so each one must be refused in a release runtime.
 */
describe('learner record routes in a release runtime', () => {
  const handlers = Object.getOwnPropertyNames(
    LearnerRecordController.prototype,
  ).filter((name) => name !== 'constructor');

  it('covers the five routes', () => {
    expect(handlers).toHaveLength(5);
  });

  it.each(handlers)('refuses %s', async (handler) => {
    await expect(
      releaseAnswer(LearnerRecordController, handler),
    ).resolves.toMatchObject({
      catalogue: 'RELEASE.OPERATION.DISABLED',
      request: { response: { code: 'RELEASE_AUTHORITY_UNAVAILABLE' } },
    });
  });

  releaseManifestScenarios(LearnerRecordController, handlers);
});
