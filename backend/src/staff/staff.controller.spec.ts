import { Test, TestingModule } from '@nestjs/testing';
import { StaffController } from './staff.controller';
import { StaffService } from './staff.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('StaffController', () => {
  let controller: StaffController;

  const mockStaffService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    assignSubject: jest.fn(),
    removeSubjectAssignment: jest.fn(),
    getAssignments: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StaffController],
      providers: [
        {
          provide: StaffService,
          useValue: mockStaffService,
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<StaffController>(StaffController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('findAll', () => {
    it('should return paginated staff list', async () => {
      const mockResult = {
        data: [{ id: '1', staff_number: 'STAFF-001' }],
        meta: { total: 1, page: 1, limit: 50 },
      };
      mockStaffService.findAll.mockResolvedValue(mockResult);

      const req = { user: { sub: 'user-1' } } as { user: { sub: string } };
      const result = await controller.findAll(
        req as unknown as Parameters<typeof controller.findAll>[0],
        {},
      );

      expect(result).toEqual(mockResult);
    });
  });
});
