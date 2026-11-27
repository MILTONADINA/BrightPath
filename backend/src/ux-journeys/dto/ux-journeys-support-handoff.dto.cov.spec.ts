import { plainToInstance } from 'class-transformer';
import { UxJourneysSupportHandoffListQueryDto } from './ux-journeys-support-handoff.dto';

describe('UxJourneysSupportHandoffListQueryDto', () => {
  it('coerces a numeric limit string and leaves other values', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    expect(
      plainToInstance(UxJourneysSupportHandoffListQueryDto, {
        organization_id: id,
        limit: '8',
      }).limit,
    ).toBe(8);
    expect(
      plainToInstance(UxJourneysSupportHandoffListQueryDto, {
        organization_id: id,
        limit: 'no',
      }).limit,
    ).toBe('no');
  });
});
