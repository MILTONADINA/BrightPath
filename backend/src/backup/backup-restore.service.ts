import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { BackupExportResult } from './backup.service';

/**
 * BackupRestoreService — restore logic split from BackupService.
 */
@Injectable()
export class BackupRestoreService {
  private readonly logger = new Logger(BackupRestoreService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Validate and restore tenant data from a JSON backup.
   * This is a destructive operation — it replaces existing data.
   */
  async restoreData(
    tenantId: string,
    backup: BackupExportResult,
  ): Promise<{
    success: boolean;
    restoredTables: string[];
    totalRecords: number;
  }> {
    if (!backup.metadata || !backup.tables) {
      throw new BadRequestException(
        'Invalid backup format: missing metadata or tables',
      );
    }

    if (!backup.metadata.version) {
      throw new BadRequestException('Invalid backup format: missing version');
    }

    if (backup.tenantId && backup.tenantId !== tenantId) {
      throw new BadRequestException(
        'Backup tenant ID does not match the current tenant. Cross-tenant restore is not allowed.',
      );
    }

    this.logger.warn(
      `Starting data restore for tenant ${tenantId} from backup dated ${backup.exportedAt}`,
    );

    const restoredTables: string[] = [];
    let totalRecords = 0;

    await this.prisma.$transaction(async (tx) => {
      if (
        backup.tables.departments &&
        Array.isArray(backup.tables.departments)
      ) {
        await tx.departments.deleteMany({ where: { tenant_id: tenantId } });
        await tx.departments.createMany({
          data: (backup.tables.departments as Record<string, unknown>[]).map(
            (r) =>
              ({
                ...r,
                tenant_id: tenantId,
              }) as unknown as Prisma.departmentsCreateManyInput,
          ),
        });
        restoredTables.push('departments');
        totalRecords += backup.tables.departments.length;
      }

      if (
        backup.tables.academic_years &&
        Array.isArray(backup.tables.academic_years)
      ) {
        await tx.academic_years.deleteMany({ where: { tenant_id: tenantId } });
        await tx.academic_years.createMany({
          data: (backup.tables.academic_years as Record<string, unknown>[]).map(
            (r) =>
              ({
                ...r,
                tenant_id: tenantId,
              }) as unknown as Prisma.academic_yearsCreateManyInput,
          ),
        });
        restoredTables.push('academic_years');
        totalRecords += backup.tables.academic_years.length;
      }

      if (backup.tables.terms && Array.isArray(backup.tables.terms)) {
        await tx.terms.deleteMany({ where: { tenant_id: tenantId } });
        await tx.terms.createMany({
          data: (backup.tables.terms as Record<string, unknown>[]).map(
            (r) =>
              ({
                ...r,
                tenant_id: tenantId,
              }) as unknown as Prisma.termsCreateManyInput,
          ),
        });
        restoredTables.push('terms');
        totalRecords += backup.tables.terms.length;
      }

      if (backup.tables.subjects && Array.isArray(backup.tables.subjects)) {
        await tx.subjects.deleteMany({ where: { tenant_id: tenantId } });
        await tx.subjects.createMany({
          data: (backup.tables.subjects as Record<string, unknown>[]).map(
            (r) =>
              ({
                ...r,
                tenant_id: tenantId,
              }) as unknown as Prisma.subjectsCreateManyInput,
          ),
        });
        restoredTables.push('subjects');
        totalRecords += backup.tables.subjects.length;
      }
    });

    this.logger.log(
      `Restore complete for tenant ${tenantId}: ${totalRecords} records across ${restoredTables.length} tables`,
    );

    return { success: true, restoredTables, totalRecords };
  }
}
