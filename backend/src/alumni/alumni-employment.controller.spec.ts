import { ForbiddenException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { AlumniEmploymentController } from './alumni-employment.controller';
import { AlumniService } from './alumni.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Request } from 'express';

describe('AlumniEmploymentController', () => {
  let controller: AlumniEmploymentController;

  const mockAlumniService = {
    addEmployment: jest.fn(),
    updateEmployment: jest.fn(),
    deleteEmployment: jest.fn(),
  };

  const mockReq = (overrides?: Partial<{ tenant_id: string }>) =>
    ({ user: { tenant_id: 'tenant-1', ...overrides } }) as unknown as Request;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AlumniEmploymentController],
      providers: [{ provide: AlumniService, useValue: mockAlumniService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();
    controller = module.get<AlumniEmploymentController>(
      AlumniEmploymentController,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(controller).toBeDefined());

  describe('addEmployment', () => {
    it('should add employment record with alumni_id', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({ id: 'e1' });
      const dto = { company: 'ACME', position: 'Engineer' };
      await controller.addEmployment('alumni-1', dto as any, mockReq());
      expect(mockAlumniService.addEmployment).toHaveBeenCalledWith(
        'tenant-1',
        expect.objectContaining({ alumni_id: 'alumni-1' }),
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.addEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () =>
          controller.addEmployment('alumni-1', {} as never, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('updateEmployment', () => {
    it('should update employment record', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({ id: 'e1' });
      await controller.updateEmployment(
        'e1',
        { position: 'Senior' } as any,
        mockReq(),
      );
      expect(mockAlumniService.updateEmployment).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
        { position: 'Senior' },
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.updateEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () =>
          controller.updateEmployment('e1', {} as never, {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });

  describe('deleteEmployment', () => {
    it('should delete employment record', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({ id: 'e1' });
      await controller.deleteEmployment('e1', mockReq());
      expect(mockAlumniService.deleteEmployment).toHaveBeenCalledWith(
        'e1',
        'tenant-1',
      );
    });

    it('refuses with 403 when the JWT has no tenant_id', async () => {
      mockAlumniService.deleteEmployment.mockResolvedValue({ id: 'e1' });
      await expect(
        (async () => controller.deleteEmployment('e1', {} as never))(),
      ).rejects.toThrow(ForbiddenException);
      Object.values(mockAlumniService).forEach((fn) =>
        expect(fn).not.toHaveBeenCalled(),
      );
    });
  });
});
