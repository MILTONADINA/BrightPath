import { Test, TestingModule } from '@nestjs/testing';
import { AssetsController } from './assets.controller';
import { AssetsService } from './assets.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('AssetsController', () => {
  let controller: AssetsController;

  const mockAssetsService = {
    getCategories: jest.fn(),
    createCategory: jest.fn(),
    updateCategory: jest.fn(),
    deleteCategory: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    assignAsset: jest.fn(),
    unassignAsset: jest.fn(),
    transferAssets: jest.fn(),
    getStats: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AssetsController],
      providers: [
        { provide: AssetsService, useValue: mockAssetsService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<AssetsController>(AssetsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should have GET methods', () => {
    expect(controller.getCategories).toBeDefined();
    expect(controller.findAll).toBeDefined();
    expect(controller.findOne).toBeDefined();
    expect(controller.getStats).toBeDefined();
  });

  it('should have POST methods', () => {
    expect(controller.createCategory).toBeDefined();
    expect(controller.create).toBeDefined();
    expect(controller.assignAsset).toBeDefined();
    expect(controller.transferAssets).toBeDefined();
  });

  it('should have PATCH methods', () => {
    expect(controller.updateCategory).toBeDefined();
    expect(controller.update).toBeDefined();
  });

  it('should have DELETE methods', () => {
    expect(controller.deleteCategory).toBeDefined();
    expect(controller.remove).toBeDefined();
  });
});
