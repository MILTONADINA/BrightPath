import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { LmsController } from './lms.controller';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';

describe('LmsController', () => {
  let controller: LmsController;
  let materialsQuery: { listDetailed: jest.Mock };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsController],
      providers: [
        {
          provide: LmsMaterialsQueryService,
          useValue: { listDetailed: jest.fn() },
        },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LmsController>(LmsController);
    materialsQuery = module.get(LmsMaterialsQueryService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getMaterialsDetailed', () => {
    it('should delegate to the query service and return its result', async () => {
      const rows = [{ id: 'm1', title: 'Intro' }];
      materialsQuery.listDetailed.mockResolvedValue(rows);

      const req: any = {
        tenantId: 't1',
        user: { sub: 'u1' },
        userRoles: ['admin'],
      };
      const result = await controller.getMaterialsDetailed(req, {
        classId: 'class-1',
        limit: 25,
        after: 'cur-1',
      });

      expect(result).toBe(rows);
      expect(materialsQuery.listDetailed).toHaveBeenCalledWith({
        tenantId: 't1',
        userId: 'u1',
        userRoles: ['admin'],
        classId: 'class-1',
        limit: 25,
        after: 'cur-1',
      });
    });

    it('refuses (403) when no tenantId, with no service call', async () => {
      const req: any = { tenantId: undefined };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        ForbiddenException,
      );
      expect(materialsQuery.listDetailed).not.toHaveBeenCalled();
    });

    it('refuses (401) a request with no actor, before querying', async () => {
      const req: any = { tenantId: 't1', user: undefined };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        'Authenticated actor required',
      );
      expect(materialsQuery.listDetailed).not.toHaveBeenCalled();
    });

    it('should default userRoles to [] and pass undefined classId', async () => {
      materialsQuery.listDetailed.mockResolvedValue([]);
      const req: any = { tenantId: 't1', user: { sub: 'u1' } };
      await controller.getMaterialsDetailed(req);
      expect(materialsQuery.listDetailed).toHaveBeenCalledWith({
        tenantId: 't1',
        userId: 'u1',
        userRoles: [],
        classId: undefined,
        limit: 100,
        after: undefined,
      });
    });

    // Regression: a query failure must PROPAGATE, not be laundered into a 200
    // with an empty body. Swallowing it made the student portal's ErrorState +
    // retry unreachable and bypassed the shared client's 5xx toast, so an
    // outage was indistinguishable from "no materials published".
    it('should rethrow when the query service throws (never a 200 [])', async () => {
      const boom = new Error('DB failed');
      materialsQuery.listDetailed.mockRejectedValue(boom);
      const req: any = {
        tenantId: 't1',
        user: { sub: 'u1' },
        userRoles: ['student'],
      };
      await expect(controller.getMaterialsDetailed(req)).rejects.toThrow(
        'DB failed',
      );
    });
  });
});
