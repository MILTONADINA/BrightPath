import { Test, TestingModule } from '@nestjs/testing';
import { RedisService } from './redis.service';

describe('RedisService', () => {
  let service: RedisService;

  const mockRedisClient = {
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    setex: jest.fn(),
    keys: jest.fn(),
    exists: jest.fn(),
    ttl: jest.fn(),
    quit: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RedisService,
        {
          provide: 'REDIS_CLIENT',
          useValue: mockRedisClient,
        },
      ],
    }).compile();

    service = module.get<RedisService>(RedisService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('get', () => {
    it('should retrieve a value from Redis', async () => {
      mockRedisClient.get.mockResolvedValue('cached-value');

      const result = await service.get('test-key');

      expect(result).toBe('cached-value');
      expect(mockRedisClient.get).toHaveBeenCalledWith('test-key');
    });

    it('should return null for non-existent key', async () => {
      mockRedisClient.get.mockResolvedValue(null);

      const result = await service.get('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('set', () => {
    it('should store a value in Redis', async () => {
      mockRedisClient.set.mockResolvedValue('OK');

      await service.set('test-key', 'test-value');

      expect(mockRedisClient.set).toHaveBeenCalledWith(
        'test-key',
        'test-value',
      );
    });
  });

  describe('setWithExpiry', () => {
    it('should store a value with TTL', async () => {
      mockRedisClient.setex.mockResolvedValue('OK');

      await service.setWithExpiry('test-key', 'test-value', 3600);

      expect(mockRedisClient.setex).toHaveBeenCalledWith(
        'test-key',
        3600,
        'test-value',
      );
    });
  });

  describe('delete', () => {
    it('should delete a key from Redis', async () => {
      mockRedisClient.del.mockResolvedValue(1);

      const result = await service.delete('test-key');

      expect(result).toBe(true);
    });
  });

  describe('exists', () => {
    it('should check if key exists', async () => {
      mockRedisClient.exists.mockResolvedValue(1);

      const exists = await service.exists('test-key');

      expect(exists).toBe(true);
    });
  });

  describe('getTtl', () => {
    it('should return remaining TTL', async () => {
      mockRedisClient.ttl.mockResolvedValue(1800);

      const ttl = await service.getTtl('test-key');

      expect(ttl).toBe(1800);
    });
  });

  describe('cacheSession', () => {
    it('should cache a user session', async () => {
      mockRedisClient.setex.mockResolvedValue('OK');

      await service.cacheSession(
        'session-123',
        { userId: 'user-1', roles: ['admin'] },
        86400,
      );

      expect(mockRedisClient.setex).toHaveBeenCalled();
    });
  });

  describe('getSession', () => {
    it('should retrieve a cached session', async () => {
      const sessionData = JSON.stringify({
        userId: 'user-1',
        roles: ['admin'],
      });
      mockRedisClient.get.mockResolvedValue(sessionData);

      const session = await service.getSession('session-123');

      expect(session.userId).toBe('user-1');
    });
  });

  describe('invalidateSession', () => {
    it('should invalidate a session', async () => {
      mockRedisClient.del.mockResolvedValue(1);

      await service.invalidateSession('session-123');

      expect(mockRedisClient.del).toHaveBeenCalledWith('session:session-123');
    });
  });
});
