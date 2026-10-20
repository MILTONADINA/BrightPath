import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { AnalyticsPageQueryDto, pageWindow } from './analytics-page-query.dto';
import { RiskAlertsQueryDto } from './predictive-query.dto';

const errorsFor = async (cls: new () => object, plain: object) =>
  (await validate(plainToInstance(cls, plain))).map((e) => e.property);

describe('AnalyticsPageQueryDto', () => {
  it.each([
    { limit: '101' },
    { limit: '0' },
    { page: '0' },
    { page: '100001' },
  ])('rejects out-of-range %p', async (q) => {
    expect(await errorsFor(AnalyticsPageQueryDto, q)).toHaveLength(1);
  });

  it('accepts the 100 page-size cap', async () => {
    expect(
      await errorsFor(AnalyticsPageQueryDto, { limit: '100', page: '2' }),
    ).toEqual([]);
  });

  it('RiskAlertsQueryDto inherits the page/limit bounds', async () => {
    expect(await errorsFor(RiskAlertsQueryDto, { limit: '1000' })).toEqual([
      'limit',
    ]);
  });

  it('pageWindow maps page/limit to skip/take, defaulting to the first 100', () => {
    expect(pageWindow({ page: 3, limit: 10 })).toEqual({ skip: 20, take: 10 });
    expect(pageWindow()).toEqual({ skip: 0, take: 100 });
  });
});
