import { Test, TestingModule } from '@nestjs/testing';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';

describe('LmsForumsController', () => {
  let controller: LmsForumsController;
  const service = {
    createForum: jest.fn(),
    createPost: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsForumsController],
      providers: [{ provide: LmsForumsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsForumsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates createForum with the JWT subject and dto', async () => {
    service.createForum.mockResolvedValue({ id: 'f1' });
    const dto = { title: 'Week 1' } as any;
    const out = await controller.createForum(dto, req);
    expect(service.createForum).toHaveBeenCalledWith('u1', dto, []);
    expect(out).toEqual({ id: 'f1' });
  });

  it('delegates createPost with subject, forumId param, and dto', async () => {
    service.createPost.mockResolvedValue({ id: 'p1' });
    const dto = { content: 'hello' } as any;
    const out = await controller.createPost('forum-1', dto, req);
    expect(service.createPost).toHaveBeenCalledWith('u1', 'forum-1', dto, []);
    expect(out).toEqual({ id: 'p1' });
  });
});
