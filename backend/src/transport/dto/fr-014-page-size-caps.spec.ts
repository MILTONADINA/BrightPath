/**
 * Feature 79 FR-014 (group g2): every list page size in modules i..z is
 * capped at 100. limit=101 is rejected; limit=100 is accepted.
 */
import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ListLimitQueryDto, TodayTripsQueryDto } from './transport-trips.dto';
import { TransportAssignmentListQueryDto } from './transport.dto';
import { ErrorLogsQueryDto } from '../../misc/dto/misc-security.dto';

const CASES: Array<[string, new () => object]> = [
  ['ErrorLogsQueryDto', ErrorLogsQueryDto],
  ['ListLimitQueryDto', ListLimitQueryDto],
  ['TodayTripsQueryDto', TodayTripsQueryDto],
  ['TransportAssignmentListQueryDto', TransportAssignmentListQueryDto],
];

async function limitErrors(cls: new () => object, limit: string) {
  const errors = await validate(plainToInstance(cls, { limit }) as object);
  return errors.filter((e) => e.property === 'limit');
}

describe('FR-014 page-size caps (max 100)', () => {
  it.each(CASES)(
    '%s rejects limit=101 from the query string',
    async (_n, cls) => {
      expect(await limitErrors(cls, '101')).not.toHaveLength(0);
    },
  );

  it.each(CASES)(
    '%s accepts limit=100 and converts it to a number',
    async (_n, cls) => {
      expect(await limitErrors(cls, '100')).toHaveLength(0);
      expect(
        (plainToInstance(cls, { limit: '100' }) as { limit: unknown }).limit,
      ).toBe(100);
    },
  );

  it('ErrorLogsQueryDto rejects a non-numeric limit instead of silently defaulting', async () => {
    expect(await limitErrors(ErrorLogsQueryDto, 'abc')).not.toHaveLength(0);
  });
});
