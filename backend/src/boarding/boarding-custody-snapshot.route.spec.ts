import { Test, TestingModule } from '@nestjs/testing';
import { Request } from 'express';
import { BoardingExeatReviewController } from './boarding-exeat-review.controller';
import { BoardingExeatService } from './boarding-exeat.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY } from '../auth/roles.decorator';
import { BOARDING_WELFARE_MANAGE_ROLES } from './boarding-welfare.access';

describe('BP-BOARDING-LEAVE-APPROVE-001 custody snapshot route (US-06.5)', () => {
  let controller: BoardingExeatReviewController;
  const schoolAScope = { tenantWide: false, organizationIds: ['school-a'] };
  const SNAPSHOT = {
    custody_snapshot_ref: 'b'.repeat(64),
    guardian_count: 1,
    guardian_links: [],
  };

  const mockExeat = {
    readCustodySnapshot: jest.fn(async () => SNAPSHOT),
  };

  const mockReq = () =>
    ({
      user: { tenant_id: 'tenant-1', sub: 'user-1' },
      organizationScope: schoolAScope,
    }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BoardingExeatReviewController],
      providers: [{ provide: BoardingExeatService, useValue: mockExeat }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BoardingExeatReviewController);
  });

  afterEach(() => jest.clearAllMocks());

  it('BP-BOARDING-LEAVE-APPROVE-001: GET custody-snapshot passes the tenant and school scope and returns the snapshot', async () => {
    const result = await controller.readCustodySnapshot('leave-1', mockReq());
    expect(mockExeat.readCustodySnapshot).toHaveBeenCalledWith(
      'leave-1',
      'tenant-1',
      schoolAScope,
    );
    expect(result).toBe(SNAPSHOT);
  });

  it('BP-BOARDING-LEAVE-APPROVE-001: GET custody-snapshot is limited to the leave manage roles', () => {
    const roles = Reflect.getMetadata(
      ROLES_KEY,
      BoardingExeatReviewController.prototype.readCustodySnapshot,
    );
    expect(roles).toEqual(BOARDING_WELFARE_MANAGE_ROLES);
  });
});
