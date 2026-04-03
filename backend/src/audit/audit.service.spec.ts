import { Test, TestingModule } from '@nestjs/testing';
import { AuditService } from './audit.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AuditService', () => {
  let service: AuditService;

  const mockPrismaService = {
    audit_logs: {
      create: jest.fn().mockReturnValue({ catch: jest.fn() }),
      findMany: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AuditService>(AuditService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('log', () => {
    it('should not throw when logging an audit event', () => {
      expect(() =>
        service.log({
          tenantId: 'tenant-1',
          userId: 'user-1',
          action: 'CREATE',
          resourceType: 'student',
          resourceId: 'student-1',
        }),
      ).not.toThrow();
    });
  });
});
