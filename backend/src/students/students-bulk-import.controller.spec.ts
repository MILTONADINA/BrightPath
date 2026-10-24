import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { StudentsBulkImportController } from './students-bulk-import.controller';
import { StudentsService } from './students.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import {
  FeatureEntitlementGuard,
  REQUIRED_ENTITLEMENT_KEY,
} from '../entitlements/feature-entitlement.guard';

describe('StudentsBulkImportController', () => {
  let controller: StudentsBulkImportController;

  const mockStudentsService = { bulkImport: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [StudentsBulkImportController],
      providers: [{ provide: StudentsService, useValue: mockStudentsService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(FeatureEntitlementGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get(StudentsBulkImportController);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ========== BULK IMPORT ==========
  describe('bulkImportStudents', () => {
    it('is backend-gated by the bulk_operations entitlement', () => {
      const handler = StudentsBulkImportController.prototype.bulkImportStudents;
      const guards =
        (Reflect.getMetadata(GUARDS_METADATA, handler) as
          Array<{ name?: string }> | undefined) ?? [];
      expect(guards.map((guard) => guard.name)).toContain(
        'FeatureEntitlementGuard',
      );
      expect(Reflect.getMetadata(REQUIRED_ENTITLEMENT_KEY, handler)).toBe(
        'bulk_operations',
      );
    });

    it('should call service with students array, tenant_id, and user sub', () => {
      const dto = {
        students: [{ first_name: 'A' }, { first_name: 'B' }],
      } as never;
      const req = { user: { sub: 'user-1', tenant_id: 'tenant-1' } } as never;
      controller.bulkImportStudents(dto, req);
      expect(mockStudentsService.bulkImport).toHaveBeenCalledWith(
        dto.students,
        'tenant-1',
        'user-1',
      );
    });

    it('refuses a caller with no tenant instead of passing an empty string', () => {
      mockStudentsService.bulkImport.mockClear();
      const dto = { students: [] } as never;
      const req = { user: { sub: 'user-1' } } as never;
      expect(() => controller.bulkImportStudents(dto, req)).toThrow(
        ForbiddenException,
      );
      expect(mockStudentsService.bulkImport).not.toHaveBeenCalled();
    });

    it('refuses a caller with no user id instead of passing an empty string', () => {
      mockStudentsService.bulkImport.mockClear();
      const dto = { students: [] } as never;
      const req = { user: { tenant_id: 'tenant-1' } } as never;
      expect(() => controller.bulkImportStudents(dto, req)).toThrow(
        UnauthorizedException,
      );
      expect(mockStudentsService.bulkImport).not.toHaveBeenCalled();
    });

    it('should propagate errors from bulkImport', async () => {
      mockStudentsService.bulkImport.mockRejectedValue(
        new Error('Too many records'),
      );
      const dto = { students: [] } as never;
      await expect(
        controller.bulkImportStudents(dto, {
          user: { sub: 'u1', tenant_id: 't1' },
        } as never),
      ).rejects.toThrow('Too many records');
    });
  });
});
