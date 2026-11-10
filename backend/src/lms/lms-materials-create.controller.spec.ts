import { Test, TestingModule } from '@nestjs/testing';
import { LmsMaterialsCreateController } from './lms-materials-create.controller';
import { LmsMaterialsCreateService } from './lms-materials-create.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { LmsCapabilityGuard } from './lms-capability.guard';

describe('LmsMaterialsCreateController', () => {
  let controller: LmsMaterialsCreateController;
  const service = {
    create: jest.fn(),
    uploadFile: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LmsMaterialsCreateController],
      providers: [{ provide: LmsMaterialsCreateService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(LmsCapabilityGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(LmsMaterialsCreateController);
  });

  afterEach(() => jest.clearAllMocks());

  const req: any = { user: { sub: 'u1', tenant_id: 't1' } };

  it('delegates create with the JWT subject and dto', async () => {
    service.create.mockResolvedValue({ id: 'm1' });
    const dto = { title: 'Notes', material_type: 'document' } as any;
    const out = await controller.create(dto, req);
    expect(service.create).toHaveBeenCalledWith('u1', dto, []);
    expect(out).toEqual({ id: 'm1' });
  });

  it('delegates uploadFile with the JWT subject and file', async () => {
    service.uploadFile.mockResolvedValue({ url: 'https://x/y' });
    const file = { originalname: 'a.pdf' } as any;
    const out = await controller.uploadFile(file, req);
    expect(service.uploadFile).toHaveBeenCalledWith('u1', file);
    expect(out).toEqual({ url: 'https://x/y' });
  });
});
