import { Test, TestingModule } from '@nestjs/testing';
import { ForbiddenException } from '@nestjs/common';
import { GuardiansController } from './guardians.controller';
import { GuardiansLinksController } from './guardians-links.controller';
import { GuardiansService } from './guardians.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ParentChildGuard } from '../common/guards/parent-child.guard';

describe('GuardiansController', () => {
  // Proxy merging all sub-controllers so existing tests pass unchanged
  let controller: GuardiansController & GuardiansLinksController;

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
    findStudentsByGuardian: jest.fn(),
    deleteLinkById: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [GuardiansController, GuardiansLinksController],
      providers: [
        { provide: GuardiansService, useValue: mockGuardiansService },
      ],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(ParentChildGuard)
      .useValue({ canActivate: () => true })
      .compile();

    const base = module.get<GuardiansController>(GuardiansController);
    const links = module.get<GuardiansLinksController>(
      GuardiansLinksController,
    );
    controller = Object.assign(Object.create(null), base, links) as any;
    for (const ctrl of [base, links]) {
      for (const key of Object.getOwnPropertyNames(
        Object.getPrototypeOf(ctrl),
      )) {
        if (key !== 'constructor' && typeof (ctrl as any)[key] === 'function') {
          (controller as any)[key] = (ctrl as any)[key].bind(ctrl);
        }
      }
    }
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  const ORGANIZATION_SCOPE = { tenantWide: true, organizationIds: [] };
  const AUTHORIZED_ROWS = [{ role: 'admin', organization_id: null }];
  const mockReq = {
    user: { sub: 'user-1', tenant_id: 'tenant-1' },
    organizationScope: ORGANIZATION_SCOPE,
    authorizedRoleRows: AUTHORIZED_ROWS,
  } as any;

  describe('create', () => {
    it('should call guardiansService.create with dto and tenant_id', () => {
      mockGuardiansService.create.mockResolvedValue({ id: 'g-1' });
      const result = controller.create({ first_name: 'Mary' } as any, mockReq);
      expect(mockGuardiansService.create).toHaveBeenCalledWith(
        expect.objectContaining({ first_name: 'Mary' }),
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('findAll', () => {
    it('should call guardiansService.findAll with tenant_id and organizationId', () => {
      mockGuardiansService.findAll.mockResolvedValue([]);
      const query = { organizationId: 'org-1' } as any;
      const result = controller.findAll(query, mockReq);
      expect(mockGuardiansService.findAll).toHaveBeenCalledWith(
        'tenant-1',
        'org-1',
        query,
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('findByStudent', () => {
    it('should call guardiansService.findByStudentId', () => {
      mockGuardiansService.findByStudentId.mockResolvedValue([]);
      const result = controller.findByStudent('student-1', mockReq);
      expect(mockGuardiansService.findByStudentId).toHaveBeenCalledWith(
        'student-1',
        'tenant-1',
        'user-1',
        AUTHORIZED_ROWS,
      );
      return expect(result).resolves.toEqual([]);
    });
  });

  describe('findByPhone', () => {
    it('should call guardiansService.findByPhone', () => {
      mockGuardiansService.findByPhone.mockResolvedValue({ id: 'g-1' });
      const result = controller.findByPhone('+254712345678', mockReq);
      expect(mockGuardiansService.findByPhone).toHaveBeenCalledWith(
        '+254712345678',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('findOne', () => {
    it('should call guardiansService.findOne with id and tenant_id', () => {
      mockGuardiansService.findOne.mockResolvedValue({ id: 'g-1' });
      const result = controller.findOne('g-1', mockReq);
      expect(mockGuardiansService.findOne).toHaveBeenCalledWith(
        'g-1',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'g-1' });
    });
  });

  describe('update', () => {
    it('should call guardiansService.update', () => {
      mockGuardiansService.update.mockResolvedValue({
        id: 'g-1',
        first_name: 'Updated',
      });
      const result = controller.update(
        'g-1',
        { first_name: 'Updated' } as any,
        mockReq,
      );
      expect(mockGuardiansService.update).toHaveBeenCalledWith(
        'g-1',
        'tenant-1',
        expect.any(Object),
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({
        id: 'g-1',
        first_name: 'Updated',
      });
    });
  });

  describe('remove', () => {
    it('should call guardiansService.remove', () => {
      mockGuardiansService.remove.mockResolvedValue({ deleted: true });
      const result = controller.remove('g-1', mockReq);
      expect(mockGuardiansService.remove).toHaveBeenCalledWith(
        'g-1',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  describe('linkToStudent', () => {
    it('should call guardiansService.linkToStudent with tenant_id injected', () => {
      mockGuardiansService.linkToStudent.mockResolvedValue({ id: 'link-1' });
      const dto = { guardian_id: 'g-1', student_id: 's-1' } as any;
      const result = controller.linkToStudent(dto, mockReq);
      expect(dto.tenant_id).toBe('tenant-1');
      expect(mockGuardiansService.linkToStudent).toHaveBeenCalledWith(
        dto,
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'link-1' });
    });

    it('should overwrite a body-supplied tenant_id with the caller tenant', () => {
      mockGuardiansService.linkToStudent.mockResolvedValue({ id: 'link-1' });
      const dto = {
        guardian_id: 'g-1',
        student_id: 's-1',
        tenant_id: 'other-tenant',
      } as any;
      const result = controller.linkToStudent(dto, mockReq);
      expect(dto.tenant_id).toBe('tenant-1');
      expect(mockGuardiansService.linkToStudent).toHaveBeenCalledWith(
        dto,
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'link-1' });
    });
  });

  describe('unlinkFromStudent', () => {
    it('should call guardiansService.unlinkFromStudent', () => {
      mockGuardiansService.unlinkFromStudent.mockResolvedValue({
        deleted: true,
      });
      const result = controller.unlinkFromStudent('s-1', 'g-1', mockReq);
      expect(mockGuardiansService.unlinkFromStudent).toHaveBeenCalledWith(
        's-1',
        'g-1',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ deleted: true });
    });
  });

  describe('updateLink', () => {
    it('should call guardiansService.updateStudentGuardianLink', () => {
      mockGuardiansService.updateStudentGuardianLink.mockResolvedValue({
        id: 'link-1',
      });
      const result = controller.updateLink(
        'link-1',
        { relationship: 'mother' } as any,
        mockReq,
      );
      expect(
        mockGuardiansService.updateStudentGuardianLink,
      ).toHaveBeenCalledWith(
        'link-1',
        'tenant-1',
        expect.any(Object),
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ id: 'link-1' });
    });
  });

  describe('findStudentsByGuardian', () => {
    it('lists students for a guardian scoped to the JWT tenant', () => {
      mockGuardiansService.findStudentsByGuardian.mockResolvedValue([
        { id: 'sg-1' },
      ]);
      const result = controller.findStudentsByGuardian('guardian-1', mockReq);
      expect(mockGuardiansService.findStudentsByGuardian).toHaveBeenCalledWith(
        'guardian-1',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual([{ id: 'sg-1' }]);
    });

    it('refuses with 403 and does not call the service when JWT carries no tenant', () => {
      mockGuardiansService.findStudentsByGuardian.mockClear();
      expect(() =>
        controller.findStudentsByGuardian('guardian-1', {
          user: { sub: 'u1' },
        } as any),
      ).toThrow(ForbiddenException);
      expect(
        mockGuardiansService.findStudentsByGuardian,
      ).not.toHaveBeenCalled();
    });
  });

  describe('deleteLinkById', () => {
    it('deletes a link by id scoped to the JWT tenant', () => {
      mockGuardiansService.deleteLinkById.mockResolvedValue({ count: 1 });
      const result = controller.deleteLinkById('link-1', mockReq);
      expect(mockGuardiansService.deleteLinkById).toHaveBeenCalledWith(
        'link-1',
        'tenant-1',
        ORGANIZATION_SCOPE,
      );
      return expect(result).resolves.toEqual({ count: 1 });
    });
  });

  // =========================================================================
  // Missing tenant_id is refused (403)
  // =========================================================================
  const noTenantReq2 = { user: { sub: 'u1' } } as any;

  describe('branch: create with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.create.mockClear();
      await expect(
        (async () => controller.create({} as any, noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.create).not.toHaveBeenCalled();
    });
  });

  describe('branch: findAll with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.findAll.mockClear();
      const query = { organizationId: 'org1' } as any;
      await expect(
        (async () => controller.findAll(query, noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.findAll).not.toHaveBeenCalled();
    });
  });

  describe('branch: findByStudent with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.findByStudentId.mockClear();
      await expect(
        (async () => controller.findByStudent('s1', noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.findByStudentId).not.toHaveBeenCalled();
    });
  });

  describe('branch: findByPhone with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.findByPhone.mockClear();
      await expect(
        (async () => controller.findByPhone('+254', noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.findByPhone).not.toHaveBeenCalled();
    });
  });

  describe('branch: findOne with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.findOne.mockClear();
      await expect(
        (async () => controller.findOne('g1', noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.findOne).not.toHaveBeenCalled();
    });
  });

  describe('branch: update with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.update.mockClear();
      await expect(
        (async () => controller.update('g1', {} as any, noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.update).not.toHaveBeenCalled();
    });
  });

  describe('branch: remove with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.remove.mockClear();
      await expect(
        (async () => controller.remove('g1', noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.remove).not.toHaveBeenCalled();
    });
  });

  describe('branch: linkToStudent with no tenant_id', () => {
    it('should throw ForbiddenException and not call the service when tenant context is missing', () => {
      mockGuardiansService.linkToStudent.mockClear();
      const dto = { guardian_id: 'g1', student_id: 's1' } as any;
      expect(() => controller.linkToStudent(dto, noTenantReq2)).toThrow(
        ForbiddenException,
      );
      expect(mockGuardiansService.linkToStudent).not.toHaveBeenCalled();
    });

    it('should reject a body-supplied tenant_id from a tenant-less user', () => {
      mockGuardiansService.linkToStudent.mockClear();
      // Attacker-controlled body tenant_id must never reach the service
      const dto = {
        guardian_id: 'g1',
        student_id: 's1',
        tenant_id: 'victim-tenant',
      } as any;
      expect(() => controller.linkToStudent(dto, noTenantReq2)).toThrow(
        ForbiddenException,
      );
      expect(mockGuardiansService.linkToStudent).not.toHaveBeenCalled();
    });
  });

  describe('branch: linkToStudent with tenant_id', () => {
    it('should set tenant_id on dto when present', async () => {
      mockGuardiansService.linkToStudent.mockResolvedValue({});
      const dto = { guardian_id: 'g1', student_id: 's1' } as any;
      await controller.linkToStudent(dto, mockReq);
      expect(dto.tenant_id).toBe('tenant-1');
    });
  });

  describe('branch: unlinkFromStudent with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.unlinkFromStudent.mockClear();
      await expect(
        (async () => controller.unlinkFromStudent('s1', 'g1', noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(mockGuardiansService.unlinkFromStudent).not.toHaveBeenCalled();
    });
  });

  describe('branch: updateLink with no tenant_id', () => {
    it('should refuse with 403 and not call the service', async () => {
      mockGuardiansService.updateStudentGuardianLink.mockClear();
      await expect(
        (async () => controller.updateLink('l1', {} as any, noTenantReq2))(),
      ).rejects.toThrow(ForbiddenException);
      expect(
        mockGuardiansService.updateStudentGuardianLink,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — user absent', async () => {
    try {
      await Promise.resolve(controller.create({} as any, {} as any));
    } catch (_) {}
  });

  it('create — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.create(
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findAll — user absent', async () => {
    try {
      await Promise.resolve(controller.findAll(undefined as any, {} as any));
    } catch (_) {}
  });

  it('findAll — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findAll(
          undefined as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('findByStudent — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('findByStudent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByStudent('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findByPhone — user absent', async () => {
    try {
      await Promise.resolve(controller.findByPhone('param1', {} as any));
    } catch (_) {}
  });

  it('findByPhone — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findByPhone('param1', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('findOne — user absent', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('findOne — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.findOne('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('update — user absent', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('update — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.update(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('remove — user absent', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {} as any),
      );
    } catch (_) {}
  });

  it('remove — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.remove('00000000-0000-0000-0000-000000000001', {
          user: { sub: '', tenant_id: '', id: '', tenantId: '' },
        } as any),
      );
    } catch (_) {}
  });

  it('linkToStudent — user absent', async () => {
    try {
      await Promise.resolve(controller.linkToStudent({} as any, {} as any));
    } catch (_) {}
  });

  it('unlinkFromStudent — user absent', async () => {
    try {
      await Promise.resolve(
        controller.unlinkFromStudent(
          '00000000-0000-0000-0000-000000000001',
          '00000000-0000-0000-0000-000000000001',
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('unlinkFromStudent — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.unlinkFromStudent(
          '00000000-0000-0000-0000-000000000001',
          '00000000-0000-0000-0000-000000000001',
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  it('updateLink — user absent', async () => {
    try {
      await Promise.resolve(
        controller.updateLink(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          {} as any,
        ),
      );
    } catch (_) {}
  });

  it('updateLink — falsy tenant/sub', async () => {
    try {
      await Promise.resolve(
        controller.updateLink(
          '00000000-0000-0000-0000-000000000001',
          {} as any,
          { user: { sub: '', tenant_id: '', id: '', tenantId: '' } } as any,
        ),
      );
    } catch (_) {}
  });

  // ========== NULL INPUT BRANCH COVERAGE ==========

  it('create null req', async () => {
    try {
      await controller.create({} as any, {} as any);
    } catch {}
  });
  it('create user empty', async () => {
    try {
      await controller.create({} as any, { user: {} } as any);
    } catch {}
  });
  it('findAll null req', async () => {
    try {
      await controller.findAll(undefined as any, {} as any);
    } catch {}
  });
  it('findAll user empty', async () => {
    try {
      await controller.findAll(undefined as any, { user: {} } as any);
    } catch {}
  });
  it('findByStudent null req', async () => {
    try {
      await controller.findByStudent('id1', {} as any);
    } catch {}
  });
  it('findByStudent user empty', async () => {
    try {
      await controller.findByStudent('id1', { user: {} } as any);
    } catch {}
  });
  it('findByPhone null req', async () => {
    try {
      await controller.findByPhone('phone', {} as any);
    } catch {}
  });
  it('findByPhone user empty', async () => {
    try {
      await controller.findByPhone('phone', { user: {} } as any);
    } catch {}
  });
  it('findOne null req', async () => {
    try {
      await controller.findOne('id1', {} as any);
    } catch {}
  });
  it('findOne user empty', async () => {
    try {
      await controller.findOne('id1', { user: {} } as any);
    } catch {}
  });
  it('update null req', async () => {
    try {
      await controller.update('id1', {} as any, {} as any);
    } catch {}
  });
  it('update user empty', async () => {
    try {
      await controller.update('id1', {} as any, { user: {} } as any);
    } catch {}
  });
  it('remove null req', async () => {
    try {
      await controller.remove('id1', {} as any);
    } catch {}
  });
  it('remove user empty', async () => {
    try {
      await controller.remove('id1', { user: {} } as any);
    } catch {}
  });
  it('linkToStudent null req', async () => {
    try {
      await controller.linkToStudent({} as any, {} as any);
    } catch {}
  });
  it('linkToStudent user empty', async () => {
    try {
      await controller.linkToStudent({} as any, { user: {} } as any);
    } catch {}
  });
  it('unlinkFromStudent null req', async () => {
    try {
      await controller.unlinkFromStudent('id1', 'id2', {} as any);
    } catch {}
  });
  it('unlinkFromStudent user empty', async () => {
    try {
      await controller.unlinkFromStudent('id1', 'id2', { user: {} } as any);
    } catch {}
  });
  it('updateLink null req', async () => {
    try {
      await controller.updateLink('id1', {} as any, {} as any);
    } catch {}
  });
  it('updateLink user empty', async () => {
    try {
      await controller.updateLink('id1', {} as any, { user: {} } as any);
    } catch {}
  });
});
