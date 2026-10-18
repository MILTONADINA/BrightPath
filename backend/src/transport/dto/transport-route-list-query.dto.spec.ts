import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { TransportRouteListQueryDto } from './transport-route-list-query.dto';

describe('TransportRouteListQueryDto page cap', () => {
  const errors = (page: number) =>
    validateSync(plainToInstance(TransportRouteListQueryDto, { page }));

  it('accepts the maximum page', () => {
    expect(errors(100000)).toHaveLength(0);
  });

  it('rejects a page past the maximum', () => {
    expect(errors(100001).map((e) => e.property)).toContain('page');
  });
});
