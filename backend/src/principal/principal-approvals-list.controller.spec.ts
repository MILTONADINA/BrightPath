import { Test, TestingModule } from '@nestjs/testing';
import { PrincipalApprovalsListController } from './principal-approvals-list.controller';
import { PrincipalApprovalsListService } from './principal-approvals-list.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('PrincipalApprovalsListController', () => {
  let controller: PrincipalApprovalsListController;

  const mockService = {
    pendingAssessments: jest.fn().mockResolvedValue([{ id: 'a1' }]),
    pendingLeaveRequests: jest.fn().mockResolvedValue([{ id: 'l1' }]),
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
    await expect(controller.pendingAssessments(req)).resolves.toEqual([
      { id: 'a1' },
    ]);
    expect(mockService.pendingAssessments).toHaveBeenCalledWith('user-1');
  });

  it('delegates pendingLeaveRequests with the JWT subject', async () => {
    await expect(controller.pendingLeaveRequests(req)).resolves.toEqual([
      { id: 'l1' },
    ]);
    expect(mockService.pendingLeaveRequests).toHaveBeenCalledWith('user-1');
  });

  it('delegates recentCommunications with the JWT subject', async () => {
    await expect(controller.recentCommunications(req)).resolves.toEqual([
      { id: 'c1' },
    ]);
    expect(mockService.recentCommunications).toHaveBeenCalledWith('user-1');
  });
});
