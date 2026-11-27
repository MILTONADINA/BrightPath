import { plainToInstance } from 'class-transformer';
import { UxJourneysCapabilitiesQueryDto } from './ux-journeys-capabilities.dto';

describe('UxJourneysCapabilitiesQueryDto', () => {
  it('coerces a numeric limit string and leaves other values', () => {
    expect(
      plainToInstance(UxJourneysCapabilitiesQueryDto, {
        surface: 'portal',
        limit: '10',
      }).limit,
    ).toBe(10);
    expect(
      plainToInstance(UxJourneysCapabilitiesQueryDto, {
        surface: 'portal',
        limit: 'x',
      }).limit,
    ).toBe('x');
  });
});
