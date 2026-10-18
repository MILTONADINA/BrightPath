import { Test, TestingModule } from '@nestjs/testing';
import { Reflector } from '@nestjs/core';
import { AssetsStoresController } from './assets-stores.controller';
import { AssetsStoresService } from './assets-stores.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';

describe('AssetsStoresController', () => {
  let controller: AssetsStoresController;
  const service = {
    getStats: jest.fn().mockResolvedValue({ totalItems: 0 }),
    listItems: jest.fn().mockResolvedValue([]),
    getItem: jest.fn().mockResolvedValue({ id: 'i1' }),
    updateItemQuantity: jest.fn().mockResolvedValue({ id: 'i1' }),
    listTransactions: jest.fn().mockResolvedValue([]),
    createTransaction: jest.fn().mockResolvedValue({ id: 't1' }),
    listRequisitions: jest.fn().mockResolvedValue([]),
    processRequisition: jest.fn().mockResolvedValue({ id: 'r1' }),
  };
  const req = { user: { sub: 'user-1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetsStoresController],
      providers: [{ provide: AssetsStoresService, useValue: service }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(AssetsStoresController);
    jest.clearAllMocks();
  });

  it('getStats delegates with the JWT sub', async () => {
    await controller.getStats(req);
    expect(service.getStats).toHaveBeenCalledWith('user-1');
  });

  it('listItems forwards search + numeric limit (and the undefined-limit branch)', async () => {
    // ParseIntPipe converts ?limit to a number before the handler runs; a unit
    // call passes the already-parsed number.
    await controller.listItems(req, 'rice', 25, 3);
    expect(service.listItems).toHaveBeenCalledWith('user-1', 'rice', 25, 3);
    await controller.listItems(req);
    expect(service.listItems).toHaveBeenLastCalledWith(
      'user-1',
      undefined,
      undefined,
      undefined,
    );
  });

  it('getItem forwards the JWT sub + id', async () => {
    await controller.getItem('i1', req);
    expect(service.getItem).toHaveBeenCalledWith('user-1', 'i1');
  });

  it('updateItem forwards id + current_quantity', async () => {
    await controller.updateItem('i1', { current_quantity: 5 } as never, req);
    expect(service.updateItemQuantity).toHaveBeenCalledWith('user-1', 'i1', 5);
  });

  it('listTransactions forwards numeric limit (and the undefined-limit branch)', async () => {
    // ParseIntPipe converts ?limit before the handler; a unit call passes the
    // already-parsed number.
    await controller.listTransactions(req, 10);
    expect(service.listTransactions).toHaveBeenCalledWith('user-1', 10);
    await controller.listTransactions(req);
    expect(service.listTransactions).toHaveBeenLastCalledWith(
      'user-1',
      undefined,
    );
  });

  it('createTransaction forwards the dto', async () => {
    const dto = { item_id: 'i1', type: 'in', quantity: 3 } as never;
    await controller.createTransaction(dto, req);
    expect(service.createTransaction).toHaveBeenCalledWith('user-1', dto);
  });

  it('listRequisitions forwards the optional status', async () => {
    await controller.listRequisitions(req, 'pending');
    expect(service.listRequisitions).toHaveBeenCalledWith('user-1', 'pending');
  });

  it('processRequisition forwards id + status', async () => {
    await controller.processRequisition(
      'r1',
      { status: 'approved' } as never,
      req,
    );
    expect(service.processRequisition).toHaveBeenCalledWith(
      'user-1',
      'r1',
      'approved',
    );
  });

  describe('RBAC role policy (RolesGuard contract)', () => {
    // RolesGuard is exact set-membership (no hierarchy), so the @Roles
    // metadata is the contract: the store_keeper that owns the dashboard must
    // be admitted, and teacher must be dropped from these inventory writes.
    const reflector = new Reflector();
    const proto = AssetsStoresController.prototype;
    const handlers: Array<keyof AssetsStoresController> = [
      'getStats',
      'listItems',
      'updateItem',
      'listTransactions',
      'createTransaction',
      'listRequisitions',
      'processRequisition',
    ];

    it.each(handlers)(
      '%s admits ADMIN + STORE_KEEPER and never TEACHER',
      (handler) => {
        const roles = reflector.get<AppRole[]>(
          ROLES_KEY,
          proto[handler] as (...args: never[]) => unknown,
        );
        expect(roles).toEqual([UserRole.ADMIN, UserRole.STORE_KEEPER]);
        expect(roles).not.toContain(UserRole.TEACHER);
      },
    );
  });
});
