import { Test, TestingModule } from '@nestjs/testing';
import { MaintenanceFacilitiesController } from './maintenance-facilities.controller';
import { MaintenanceFacilitiesService } from './maintenance-facilities.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

describe('MaintenanceFacilitiesController', () => {
  let controller: MaintenanceFacilitiesController;

  const svc = {
    list: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  };
  const req = (sub = 'user-1') =>
    ({ user: { sub } }) as unknown as AuthenticatedRequest;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MaintenanceFacilitiesController],
      providers: [{ provide: MaintenanceFacilitiesService, useValue: svc }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get(MaintenanceFacilitiesController);
  });

  afterEach(() => jest.clearAllMocks());

  it('is defined', () => expect(controller).toBeDefined());

  it('list → service.list(sub)', () => {
    svc.list.mockReturnValue('l');
    expect(controller.list(req('a'))).toBe('l');
    expect(svc.list).toHaveBeenCalledWith('a');
  });

  it('findOne → service.findOne(sub, id)', () => {
    svc.findOne.mockReturnValue('one');
    expect(controller.findOne(req('a'), 'f1')).toBe('one');
    expect(svc.findOne).toHaveBeenCalledWith('a', 'f1');
  });

  it('create → service.create(sub, dto)', () => {
    const dto = { name: 'Lab' };
    controller.create(req('a'), dto);
    expect(svc.create).toHaveBeenCalledWith('a', dto);
  });

  it('update → service.update(sub, id, dto)', () => {
    const dto = { status: 'inactive' as const };
    controller.update(req('a'), 'f1', dto);
    expect(svc.update).toHaveBeenCalledWith('a', 'f1', dto);
  });
});
