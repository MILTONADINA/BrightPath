import { Test, TestingModule } from '@nestjs/testing';
import { AssetCategoriesController } from './asset-categories.controller';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AssetCategoriesController', () => {
  let controller: AssetCategoriesController;

  const mockAssetsService = {
    getCategories: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetCategoriesController],
      providers: [{ provide: AssetsService, useValue: mockAssetsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetCategoriesController>(
      AssetCategoriesController,
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  const req: any = { user: { sub: 'u1' } };

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('getCategories', () => {
    it('forwards userId to the service', async () => {
      mockAssetsService.getCategories.mockResolvedValue([{ id: 'cat1' }]);
      const result = await controller.getCategories(req);
      expect(mockAssetsService.getCategories).toHaveBeenCalledWith('u1');
      expect(result).toEqual([{ id: 'cat1' }]);
    });
  });

  describe('createCategory', () => {
    it('forwards body and userId to the service', async () => {
      mockAssetsService.createCategory.mockResolvedValue({ id: 'cat1' });
      const body = { name: 'Furniture' };
      const result = await controller.createCategory(body as any, req);
      expect(mockAssetsService.createCategory).toHaveBeenCalledWith(body, 'u1');
      expect(result).toEqual({ id: 'cat1' });
    });
  });

  describe('updateCategory', () => {
    it('forwards id, body, and userId to the service', async () => {
      mockAssetsService.updateCategory.mockResolvedValue({
        id: 'cat1',
        name: 'New',
      });
      const body = { name: 'New' };
      const result = await controller.updateCategory('cat1', body as any, req);
      expect(mockAssetsService.updateCategory).toHaveBeenCalledWith(
        'cat1',
        body,
        'u1',
      );
      expect(result).toEqual({ id: 'cat1', name: 'New' });
    });
  });

  describe('deleteCategory', () => {
    it('forwards id and userId to the service', async () => {
      mockAssetsService.deleteCategory.mockResolvedValue({ deleted: true });
      const result = await controller.deleteCategory('cat1', req);
      expect(mockAssetsService.deleteCategory).toHaveBeenCalledWith(
        'cat1',
        'u1',
      );
      expect(result).toEqual({ deleted: true });
    });
  });
});
