import { Test, TestingModule } from '@nestjs/testing';
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('InvitationsController', () => {
  let controller: InvitationsController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      list: jest.fn(),
      resend: jest.fn(),
      cancelInvitation: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [InvitationsController],
      providers: [{ provide: InvitationsManagementService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(InvitationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('list forwards tenant, status filter and the authenticated actor', () => {
    service.list.mockReturnValue([]);
    const req = { user: { tenant_id: 't-1', sub: 'u-1' } } as never;
    controller.list(req, { status: 'pending' });
    expect(service.list).toHaveBeenCalledWith('t-1', 'pending', 'u-1', {
      status: 'pending',
    });
  });

  it('list passes undefined status when omitted', () => {
    service.list.mockReturnValue([]);
    const req = { user: { tenant_id: 't-2', sub: 'u-2' } } as never;
    controller.list(req, {});
    expect(service.list).toHaveBeenCalledWith('t-2', undefined, 'u-2', {});
  });

  it('list tolerates a missing user (undefined tenant and actor)', () => {
    service.list.mockReturnValue([]);
    const req = {} as never;
    controller.list(req, {});
    expect(service.list).toHaveBeenCalledWith(
      undefined,
      undefined,
      undefined,
      {},
    );
  });

  const expectDisabled = (run: () => unknown) => {
    let caught: unknown = null;
    try {
      run();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DomainException);
    expect((caught as DomainException).code).toBe(
      ErrorCode.RELEASE_OPERATION_DISABLED,
    );
    expect((caught as DomainException).getStatus()).toBe(404);
  };

  it('resend is denied (O-21-2 / DC-3) and never reaches the service', () => {
    expectDisabled(() => controller.resend('inv-3'));
    expect(service.resend).not.toHaveBeenCalled();
  });

  it('cancel is denied (O-21-2 / DC-3) and never reaches the service', () => {
    expectDisabled(() => controller.cancel('inv-4'));
    expect(service.cancelInvitation).not.toHaveBeenCalled();
  });

  it('resend and cancel keep their routes and admin roles', () => {
    for (const handler of [
      InvitationsController.prototype.resend,
      InvitationsController.prototype.cancel,
    ]) {
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([
        UserRole.ADMIN,
        UserRole.PRINCIPAL,
        UserRole.OWNER,
      ]);
    }
  });
});
