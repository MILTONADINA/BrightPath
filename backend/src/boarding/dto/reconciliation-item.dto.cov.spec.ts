import { plainToInstance } from 'class-transformer';
import { BoardingReconciliationItemsQueryDto } from './reconciliation-item.dto';

describe('BoardingReconciliationItemsQueryDto', () => {
  it('coerces limit from a query string', () => {
    expect(
      plainToInstance(BoardingReconciliationItemsQueryDto, { limit: '25' })
        .limit,
    ).toBe(25);
  });
});
