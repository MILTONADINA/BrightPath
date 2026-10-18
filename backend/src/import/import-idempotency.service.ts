import { Injectable } from '@nestjs/common';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  importOrganizationRecordWhere,
  requireImportOrganizationScope,
} from './import-organization-scope.helper';

export interface ExistenceResult {
  exists: boolean;
  id?: string;
}

/**
 * Natural-key existence checks used by the bulk-import flow to make imports
 * idempotent. Every lookup is tenant-scoped (tenant resolved from the caller's
 * JWT, never from the client) and returns an honest not-found on no tenant.
 */
@Injectable()
export class ImportIdempotencyService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Staff existence by employee (staff) number first, then by profile email.
   * `staff` soft-deletes, so deleted rows are excluded.
   */
  async checkStaff(
    userId: string,
    email?: string,
    employeeNumber?: string,
    scopeValue?: ActorOrganizationScope,
  ): Promise<ExistenceResult> {
    const scope = requireImportOrganizationScope(scopeValue);
    const tenantId = await this.tenant(userId);
    if (!tenantId) return { exists: false };

    if (employeeNumber) {
      const staff = await this.prisma.staff.findFirst({
        where: {
          tenant_id: tenantId,
          ...importOrganizationRecordWhere(scope),
          staff_number: employeeNumber,
          deleted_at: null,
        },
        select: { id: true },
      });
      if (staff) return { exists: true, id: staff.id };
    }

    if (email) {
      const profile = await this.prisma.profiles.findFirst({
        where: {
          tenant_id: tenantId,
          ...importOrganizationRecordWhere(scope),
          email,
        },
        select: { id: true },
      });
      if (profile) return { exists: true, id: profile.id };
    }

    return { exists: false };
  }

  /** Student existence by admission number (unique within a tenant). */
  async checkStudent(
    userId: string,
    admissionNumber?: string,
    scopeValue?: ActorOrganizationScope,
  ): Promise<ExistenceResult> {
    const scope = requireImportOrganizationScope(scopeValue);
    const tenantId = await this.tenant(userId);
    if (!tenantId || !admissionNumber) return { exists: false };

    const student = await this.prisma.students.findFirst({
      where: {
        tenant_id: tenantId,
        ...importOrganizationRecordWhere(scope),
        admission_number: admissionNumber,
        deleted_at: null,
      },
      select: { id: true },
    });
    return student ? { exists: true, id: student.id } : { exists: false };
  }
}
