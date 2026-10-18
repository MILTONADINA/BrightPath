import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsListController } from './principal-approvals-list.controller';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PrincipalApprovalsListController', () => {
  let controller: PrincipalApprovalsListController;

  const mockService = {
    pendingAssessments: jest
      .fn()
      .mockResolvedValue({ data: [{ id: 'a1' }], meta: {} }),
    pendingLeaveRequests: jest
      .fn()
      .mockResolvedValue({ data: [{ id: 'l1' }], meta: {} }),
    recentCommunications: jest.fn().mockResolvedValue([{ id: 'c1' }]),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [PrincipalApprovalsListController],
      providers: [
        { provide: PrincipalApprovalsListService, useValue: mockService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<PrincipalApprovalsListController>(
      PrincipalApprovalsListController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  const req = { user: { sub: 'user-1' } } as any;

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates pendingAssessments with the JWT subject', async () => {
    const query = { limit: 10 };
    await expect(controller.pendingAssessments(req, query)).resolves.toEqual({
      data: [{ id: 'a1' }],
      meta: {},
    });
    expect(mockService.pendingAssessments).toHaveBeenCalledWith(
      'user-1',
      query,
    );
  });

  it('delegates pendingLeaveRequests with the JWT subject', async () => {
    const query = { limit: 10 };
    await expect(controller.pendingLeaveRequests(req, query)).resolves.toEqual({
      data: [{ id: 'l1' }],
      meta: {},
    });
    expect(mockService.pendingLeaveRequests).toHaveBeenCalledWith(
      'user-1',
      query,
    );
  });

  it('delegates recentCommunications with the JWT subject', async () => {
    await expect(controller.recentCommunications(req)).resolves.toEqual([
      { id: 'c1' },
    ]);
    expect(mockService.recentCommunications).toHaveBeenCalledWith('user-1');
  });

  it.each([
    ['pendingAssessments', ['200', '400', '401', '403']],
    ['pendingLeaveRequests', ['200', '400', '401', '403', '404', '503']],
  ] as const)(
    'documents every status %s can produce, not only 200',
    (name, statuses) => {
      const responses = Reflect.getMetadata(
        'swagger/apiResponse',
        PrincipalApprovalsListController.prototype[name],
      ) as Record<string, unknown>;
      expect(Object.keys(responses).sort()).toEqual([...statuses]);
    },
  );
});
