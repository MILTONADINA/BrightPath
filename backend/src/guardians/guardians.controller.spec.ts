import { Test, TestingModule } from '@nestjs/testing';
import { GuardiansController } from './guardians.controller';
import { GuardiansService } from './guardians.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('GuardiansController', () => {
  let controller: GuardiansController;

  const mockGuardiansService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findByStudentId: jest.fn(),
    findByPhone: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
    linkToStudent: jest.fn(),
    unlinkFromStudent: jest.fn(),
    updateStudentGuardianLink: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GuardiansController],
      providers: [
        { provide: GuardiansService, useValue: mockGuardiansService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<GuardiansController>(GuardiansController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const mockReq = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as any;

  describe('create', () => {
    it('should call guardiansService.create with dto and tenant_id', () => {
      mockGuardiansService.create.mockResolvedValue({ id: 'g-1' });
      const result = controller.create({ first_name: 'Mary' } as any, mockReq);
      expect(mockGuardiansService.create).toHaveBeenCalledWith(expect.objectContaining({ first_name: 'Mary' }), 'tenant-1');
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('findAll', () => {
    it('should call guardiansService.findAll with tenant_id and organizationId', () => {
      mockGuardiansService.findAll.mockResolvedValue([]);
      const result = controller.findAll('org-1', mockReq);
      expect(mockGuardiansService.findAll).toHaveBeenCalledWith('tenant-1', 'org-1');
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('findByStudent', () => {
    it('should call guardiansService.findByStudentId', () => {
      mockGuardiansService.findByStudentId.mockResolvedValue([]);
      const result = controller.findByStudent('student-1', mockReq);
      expect(mockGuardiansService.findByStudentId).toHaveBeenCalledWith('student-1', 'tenant-1');
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('findByPhone', () => {
    it('should call guardiansService.findByPhone', () => {
      mockGuardiansService.findByPhone.mockResolvedValue({ id: 'g-1' });
      const result = controller.findByPhone('+254712345678', mockReq);
      expect(mockGuardiansService.findByPhone).toHaveBeenCalledWith('+254712345678', 'tenant-1');
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('findOne', () => {
    it('should call guardiansService.findOne with id and tenant_id', () => {
      mockGuardiansService.findOne.mockResolvedValue({ id: 'g-1' });
      const result = controller.findOne('g-1', mockReq);
      expect(mockGuardiansService.findOne).toHaveBeenCalledWith('g-1', 'tenant-1');
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('update', () => {
    it('should call guardiansService.update', () => {
      mockGuardiansService.update.mockResolvedValue({ id: 'g-1', first_name: 'Updated' });
      const result = controller.update('g-1', { first_name: 'Updated' } as any, mockReq);
      expect(mockGuardiansService.update).toHaveBeenCalledWith('g-1', 'tenant-1', expect.any(Object));
      return expect(result).resolves.toEqual({ id: 'g-1', first_name: 'Updated' });
    });
  });

  describe('remove', () => {
    it('should call guardiansService.remove', () => {
      mockGuardiansService.remove.mockResolvedValue({ deleted: true });
      const result = controller.remove('g-1', mockReq);
      expect(mockGuardiansService.remove).toHaveBeenCalledWith('g-1', 'tenant-1');
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  describe('linkToStudent', () => {
    it('should call guardiansService.linkToStudent with tenant_id injected', () => {
      mockGuardiansService.linkToStudent.mockResolvedValue({ id: 'link-1' });
      const dto = { guardian_id: 'g-1', student_id: 's-1' } as any;
      const result = controller.linkToStudent(dto, mockReq);
      expect(dto.tenant_id).toBe('tenant-1');
      expect(mockGuardiansService.linkToStudent).toHaveBeenCalledWith(dto);
      return expect(result).resolves.toEqual({ id: 'link-1' });
    });
  });

  describe('unlinkFromStudent', () => {
    it('should call guardiansService.unlinkFromStudent', () => {
      mockGuardiansService.unlinkFromStudent.mockResolvedValue({ deleted: true });
      const result = controller.unlinkFromStudent('s-1', 'g-1', mockReq);
      expect(mockGuardiansService.unlinkFromStudent).toHaveBeenCalledWith('s-1', 'g-1', 'tenant-1');
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  describe('updateLink', () => {
    it('should call guardiansService.updateStudentGuardianLink', () => {
      mockGuardiansService.updateStudentGuardianLink.mockResolvedValue({ id: 'link-1' });
      const result = controller.updateLink('link-1', { relationship: 'mother' } as any, mockReq);
      expect(mockGuardiansService.updateStudentGuardianLink).toHaveBeenCalledWith('link-1', 'tenant-1', expect.any(Object));
      return expect(result).resolves.toEqual({ id: 'link-1' });
    });
  });
});
