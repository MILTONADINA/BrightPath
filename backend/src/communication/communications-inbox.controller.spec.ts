import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationsInboxController } from './communications-inbox.controller';
import { DECORATORS } from '@nestjs/swagger';
import { CommunicationsInboxService } from './communications-inbox.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { UserRole } from '../auth/roles.decorator';

/**
 * Build a request mirroring what RolesGuard attaches: the authenticated JWT
 * user (sub + tenant_id) and the tenant-scoped normalized `userRoles`.
 */
const req = (over: Record<string, unknown> = {}) =>
  ({
    user: { tenant_id: 't-1', sub: 'u-1' },
    userRoles: [UserRole.PARENT],
    ...over,
  }) as unknown as Request;

describe('CommunicationsInboxController', () => {
  let controller: CommunicationsInboxController;
  let inbox: jest.Mocked<CommunicationsInboxService>;

  beforeEach(async () => {
    inbox = {
      unreadForParent: jest.fn().mockResolvedValue([]),
      studentAnnouncements: jest.fn().mockResolvedValue([]),
    } as unknown as jest.Mocked<CommunicationsInboxService>;

    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationsInboxController],
      providers: [{ provide: CommunicationsInboxService, useValue: inbox }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationsInboxController);
  });

  afterEach(() => jest.clearAllMocks());

  // SECURITY (IDOR R20-03): a non-privileged PARENT supplying ANOTHER
  // recipient's profileId must NOT be able to read that recipient's inbox.
  // The client param is ignored entirely and the recipient is the JWT sub.
  it('unread IGNORES parentProfileId for a non-privileged PARENT (uses own sub)', async () => {
    await controller.unread(req({ userRoles: [UserRole.PARENT] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
    expect(inbox.unreadForParent).not.toHaveBeenCalledWith('t-1', 'p-9');
  });

  it('unread IGNORES parentProfileId for a STUDENT (uses own sub)', async () => {
    await controller.unread(req({ userRoles: [UserRole.STUDENT] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  it('unread IGNORES parentProfileId for a TEACHER (uses own sub)', async () => {
    await controller.unread(req({ userRoles: [UserRole.TEACHER] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  // Elevated roles may legitimately query on-behalf within the JWT tenant.
  it('unread HONORS parentProfileId for an ADMIN (on-behalf within tenant)', async () => {
    await controller.unread(req({ userRoles: [UserRole.ADMIN] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'p-9');
  });

  it('unread HONORS parentProfileId for a PRINCIPAL/OWNER', async () => {
    await controller.unread(req({ userRoles: [UserRole.PRINCIPAL] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'p-9');
    inbox.unreadForParent.mockClear();
    await controller.unread(req({ userRoles: [UserRole.SCHOOL_OWNER] }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'p-9');
  });

  it('unread for an ADMIN with NO param falls back to own sub', async () => {
    await controller.unread(req({ userRoles: [UserRole.ADMIN] }));
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  it('unread with no roles at all ignores the param (fails closed to sub)', async () => {
    await controller.unread(req({ userRoles: undefined }), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  it('unread falls back to the caller sub', async () => {
    await controller.unread(req());
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  it('unread refuses with 401 when the caller has no sub', async () => {
    await expect(
      (async () =>
        controller.unread(
          req({ user: { tenant_id: 't-1' }, userRoles: [UserRole.PARENT] }),
        ))(),
    ).rejects.toThrow(UnauthorizedException);
    expect(inbox.unreadForParent).not.toHaveBeenCalled();
  });

  // Even an ADMIN with no sub is refused: there is no authenticated actor.
  it('unread refuses with 401 for an ADMIN with neither sub nor param', async () => {
    await expect(
      (async () =>
        controller.unread(
          req({ user: { tenant_id: 't-1' }, userRoles: [UserRole.ADMIN] }),
        ))(),
    ).rejects.toThrow(UnauthorizedException);
    expect(inbox.unreadForParent).not.toHaveBeenCalled();
  });

  it('studentAnnouncements delegates with tenant', async () => {
    await controller.studentAnnouncements(req());
    expect(inbox.studentAnnouncements).toHaveBeenCalledWith('t-1');
  });

  it('does not advertise the ignored studentId query parameter', () => {
    const parameters =
      Reflect.getMetadata(
        DECORATORS.API_PARAMETERS,
        CommunicationsInboxController.prototype.studentAnnouncements,
      ) ?? [];
    expect(
      parameters.map((parameter: { name?: string }) => parameter.name),
    ).not.toContain('studentId');
  });

  it('throws Forbidden without tenant context', () => {
    expect(() => controller.unread(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
    expect(() => controller.studentAnnouncements(req({ user: {} }))).toThrow(
      ForbiddenException,
    );
  });
});
