import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { ClassesSubjectsController } from './classes-subjects.controller';
import { ClassesService } from './classes.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('ClassesSubjectsController', () => {
  let controller: ClassesSubjectsController;

  const mockClassesService = {
    getSubjects: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ClassesSubjectsController],
      providers: [{ provide: ClassesService, useValue: mockClassesService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<ClassesSubjectsController>(
      ClassesSubjectsController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('lists subjects scoping by the callers tenant from the JWT', async () => {
    const rows = [{ id: 'cs-1', subjects: { id: 's-1', name: 'Math' } }];
    mockClassesService.getSubjects.mockResolvedValue(rows);
    const req = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
    } as unknown as Request;

    const result = await controller.getSubjects('class-1', req);

    expect(mockClassesService.getSubjects).toHaveBeenCalledWith(
      'class-1',
      'tenant-1',
      { tenantWide: false, organizationIds: [] },
    );
    expect(result).toBe(rows);
  });

  it('falls back to empty tenant when JWT carries no tenant_id', async () => {
    mockClassesService.getSubjects.mockResolvedValue([]);
    const req = { user: { sub: 'user-1' } } as unknown as Request;
    await expect(
      Promise.resolve().then(() => controller.getSubjects('class-1', req)),
    ).rejects.toThrow(ForbiddenException);
    expect(mockClassesService.getSubjects).not.toHaveBeenCalled();
  });
});
