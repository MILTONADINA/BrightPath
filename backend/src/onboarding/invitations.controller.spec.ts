import { Test, TestingModule } from '@nestjs/testing';
import { InvitationsController } from './invitations.controller';
import { InvitationsManagementService } from './invitations-management.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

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

  it('resend forwards the invitation id and tenant', () => {
    service.resend.mockReturnValue({ resent: true });
    const req = { user: { tenant_id: 't-3', sub: 'u-3' } } as never;
    controller.resend(req, 'inv-3');
    expect(service.resend).toHaveBeenCalledWith('inv-3', 't-3', 'u-3');
  });

  it('cancel forwards the invitation id, tenant, and authenticated actor', () => {
    service.cancelInvitation.mockReturnValue({ success: true });
    const req = { user: { tenant_id: 't-4', sub: 'u-4' } } as never;
    controller.cancel(req, 'inv-4');
    expect(service.cancelInvitation).toHaveBeenCalledWith(
      'inv-4',
      't-4',
      'u-4',
    );
  });

  it('cancel falls back to the authenticated userId claim', () => {
    service.cancelInvitation.mockReturnValue({ success: true });
    const req = { user: { tenant_id: 't-5', userId: 'u-5' } } as never;
    controller.cancel(req, 'inv-5');
    expect(service.cancelInvitation).toHaveBeenCalledWith(
      'inv-5',
      't-5',
      'u-5',
    );
  });
});
