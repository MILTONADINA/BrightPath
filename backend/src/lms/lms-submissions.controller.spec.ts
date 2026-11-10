import { Test, TestingModule } from '@nestjs/testing';
import { LmsSubmissionsController } from './lms-submissions.controller';
import { LmsSubmissionsService } from './lms-submissions.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';

describe('LmsSubmissionsController', () => {
  let controller: LmsSubmissionsController;
  const service = { submit: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsSubmissionsController],
      providers: [{ provide: LmsSubmissionsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsSubmissionsController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates submit with the JWT subject, assignment id and dto', async () => {
    service.submit.mockResolvedValue({ id: 'sub1' });
    const dto = { submission_text: 'answer' } as any;
    const out = await controller.submit('a1', dto, req);
    expect(service.submit).toHaveBeenCalledWith('u1', 'a1', dto);
    expect(out).toEqual({ id: 'sub1' });
  });
});
