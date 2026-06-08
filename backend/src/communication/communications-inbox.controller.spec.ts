import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { Request } from 'express';
import { CommunicationsInboxController } from './communications-inbox.controller';
import { CommunicationsInboxService } from './communications-inbox.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

const req = (over: Record<string, unknown> = {}) =>
  ({ user: { tenant_id: 't-1', sub: 'u-1' }, ...over }) as unknown as Request;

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

  it('unread uses the query parentProfileId when present', async () => {
    await controller.unread(req(), 'p-9');
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'p-9');
  });

  it('unread falls back to the caller sub', async () => {
    await controller.unread(req());
    expect(inbox.unreadForParent).toHaveBeenCalledWith('t-1', 'u-1');
  });

  it('unread returns [] when no parent id can be resolved', async () => {
    const res = await controller.unread(req({ user: { tenant_id: 't-1' } }));
    expect(res).toEqual([]);
    expect(inbox.unreadForParent).not.toHaveBeenCalled();
  });

  it('studentAnnouncements delegates with tenant', async () => {
    await controller.studentAnnouncements(req());
    expect(inbox.studentAnnouncements).toHaveBeenCalledWith('t-1');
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
