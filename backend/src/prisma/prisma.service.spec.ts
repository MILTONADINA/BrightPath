import { Logger } from '@nestjs/common';

// Mock Prisma deps before importing the service so the constructor sees mocks.
const mockConnect = jest.fn().mockResolvedValue(undefined);
const mockDisconnect = jest.fn().mockResolvedValue(undefined);
const mockUpsert = jest.fn();
const mockFindMany = jest.fn().mockResolvedValue([]);

jest.mock('@prisma/client', () => {
  return {
    PrismaClient: class {
      $connect = mockConnect;
      $disconnect = mockDisconnect;
      assessments = {
        upsert: mockUpsert,
        findMany: mockFindMany,
      };
      constructor(public readonly options: unknown) {}
    },
  };
});

const mockPoolCtor = jest.fn();
const mockPoolOn = jest.fn();
jest.mock('pg', () => ({
  Pool: class {
    constructor(public readonly options: unknown) {
      mockPoolCtor(options);
    }
    on(event: string, listener: (...args: unknown[]) => void) {
      mockPoolOn(event, listener);
      return this;
    }
  },
}));

const mockPrismaPgCtor = jest.fn();
jest.mock('@prisma/adapter-pg', () => ({
  PrismaPg: class {
    constructor(
      public readonly pool: unknown,
      public readonly opts: unknown,
    ) {
      mockPrismaPgCtor(pool, opts);
    }
  },
}));

describe('PrismaService', () => {
  const ORIGINAL_URL = process.env.DATABASE_URL;

  afterEach(() => {
    if (ORIGINAL_URL === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = ORIGINAL_URL;
    jest.clearAllMocks();
  });

  it('constructs with DATABASE_URL from env', () => {
    process.env.DATABASE_URL = 'postgres://test:test@localhost:5432/test';
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    expect(svc).toBeDefined();
    expect(mockPoolCtor).toHaveBeenCalledWith(
      expect.objectContaining({
        connectionString: 'postgres://test:test@localhost:5432/test',
        max: 10, // non-serverless default (VERCEL unset in tests)
        idleTimeoutMillis: 10_000,
        connectionTimeoutMillis: 5_000,
      }),
    );
    expect(mockPrismaPgCtor).toHaveBeenCalledWith(expect.any(Object), {
      schema: 'public',
    });
  });

  // pg emits 'error' on the POOL for errors on IDLE clients (Supavisor
  // recycling, failover, pg_terminate_backend). With no listener Node throws
  // ERR_UNHANDLED_ERROR and the whole process aborts, taking every in-flight
  // request with it — outside any request context, so the exception filter
  // never sees it. This locks the guard in place.
  it("registers a pool 'error' listener that logs instead of crashing", () => {
    const { PrismaService } = require('./prisma.service');
    new PrismaService();

    expect(mockPoolOn).toHaveBeenCalledWith('error', expect.any(Function));

    const listener = mockPoolOn.mock.calls.find(
      (c) => c[0] === 'error',
    )?.[1] as (err: Error) => void;
    const logSpy = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const boom = new Error(
      'terminating connection due to administrator command',
    );

    // Must not throw — the process has to survive an idle-client failure.
    expect(() => listener(boom)).not.toThrow();
    expect(logSpy).toHaveBeenCalledWith(
      expect.stringContaining('terminating connection'),
      boom.stack,
    );
    logSpy.mockRestore();
  });

  // @prisma/adapter-pg reads timestamptz with its offset dropped, so every
  // pooled connection must be pinned to UTC or expiry maths is hours off.
  it("pins each new pooled connection's session time zone to UTC", () => {
    const { PrismaService } = require('./prisma.service');
    new PrismaService();

    const listener = mockPoolOn.mock.calls.find(
      (c) => c[0] === 'connect',
    )?.[1] as (client: { query: jest.Mock }) => void;
    expect(listener).toEqual(expect.any(Function));
    const client = { query: jest.fn().mockResolvedValue(undefined) };
    listener(client);
    expect(client.query).toHaveBeenCalledWith("SET TIME ZONE 'UTC'");
  });

  it('falls back to an empty connection string when DATABASE_URL is unset', () => {
    delete process.env.DATABASE_URL;
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    expect(svc).toBeDefined();
    expect(mockPoolCtor).toHaveBeenCalledWith(
      expect.objectContaining({ connectionString: '' }),
    );
  });

  it('passes the constructed adapter to the PrismaClient super-constructor', () => {
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    // The mocked PrismaClient stored its options on `this.options`.
    expect((svc as any).options).toMatchObject({
      adapter: expect.any(Object),
    });
  });

  it('returns a client whose assessments delegate enforces soft-delete', async () => {
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();

    await expect(
      svc.assessments.upsert({ where: { id: 'a1' } }),
    ).rejects.toThrow(/assessments\.upsert is not supported/);
    expect(mockUpsert).not.toHaveBeenCalled();

    await svc.assessments.findMany({ where: { tenant_id: 't1' } });
    expect(mockFindMany).toHaveBeenCalledWith({
      where: { tenant_id: 't1', deleted_at: null },
    });
  });

  it('onModuleInit calls $connect', async () => {
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    await svc.onModuleInit();
    expect(mockConnect).toHaveBeenCalledTimes(1);
  });

  it('onModuleDestroy calls $disconnect', async () => {
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    await svc.onModuleDestroy();
    expect(mockDisconnect).toHaveBeenCalledTimes(1);
  });

  it('propagates $connect rejections', async () => {
    mockConnect.mockRejectedValueOnce(new Error('connection refused'));
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    await expect(svc.onModuleInit()).rejects.toThrow('connection refused');
  });

  it('propagates $disconnect rejections', async () => {
    mockDisconnect.mockRejectedValueOnce(new Error('still in use'));
    const { PrismaService } = require('./prisma.service');
    const svc = new PrismaService();
    await expect(svc.onModuleDestroy()).rejects.toThrow('still in use');
  });
});
