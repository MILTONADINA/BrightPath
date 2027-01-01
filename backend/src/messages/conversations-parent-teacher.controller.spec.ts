import { PrismaService } from '../prisma/prisma.service';
import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsParentTeacherController } from './conversations-parent-teacher.controller';
import { ConversationsParentTeacherService } from './conversations-parent-teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('ConversationsParentTeacherController', () => {
  let controller: ConversationsParentTeacherController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = {
      listParentTeacher: jest.fn(),
      unreadCount: jest.fn(),
      availableTeachers: jest.fn(),
      markRead: jest.fn(),
      closeConversation: jest.fn(),
    };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ConversationsParentTeacherController],
      providers: [
        { provide: PrismaService, useValue: {} },
        { provide: ConversationsParentTeacherService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(ConversationsParentTeacherController);
  });

  afterEach(() => jest.clearAllMocks());

  it('forwards the caller sub to listParentTeacher', async () => {
    service.listParentTeacher.mockResolvedValue([]);
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } };
    const res = await controller.listParentTeacher(req as never);
    expect(service.listParentTeacher).toHaveBeenCalledWith('u-1');
    expect(res).toEqual([]);
  });

  it('forwards the caller sub to unreadCount', async () => {
    service.unreadCount.mockResolvedValue({ count: 0 });
    const req = { user: { sub: 'u-2' } };
    const res = await controller.unreadCount(req as never);
    expect(service.unreadCount).toHaveBeenCalledWith('u-2');
    expect(res).toEqual({ count: 0 });
  });

  it('forwards the caller sub to the relationship recipient directory', async () => {
    service.availableTeachers.mockResolvedValue([]);
    const req = { user: { sub: 'u-3' } };

    await expect(controller.availableTeachers(req as never)).resolves.toEqual(
      [],
    );
    expect(service.availableTeachers).toHaveBeenCalledWith('u-3');
  });

  it('forwards the authenticated caller and requested id to state mutations', async () => {
    service.markRead.mockResolvedValue({ success: true });
    service.closeConversation.mockResolvedValue({ success: true });
    const req = { user: { sub: 'u-2' } };

    await controller.markRead('conv-1', req as never);
    await controller.closeConversation('conv-1', req as never);

    expect(service.markRead).toHaveBeenCalledWith('u-2', 'conv-1');
    expect(service.closeConversation).toHaveBeenCalledWith('u-2', 'conv-1');
  });
});
