import { plainToInstance } from 'class-transformer';
import {
  LmsAssignmentJourneyLegacyGradeDto,
  LmsAssignmentJourneyLegacyReturnDto,
} from './lms-assignment-legacy.dto';

describe('lms-assignment-legacy.dto transforms', () => {
  it('coerces base_result_version on grade and return bodies', () => {
    const grade = plainToInstance(LmsAssignmentJourneyLegacyGradeDto, {
      intent_id: 'idem-test-1',
      base_result_version: '0',
    });
    expect(grade.base_result_version).toBe(0);
    const returned = plainToInstance(LmsAssignmentJourneyLegacyReturnDto, {
      intent_id: 'idem-test-1',
      base_result_version: '3',
    });
    expect(returned.base_result_version).toBe(3);
  });
});
