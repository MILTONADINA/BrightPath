import { plainToInstance } from 'class-transformer';
import {
  ConfiguredRosterQueryDto,
  ConfiguredSessionsQueryDto,
} from './attendance-configured-session.dto';

describe('configured session query transforms', () => {
  it('coerces both page limits from query strings', () => {
    expect(
      plainToInstance(ConfiguredSessionsQueryDto, {
        cohort_id: '11111111-1111-4111-8111-111111111111',
        limit: '20',
      }).limit,
    ).toBe(20);
    expect(
      plainToInstance(ConfiguredRosterQueryDto, { limit: '50' }).limit,
    ).toBe(50);
  });
});
