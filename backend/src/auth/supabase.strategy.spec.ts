import { Test, TestingModule } from '@nestjs/testing';
import { SupabaseStrategy } from './supabase.strategy';
import { PrismaService } from '../prisma/prisma.service';

describe('SupabaseStrategy', () => {
  let strategy: SupabaseStrategy;

  const mockPrisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    },
  };

  beforeEach(async () => {
    process.env.SUPABASE_JWT_SECRET = 'test-secret';

    const module: TestingModule = await Test.createTestingModule({
      providers: [SupabaseStrategy, { provide: PrismaService, useValue: mockPrisma }],
    }).compile();

    strategy = module.get<SupabaseStrategy>(SupabaseStrategy);
    jest.clearAllMocks();
    mockPrisma.profiles.findUnique.mockResolvedValue({ tenant_id: 'tenant-1' });
  });

  it('should be defined', () => {
    expect(strategy).toBeDefined();
  });

  it('should validate JWT token and return user with tenant_id', async () => {
    const result = await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
    });

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.email).toBe('test@example.com');
    expect(result.tenant_id).toBe('tenant-1');
  });

  it('should handle missing email in payload', async () => {
    const result = await strategy.validate({
      sub: 'user-123',
      role: 'authenticated',
    });

    expect(result).toBeDefined();
    expect(result.userId).toBe('user-123');
    expect(result.tenant_id).toBe('tenant-1');
  });

  it('should handle profile lookup failure gracefully', async () => {
    mockPrisma.profiles.findUnique.mockRejectedValue(new Error('DB error'));

    const result = await strategy.validate({
      sub: 'user-123',
      email: 'test@example.com',
      role: 'authenticated',
    });

    expect(result.userId).toBe('user-123');
    expect(result.tenant_id).toBeNull();
  });
});
