import { plainToInstance } from 'class-transformer';
import {
  LmsAssignmentJourneyLatenessReviewDto,
  LmsAssignmentJourneyPageQueryDto,
  LmsAssignmentJourneyPublishDto,
  LmsAssignmentJourneyRecordResultDto,
} from './lms-assignment-journey.dto';

describe('lms-assignment-journey.dto transforms', () => {
  it('coerces numeric query and body fields', () => {
    const page = plainToInstance(LmsAssignmentJourneyPageQueryDto, {
      limit: '25',
    });
    expect(page.limit).toBe(25);
    const publish = plainToInstance(LmsAssignmentJourneyPublishDto, {
      intent_id: 'idem-test-1',
      version: '2',
    });
    expect(publish.version).toBe(2);
    const result = plainToInstance(LmsAssignmentJourneyRecordResultDto, {
      intent_id: 'idem-test-1',
      score: '10',
      action: 'SAVE',
      baseResultVersion: '1',
    });
    expect(result.baseResultVersion).toBe(1);
    const review = plainToInstance(LmsAssignmentJourneyLatenessReviewDto, {
      intent_id: 'idem-test-1',
      outcome: 'ACCEPT',
      reasonCode: 'LATE_WORK',
      factVersion: '4',
    });
    expect(review.factVersion).toBe(4);
  });
});
