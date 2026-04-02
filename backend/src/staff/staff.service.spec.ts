import { Test, TestingModule } from '@nestjs/testing';
import { StaffService } from './staff.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';

describe('StaffService', () => {
  let service: StaffService;

  const mockPrismaService = {
    staff: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    public_users: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    subject_assignments: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    classes: {
      findMany: jest.fn(),
    },
  };

  const mockSupabaseClient = {
    auth: {
      admin: {
        createUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
          error: null,
        }),
      },
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StaffService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
        {
          provide: 'SUPABASE_CLIENT',
          useValue: mockSupabaseClient,
        },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<StaffService>(StaffService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
