import { Test, TestingModule } from '@nestjs/testing';
import { CommunicationTemplatesReadController } from './communication-templates-read.controller';
import { CommunicationTemplatesReadService } from './communication-templates-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('CommunicationTemplatesReadController', () => {
  let controller: CommunicationTemplatesReadController;
  let service: Record<string, jest.Mock>;

  beforeEach(async () => {
    service = { list: jest.fn() };
    const module: TestingModule = await Test.createTestingModule({
      controllers: [CommunicationTemplatesReadController],
      providers: [
        { provide: CommunicationTemplatesReadService, useValue: service },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(CommunicationTemplatesReadController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => {
    expect(controller).toBeDefined();
  });

  it('forwards the caller sub to the service', async () => {
    service.list.mockResolvedValue([{ id: 'tpl-1' }]);
    const req = { user: { sub: 'u-1', tenant_id: 't-1' } };
    const res = await controller.list(req as never);
    expect(service.list).toHaveBeenCalledWith('u-1');
    expect(res).toEqual([{ id: 'tpl-1' }]);
  });
});
