import { requestFixture } from '../../test/request-fixture';
import { CreateUpgradeRequestDto } from './dto/upgrade-request.dto';
import { UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BillingUpgradeRequestsController } from './billing-upgrade-requests.controller';
import { BillingUpgradeRequestsService } from './billing-upgrade-requests.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';

describe('BillingUpgradeRequestsController', () => {
  let controller: BillingUpgradeRequestsController;
  const svc = { create: jest.fn(), review: jest.fn(), listForOwner: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BillingUpgradeRequestsController],
      providers: [{ provide: BillingUpgradeRequestsService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(BillingUpgradeRequestsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('create delegates with the caller sub and dto', () => {
    svc.create.mockReturnValue({ id: 'ur1' });
    const dto: any = { target_plan: 'pro' };
    expect(controller.create(req, dto)).toEqual({ id: 'ur1' });
    expect(svc.create).toHaveBeenCalledWith('u1', dto, 't1');
  });

  it('list delegates to listForOwner with the caller sub', () => {
    svc.listForOwner.mockReturnValue([{ id: 'ur1' }]);
    expect(controller.list(req)).toEqual([{ id: 'ur1' }]);
    expect(svc.listForOwner).toHaveBeenCalledWith('u1', 't1');
  });

  it('review delegates with the caller sub, id and dto', () => {
    svc.review.mockReturnValue({ id: 'ur1', status: 'approved' });
    const dto: any = { decision: 'approve' };
    expect(controller.review(req, 'ur1', dto)).toEqual({
      id: 'ur1',
      status: 'approved',
    });
    expect(svc.review).toHaveBeenCalledWith('u1', 'ur1', dto, 't1');
  });

  it('falls back to an empty subject when the JWT user is absent', async () => {
    svc.create.mockReturnValue({});
    await expect(async () =>
      controller.create(requestFixture({}), new CreateUpgradeRequestDto()),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(svc.create).not.toHaveBeenCalled();
  });

  it.each(['list', 'review'] as const)(
    '%s remains owner-scoped and does not advertise tenantless platform access',
    (method) => {
      const roles = Reflect.getMetadata(
        ROLES_KEY,
        BillingUpgradeRequestsController.prototype[method],
      );
      expect(roles).toHaveLength(1);
      expect(roles).toContain(UserRole.OWNER);
      expect(roles).not.toContain(UserRole.PLATFORM_ADMIN);
    },
  );
});
