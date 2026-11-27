import { Test, TestingModule } from '@nestjs/testing';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { MiscBatchOperationsController } from './misc-batch-operations.controller';
import { MiscBatchOperationsService } from './misc-batch-operations.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('MiscBatchOperationsController', () => {
  let controller: MiscBatchOperationsController;
  const service = { list: jest.fn(), cancel: jest.fn() };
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

  it('cancel delegates with the operation id', () => {
    service.cancel.mockReturnValue({ success: true });
    expect(controller.cancel('b1', user)).toEqual({ success: true });
    expect(service.cancel).toHaveBeenCalledWith('u1', 'b1');
  });

  it('publishes history and cancellation, never the workerless create contract', () => {
    const prototype = MiscBatchOperationsController.prototype;
    const routes = Object.getOwnPropertyNames(prototype).flatMap((name) => {
      if (name === 'constructor') return [];
      const handler = prototype[name as keyof typeof prototype];
      if (typeof handler !== 'function') return [];
      const path = Reflect.getMetadata(PATH_METADATA, handler);
      if (path === undefined) return [];
      return [
        {
          method: Reflect.getMetadata(METHOD_METADATA, handler),
          path,
        },
      ];
    });

    expect(routes).toEqual([
      { method: RequestMethod.GET, path: '/' },
      { method: RequestMethod.POST, path: ':operationId/cancel' },
    ]);
    expect(routes).not.toContainEqual({
      method: RequestMethod.POST,
      path: '/',
    });
  });
});
