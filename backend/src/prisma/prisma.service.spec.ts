// Mock Prisma deps before importing the service so the constructor sees mocks.
const mockConnect = jest.fn().mockResolvedValue(undefined);
const mockDisconnect = jest.fn().mockResolvedValue(undefined);

jest.mock('@prisma/client', () => {
  return {
    PrismaClient: class {
      $connect = mockConnect;
      $disconnect = mockDisconnect;
      constructor(public readonly options: unknown) {}
    },
  };
});

const mockPoolCtor = jest.fn();
jest.mock('pg', () => ({
  Pool: class {
    constructor(public readonly options: unknown) {
      mockPoolCtor(options);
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
