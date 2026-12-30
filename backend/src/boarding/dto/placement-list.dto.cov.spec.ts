import { plainToInstance } from 'class-transformer';
import { BoardingPlacementListQueryDto } from './placement-list.dto';

describe('BoardingPlacementListQueryDto', () => {
  it('coerces limit from a query string', () => {
    expect(
      plainToInstance(BoardingPlacementListQueryDto, { limit: '25' }).limit,
    ).toBe(25);
  });
});
