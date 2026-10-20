import { Test, TestingModule } from '@nestjs/testing';
import { RubricsController } from './rubrics.controller';
import { RubricsService } from './rubrics.service';
import { RubricsWriteService } from './rubrics-write.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ForbiddenException } from '@nestjs/common';

describe('RubricsController', () => {
  let controller: RubricsController;

  const mockRubricsService = {
    listRubrics: jest.fn(),
    getRubricDetails: jest.fn(),
    remove: jest.fn(),
  };

  const mockRubricsWriteService = {
    create: jest.fn(),
    update: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [RubricsController],
      providers: [
        { provide: RubricsService, useValue: mockRubricsService },
        { provide: RubricsWriteService, useValue: mockRubricsWriteService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<RubricsController>(RubricsController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('delegates to the service with the JWT tenant and activeOnly', async () => {
    mockRubricsService.listRubrics.mockResolvedValue([]);
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest;

    const result = await controller.listRubrics({ activeOnly: true }, req);

    expect(mockRubricsService.listRubrics).toHaveBeenCalledWith('t1', true);
    expect(result).toEqual([]);
  });

  it('rejects with 403 and never calls the service when the tenant is absent on the JWT', async () => {
    const req = {
      user: { sub: 'u1' },
    } as unknown as AuthenticatedRequest;

    await expect(async () => controller.listRubrics({}, req)).rejects.toThrow(
      ForbiddenException,
    );

    expect(mockRubricsService.listRubrics).not.toHaveBeenCalled();
  });

  it('delegates getDetails using the JWT subject', async () => {
    mockRubricsService.getRubricDetails.mockResolvedValue({ id: 'r1' });
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest;

    const result = await controller.getDetails('r1', req);

    expect(mockRubricsService.getRubricDetails).toHaveBeenCalledWith(
      'r1',
      'u1',
    );
    expect(result).toEqual({ id: 'r1' });
  });

  it('delegates create to the write service with the JWT subject', async () => {
    mockRubricsWriteService.create.mockResolvedValue({ id: 'r2' });
    const dto = { name: 'New', max_points: 100 } as never;
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest;

    const result = await controller.create(dto, req);

    expect(mockRubricsWriteService.create).toHaveBeenCalledWith(dto, 'u1');
    expect(result).toEqual({ id: 'r2' });
  });

  it('delegates update to the write service with the JWT subject', async () => {
    mockRubricsWriteService.update.mockResolvedValue({ id: 'r1' });
    const dto = { name: 'Renamed' } as never;
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest;

    const result = await controller.update('r1', dto, req);

    expect(mockRubricsWriteService.update).toHaveBeenCalledWith(
      'r1',
      dto,
      'u1',
    );
    expect(result).toEqual({ id: 'r1' });
  });

  it('delegates delete using the JWT subject', async () => {
    mockRubricsService.remove.mockResolvedValue({ id: 'r1', deleted: true });
    const req = {
      user: { sub: 'u1', tenant_id: 't1' },
    } as unknown as AuthenticatedRequest;

    const result = await controller.remove('r1', req);

    expect(mockRubricsService.remove).toHaveBeenCalledWith('r1', 'u1');
    expect(result).toEqual({ id: 'r1', deleted: true });
  });
});
