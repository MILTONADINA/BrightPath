import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ActivitiesMediaService } from './activities-media.service';
import { ActivitiesPublicationsController } from './activities-publications.controller';
import { ActivitiesRecognitionService } from './activities-recognition.service';
import {
  GRANTED_AUDIENCE,
  SHAPE_ACTOR,
  SHAPE_LEARNER,
  SHAPE_SCOPE,
  shapeFacts,
  shapePrisma,
} from './activities-shape.spec-helper';

const RESULT = '0f000000-0000-4000-8000-000000000003';
const MEDIA = '0f000000-0000-4000-8000-000000000004';

/** INV-CONTRACT-023: the two publish routes publish what their services return. */
describe('INV-CONTRACT-023 activity publication responses match their published DTOs', () => {
  it('publishRecognition: first write, replay, and replay after a withdrawal', async () => {
    const prisma = shapePrisma();
    prisma.activity_results.findFirst.mockResolvedValue({
      id: RESULT,
      participation_id: 'participation-1',
    });
    prisma.activity_participation_records.findFirst.mockResolvedValue({
      learner_id: SHAPE_LEARNER,
    });
    prisma.activity_recognitions.findFirst.mockResolvedValue(null);
    const service = new ActivitiesRecognitionService(
      prisma as never,
      shapeFacts(),
    );
    const input = {
      audience: GRANTED_AUDIENCE,
      intent_id: 'intent-shape-recognition-01',
    };
    const publish = () =>
      service.publish(SHAPE_SCOPE, SHAPE_ACTOR, RESULT, input);
    const published = await publish();
    const row = {
      id: published.recognition_id,
      result_id: RESULT,
      state: 'PUBLISHED',
      audience: GRANTED_AUDIENCE,
      published_by: SHAPE_ACTOR,
    };
    prisma.activity_recognitions.findFirst.mockResolvedValueOnce(row);
    const replayed = await publish();
    prisma.activity_recognitions.findFirst.mockResolvedValueOnce({
      ...row,
      state: 'WITHDRAWN',
    });
    const afterWithdrawal = await publish();
    expect(afterWithdrawal.state).toBe('WITHDRAWN');
    const mismatches = [published, replayed, afterWithdrawal].flatMap((body) =>
      routeResponseMismatches(
        ActivitiesPublicationsController,
        'publishRecognition',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });

  it('publishMedia: first write and replay after a withdrawal', async () => {
    const prisma = shapePrisma();
    prisma.activity_media_publications.findFirst.mockResolvedValue(null);
    const service = new ActivitiesMediaService(prisma as never, shapeFacts());
    const input = {
      media_object_id: MEDIA,
      learner_id: SHAPE_LEARNER,
      audience: GRANTED_AUDIENCE,
      intent_id: 'intent-shape-media-01',
    };
    const published = await service.publish(SHAPE_SCOPE, SHAPE_ACTOR, input);
    prisma.activity_media_publications.findFirst.mockResolvedValueOnce({
      id: published.media_publication_id,
      media_object_id: MEDIA,
      learner_id: SHAPE_LEARNER,
      audience: GRANTED_AUDIENCE,
      published_by: SHAPE_ACTOR,
      state: 'WITHDRAWN',
    });
    const replayed = await service.publish(SHAPE_SCOPE, SHAPE_ACTOR, input);
    expect(replayed.state).toBe('WITHDRAWN');
    const mismatches = [published, replayed].flatMap((body) =>
      routeResponseMismatches(
        ActivitiesPublicationsController,
        'publishMedia',
        body,
      ),
    );
    expect(mismatches).toEqual([]);
  });
});
