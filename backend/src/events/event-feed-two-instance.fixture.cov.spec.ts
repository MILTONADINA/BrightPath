const poolEnd = jest.fn().mockResolvedValue(undefined);
const poolCtor = jest
  .fn()
  .mockImplementation((opts: unknown) => ({
    opts,
    end: poolEnd,
    query: jest.fn(),
  }));
const disconnect = jest.fn().mockResolvedValue(undefined);
const prismaCtor = jest
  .fn()
  .mockImplementation(() => ({ $disconnect: disconnect }));
const adapterCtor = jest.fn();

jest.mock('pg', () => ({ Pool: poolCtor }));
jest.mock('@prisma/adapter-pg', () => ({ PrismaPg: adapterCtor }));
jest.mock('@prisma/client', () => ({ PrismaClient: prismaCtor }));

import {
  cleanupFixture,
  EVENT_FEED_DB_ENV,
  grantRole,
  ownedEventFeedDatabaseUrl,
  publishConversationEvent,
  seedTwoTenantFixture,
  startInstance,
  stopInstance,
} from './event-feed-two-instance.fixture';

const OWNED = 'postgresql://u:p@localhost:5432/brightpath_event_feed_ci1';

describe('event feed two-instance fixture helpers', () => {
  const saved = process.env[EVENT_FEED_DB_ENV];
  afterEach(() => {
    if (saved === undefined) delete process.env[EVENT_FEED_DB_ENV];
    else process.env[EVENT_FEED_DB_ENV] = saved;
  });

  it('requires an explicit dedicated local database', () => {
    delete process.env[EVENT_FEED_DB_ENV];
    expect(() => ownedEventFeedDatabaseUrl()).toThrow(
      `${EVENT_FEED_DB_ENV} is required`,
    );
    process.env[EVENT_FEED_DB_ENV] =
      'postgresql://u:p@db.example.com:5432/brightpath_event_feed_x';
    expect(() => ownedEventFeedDatabaseUrl()).toThrow(
      'dedicated local database',
    );
    process.env[EVENT_FEED_DB_ENV] =
      'postgresql://u:p@localhost:5432/production';
    expect(() => ownedEventFeedDatabaseUrl()).toThrow(
      'dedicated local database',
    );
    process.env[EVENT_FEED_DB_ENV] = OWNED;
    expect(ownedEventFeedDatabaseUrl()).toBe(OWNED);
  });

  it('starts an independent instance over its own pool and stops it cleanly', async () => {
    process.env[EVENT_FEED_DB_ENV] = OWNED;
    const a = startInstance();
    const b = startInstance();
    expect(a.pool).not.toBe(b.pool);
    expect(poolCtor).toHaveBeenCalledWith({ connectionString: OWNED, max: 4 });
    expect(adapterCtor).toHaveBeenCalledWith(a.pool, { schema: 'public' });
    expect(a.events).toBeDefined();
    await stopInstance(a);
    expect(disconnect).toHaveBeenCalledTimes(1);
    expect(poolEnd).toHaveBeenCalledTimes(1);
  });

  it('seeds two tenants, sibling schools, scoped roles and one conversation, then cleans up', async () => {
    const query = jest.fn().mockResolvedValue({ rows: [] });
    const pool = { query } as never;
    const f = await seedTwoTenantFixture(pool);
    const sqlOf = () => query.mock.calls.map((c) => String(c[0]));
    expect(
      sqlOf().filter((s) => s.includes('INSERT INTO public.tenants')),
    ).toHaveLength(2);
    expect(
      sqlOf().filter((s) => s.includes('INSERT INTO public.organizations')),
    ).toHaveLength(3);
    const roles = query.mock.calls.filter((c) =>
      String(c[0]).includes('INSERT INTO public.user_roles'),
    );
    expect(roles.map((c) => c[1])).toEqual([
      [f.authorized, f.tenantA, f.schoolA1, 'teacher'],
      [f.revoked, f.tenantA, f.schoolA1, 'teacher'],
      [f.forbidden, f.tenantA, f.schoolA2, 'teacher'],
      [f.crossTenant, f.tenantB, f.schoolB1, 'teacher'],
    ]);
    const parts = query.mock.calls.filter((c) =>
      String(c[0]).includes('conversation_participants'),
    );
    expect(parts.map((c) => c[1][2])).toEqual([f.authorized, f.revoked]);

    query.mockClear();
    await grantRole(pool, 'u', 't', 'o', 'principal');
    expect(query.mock.calls[0][1]).toEqual(['u', 't', 'o', 'principal']);

    query.mockClear();
    await publishConversationEvent(pool, f, f.authorized, { n: 1 });
    expect(query.mock.calls[0][1].slice(0, 4)).toEqual([
      f.tenantA,
      f.schoolA1,
      f.authorized,
      f.conversationA1,
    ]);
    expect(query.mock.calls[0][1][5]).toBe('{"n":1}');

    query.mockClear();
    await cleanupFixture(pool, f);
    expect(sqlOf().every((s) => s.startsWith('DELETE'))).toBe(true);
    expect(query.mock.calls[0][1]).toEqual([[f.tenantA, f.tenantB]]);
    expect(query.mock.calls.at(-1)![1]).toEqual([
      [f.authorized, f.forbidden, f.revoked, f.crossTenant],
    ]);
  });

  it('registers behavioural cases only when the database env is present', () => {
    const load = () => {
      let mod!: typeof import('./event-feed-two-instance.fixture');
      jest.isolateModules(() => {
        mod = require('./event-feed-two-instance.fixture');
      });
      return mod;
    };
    delete process.env[EVENT_FEED_DB_ENV];
    const suite = jest.fn();
    expect(load().describeEventFeedPg('cases', suite)).toBeUndefined();
    expect(suite).not.toHaveBeenCalled();
    process.env[EVENT_FEED_DB_ENV] = OWNED;
    expect(load().describeEventFeedPg).toBe(describe);
  });
});
