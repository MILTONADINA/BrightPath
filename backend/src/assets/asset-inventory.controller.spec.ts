import { Test, TestingModule } from '@nestjs/testing';
import { AssetInventoryController } from './asset-inventory.controller';
import { AssetInventoryService } from './asset-inventory.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AssetInventoryController', () => {
  let controller: AssetInventoryController;

  const mockInventoryService = {
    list: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetInventoryController],
      providers: [
        { provide: AssetInventoryService, useValue: mockInventoryService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetInventoryController>(AssetInventoryController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: { user: { sub: string } } = { user: { sub: 'u1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('list', () => {
    it('forwards userId to the service', async () => {
      const page = {
        data: [{ id: 'inv-1' }],
        meta: { page: 2, limit: 50, total: 51, hasMore: false },
      };
      const query = { page: 2, limit: 50, search: 'paper' };
      mockInventoryService.list.mockResolvedValue(page);
      const result = await controller.list(query, req);
      expect(mockInventoryService.list).toHaveBeenCalledWith('u1', query);
      expect(result).toEqual(page);
    });
  });

  describe('create', () => {
    it('forwards body and userId to the service', async () => {
      mockInventoryService.create.mockResolvedValue({ id: 'inv-1' });
      const body = { item_name: 'Paper', quantity: 5 };
      const result = await controller.create(body, req);
      expect(mockInventoryService.create).toHaveBeenCalledWith(body, 'u1');
      expect(result).toEqual({ id: 'inv-1' });
    });
  });

  describe('update', () => {
    it('forwards id, body, and userId to the service', async () => {
      mockInventoryService.update.mockResolvedValue({
        id: 'inv-1',
        quantity: 9,
      });
      const body = { quantity: 9 };
      const result = await controller.update('inv-1', body, req);
      expect(mockInventoryService.update).toHaveBeenCalledWith(
        'inv-1',
        body,
        'u1',
      );
      expect(result).toEqual({ id: 'inv-1', quantity: 9 });
    });
  });

  describe('remove', () => {
    it('forwards id and userId to the service', async () => {
      mockInventoryService.remove.mockResolvedValue(undefined);
      const result = await controller.remove('inv-1', req);
      expect(mockInventoryService.remove).toHaveBeenCalledWith('inv-1', 'u1');
      expect(result).toBeUndefined();
    });
  });
});
