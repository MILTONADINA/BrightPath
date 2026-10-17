import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CourseUnitImportRowDto,
  ImportCourseUnitsDto,
} from './dto/misc-misc.dto';
import { sanitizeImportError } from '../common/errors/sanitize-import-error';
import { APP_ROLES } from '../auth/app-roles';
import {
  assertTenantWideOrganizationScope,
  resolveActorCapabilityOrganizationScope,
} from '../common/organization-scope.helper';

export interface ImportError {
  row: number;
  field: string;
  message: string;
  value?: string;
}

/**
 * Bulk-import course unit rows (course_units). Each row resolves its course by
 * (tenant_id, course_code). Tenant is resolved from the caller's profile.
 */
@Injectable()
export class MiscCourseUnitsImportService {
  private readonly logger = new Logger(MiscCourseUnitsImportService.name);

  constructor(private readonly prisma: PrismaService) {}

  private async resolveTenant(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new ForbiddenException('User does not have a tenant assigned');
    }
    return profile.tenant_id;
  }

  async importUnits(
    userId: string,
    dto: ImportCourseUnitsDto,
  ): Promise<{ successful: number; failed: number; errors: ImportError[] }> {
    const tenantId = await this.resolveTenant(userId);
    const scope = await resolveActorCapabilityOrganizationScope(
      this.prisma,
      tenantId,
      userId,
      [
        APP_ROLES.ADMIN,
        APP_ROLES.PRINCIPAL,
        APP_ROLES.REGISTRAR,
        APP_ROLES.DIRECTOR_OF_STUDIES,
      ],
    );
    assertTenantWideOrganizationScope(
      scope,
      'Tenant-wide academic authority is required to change the shared course catalogue',
    );
    const errors: ImportError[] = [];
    let successful = 0;

    // Pre-resolve unique course codes to avoid N lookups.
    const codes = [...new Set(dto.units.map((u) => u.course_code))];
    const courses = await this.prisma.courses.findMany({
      // prisma-scan-allow-unbounded: bounded by the course_code IN (...) set from
      // this import batch — resolving each code to an id; capping would mismap rows.
      where: { tenant_id: tenantId, course_code: { in: codes } },
      select: { id: true, course_code: true },
    });
    const courseByCode = new Map(courses.map((c) => [c.course_code, c.id]));

    for (let i = 0; i < dto.units.length; i++) {
      const unit: CourseUnitImportRowDto = dto.units[i];
      const courseId = courseByCode.get(unit.course_code);
      if (!courseId) {
        errors.push({
          row: i + 1,
          field: 'course_code',
          message: `Course not found for code "${unit.course_code}"`,
          value: unit.course_code,
        });
        continue;
      }
      try {
        await this.prisma.course_units.create({
          data: {
            tenant_id: tenantId,
            course_id: courseId,
            unit_code: unit.unit_code,
            unit_name: unit.unit_name,
            credits: unit.credits ?? null,
            description: unit.description ?? null,
            order_number: unit.order_number ?? null,
          },
        });
        successful++;
      } catch (err: unknown) {
        // Log the raw error server-side but return only a client-safe message —
        // a raw Prisma error leaks column/constraint names and other tenants'
        // values.
        errors.push({
          row: i + 1,
          field: 'unit_code',
          message: sanitizeImportError(this.logger, err, i + 1),
          value: unit.unit_code,
        });
      }
    }

    return { successful, failed: errors.length, errors };
  }
}
