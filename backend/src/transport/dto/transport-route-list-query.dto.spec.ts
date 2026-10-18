import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { TransportRouteListQueryDto } from './transport-route-list-query.dto';

// The route lists are keyset-only: the handler honours `limit` and `after`.
// The global pipe (app-setup.ts) uses whitelist + forbidNonWhitelisted.
const refused = async (query: Record<string, unknown>) =>
  (
    await validate(plainToInstance(TransportRouteListQueryDto, query), {
      whitelist: true,
      forbidNonWhitelisted: true,
    })
  ).map((e) => e.property);

describe('TransportRouteListQueryDto keyset paging', () => {
  it.each([
    ['page', '2'],
    ['before', 'cursor'],
    ['sort', 'created_at:asc'],
  ])(
    'refuses %s, which the handler would silently ignore',
    async (param, value) => {
      expect(await refused({ [param]: value })).toContain(param);
    },
  );

  it('accepts limit, after and the route filters', async () => {
    expect(
      await refused({ limit: '50', after: 'cursor', active: 'true' }),
    ).toEqual([]);
  });

  it('keeps limit within 1..100', async () => {
    expect(await refused({ limit: '101' })).toContain('limit');
  });
});
