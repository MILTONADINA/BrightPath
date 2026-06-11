import { Test, TestingModule } from '@nestjs/testing';
import { MiscSmsTemplatesController } from './misc-sms-templates.controller';
import { MiscSmsTemplatesService } from './misc-sms-templates.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscSmsTemplatesController', () => {
  let controller: MiscSmsTemplatesController;
  const service = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscSmsTemplatesController],
      providers: [{ provide: MiscSmsTemplatesService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscSmsTemplatesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list delegates with the caller sub and category filter', () => {
    service.list.mockReturnValue([]);
    expect(controller.list({ category: 'fees' } as any, user)).toEqual([]);
    expect(service.list).toHaveBeenCalledWith('u1', 'fees');
  });

  it('create delegates with the dto', () => {
    service.create.mockReturnValue({ id: 'tpl1' });
    const dto: any = { name: 'Welcome', body: 'Hi' };
    expect(controller.create(dto, user)).toEqual({ id: 'tpl1' });
    expect(service.create).toHaveBeenCalledWith('u1', dto);
  });

  it('update delegates with the id and dto', () => {
    service.update.mockReturnValue({ id: 'tpl1' });
    const dto: any = { body: 'New' };
    expect(controller.update('tpl1', dto, user)).toEqual({ id: 'tpl1' });
    expect(service.update).toHaveBeenCalledWith('u1', 'tpl1', dto);
  });

  it('remove delegates with the id', () => {
    service.remove.mockReturnValue({ success: true });
    expect(controller.remove('tpl1', user)).toEqual({ success: true });
    expect(service.remove).toHaveBeenCalledWith('u1', 'tpl1');
  });
});
