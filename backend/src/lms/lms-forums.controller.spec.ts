import { Test, TestingModule } from '@nestjs/testing';
import { LmsForumsController } from './lms-forums.controller';
import { LmsForumsService } from './lms-forums.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

describe('LmsForumsController', () => {
  let controller: LmsForumsController;
  const service = {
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

  it('delegates createPost with subject, forumId param, and dto', () => {
    const dto = { content: 'hello' } as any;
    controller.createPost('forum-1', dto, req);
    expect(service.createPost).toHaveBeenCalledWith('u1', 'forum-1', dto, []);
  });
});

describe('LmsForumsController legacy write path (feature 68)', () => {
  it('refuses the legacy post with a typed code through the real service', async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsForumsController],
      providers: [LmsForumsService],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    const controller = module.get(LmsForumsController);
    let err: unknown;
    try {
      controller.createPost('forum-1', { content: 'hi' } as any, {
        user: { sub: 'u1' },
      } as any);
    } catch (e) {
      err = e;
    }
    expect(err).toBeInstanceOf(DomainException);
    expect((err as DomainException).code).toBe(ErrorCode.OPERATION_NOT_PERMITTED);
    expect((err as DomainException).getStatus()).toBe(403);
  });
});
