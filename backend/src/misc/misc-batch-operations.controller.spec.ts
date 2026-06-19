import { Test, TestingModule } from '@nestjs/testing';
import { MiscBatchOperationsController } from './misc-batch-operations.controller';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscBatchOperationsController', () => {
  let controller: MiscBatchOperationsController;
  const service = { list: jest.fn(), create: jest.fn(), cancel: jest.fn() };
  const user = { sub: 'u1' };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MiscBatchOperationsController],
      providers: [{ provide: MiscBatchOperationsService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MiscBatchOperationsController);
  });

  afterEach(() => jest.clearAllMocks());

  it('list delegates with the caller sub and query', () => {
    service.list.mockReturnValue([]);
    const q: any = { status: 'pending' };
    expect(controller.list(q, user)).toEqual([]);
    expect(service.list).toHaveBeenCalledWith('u1', q);
  });

  it('create delegates with the dto', () => {
    service.create.mockReturnValue({ id: 'b1' });
    const dto: any = { operation_type: 'enroll' };
    expect(controller.create(dto, user)).toEqual({ id: 'b1' });
    expect(service.create).toHaveBeenCalledWith('u1', dto);
  });

  it('cancel delegates with the operation id', () => {
    service.cancel.mockReturnValue({ success: true });
    expect(controller.cancel('b1', user)).toEqual({ success: true });
    expect(service.cancel).toHaveBeenCalledWith('u1', 'b1');
  });
});
