import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AssessmentRosterQueryDto } from './assessment-roster.dto';

describe('AssessmentRosterQueryDto', () => {
  it('accepts a 100-row page and rejects 101', async () => {
    const atLimit = plainToInstance(AssessmentRosterQueryDto, { limit: '100' });
    const overLimit = plainToInstance(AssessmentRosterQueryDto, {
      limit: '101',
    });

    await expect(validate(atLimit)).resolves.toEqual([]);
    await expect(validate(overLimit)).resolves.toEqual(
      expect.arrayContaining([expect.objectContaining({ property: 'limit' })]),
    );
  });
});
