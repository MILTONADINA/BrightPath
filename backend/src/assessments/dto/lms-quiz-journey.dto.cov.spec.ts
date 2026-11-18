import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  LmsQuizJourneyAttemptListQueryDto,
  LmsQuizJourneyListQueryDto,
} from './lms-quiz-journey.dto';

describe('LmsQuizJourney query transforms', () => {
  it('coerces limit and version from query strings', async () => {
    const list = plainToInstance(LmsQuizJourneyListQueryDto, {
      organization_id: '11111111-1111-4111-8111-111111111111',
      limit: '25',
    });
    expect(list.limit).toBe(25);
    expect(await validate(list)).toEqual([]);

    const attempts = plainToInstance(LmsQuizJourneyAttemptListQueryDto, {
      organization_id: '11111111-1111-4111-8111-111111111111',
      version: '3',
      after: 'not-a-cursor',
    });
    expect(attempts.version).toBe(3);
    const errors = await validate(attempts);
    expect(errors.some((e) => e.property === 'after')).toBe(true);
  });
});
