import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseStrategy } from './supabase.strategy';

describe('SupabaseStrategy', () => {
  let strategy: SupabaseStrategy;

  beforeEach(async () => {
    // Set env var for strategy constructor
    process.env.SUPABASE_JWT_SECRET = 'test-secret';

    const module: TestingModule = await Test.createTestingModule({
      providers: [SupabaseStrategy],
    }).compile();

    strategy = module.get<SupabaseStrategy>(SupabaseStrategy);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  it('should validate JWT token and return user', async () => {
    const mockPayload = {
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
    };

    const result = await strategy.validate(mockPayload);

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.email).toBe('test@example.com');
  });

  it('should handle missing email in payload', async () => {
    const mockPayload = {
      sub: 'user-123',
      role: 'authenticated',
    };

    const result = await strategy.validate(mockPayload);

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
  });
});
