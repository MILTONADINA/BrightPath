import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import {
  ANALYTICS_DEFAULT_PAGE_SIZE,
  AnalyticsPageQueryDto,
  keysetPage,
  keysetWindow,
} from './analytics-page-query.dto';
import { RiskAlertsQueryDto } from './predictive-query.dto';

const errorsFor = async (cls: new () => object, plain: object) =>
  (await validate(plainToInstance(cls, plain))).map((e) => e.property);

describe('AnalyticsPageQueryDto', () => {
  it.each([
    { limit: '101' },
    { limit: '0' },
    { limit: '5.7' },
    { limit: 'abc' },
    { after: 'x'.repeat(2049) },
  ])('rejects out-of-range %p', async (q) => {
    expect(await errorsFor(AnalyticsPageQueryDto, q)).toHaveLength(1);
  });

  it('accepts the 100 page-size cap and a cursor', async () => {
    expect(
      await errorsFor(AnalyticsPageQueryDto, { limit: '100', after: 'abc' }),
    ).toEqual([]);
  });

  it('RiskAlertsQueryDto inherits the limit bounds and exposes status/severity', async () => {
    expect(await errorsFor(RiskAlertsQueryDto, { limit: '1000' })).toEqual([
      'limit',
    ]);
    expect(
      await errorsFor(RiskAlertsQueryDto, { status: 'new', severity: 'high' }),
    ).toEqual([]);
  });

  it('defaults to the API_DESIGN_SPEC page size of 25', () => {
    expect(ANALYTICS_DEFAULT_PAGE_SIZE).toBe(25);
    expect(keysetWindow().limit).toBe(25);
    expect(keysetWindow().args).toEqual({ take: 26 });
  });

  it('keysetPage reports hasMore and a cursor only when a next row exists', () => {
    expect(keysetPage([1], 1)).toEqual({
      data: [1],
      meta: { limit: 1, hasMore: false, nextCursor: null, mode: 'LIVE_KEYSET' },
    });
    const page = keysetPage([1], 1, { id: 'n1', created_at: null });
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });
});
