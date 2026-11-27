import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';

/**
 * One row of the data-health report. The portal (lib/data-health.ts) matches
 * each result to a check definition by `id` and renders the `count`.
 */
export interface HealthCheckResult {
  id: string;
  count: number;
}

/**
 * Computes data-quality counts for a tenant. Each check is a real aggregate
 * query against the tenant's rows; an individual check that errors degrades to
 * a -1 count (rendered as a "warning" by the portal) rather than failing the
 * whole report.
 */
@Injectable()
export class DataHealthService {
  private readonly logger = new Logger(DataHealthService.name);

  constructor(private readonly prisma: PrismaService) {}

  async getDataHealth(
    tenantId: string | null,
    scope: ActorOrganizationScope = {
      tenantWide: true,
      organizationIds: [],
    },
  ): Promise<HealthCheckResult[]> {
    if (!tenantId) {
      throw new BadRequestException('A target tenant is required');
    }
    const organizations = scope.tenantWide ? undefined : scope.organizationIds;
    return Promise.all([
      this.safeCount('students-no-guardian', () =>
        this.studentsNoGuardian(tenantId, organizations),
      ),
      this.safeCount('staff-no-department', () =>
        this.staffNoDepartment(tenantId, organizations),
      ),
      this.safeCount('duplicate-emails', () =>
        this.duplicateEmails(tenantId, organizations),
      ),
      this.safeCount('students-no-class', () =>
        this.studentsNoClass(tenantId, organizations),
      ),
      this.safeCount('incomplete-profiles', () =>
        this.incompleteProfiles(tenantId, organizations),
      ),
    ]);
  }

  private checkIds(): string[] {
    return [
      'students-no-guardian',
      'staff-no-department',
      'duplicate-emails',
      'students-no-class',
      'incomplete-profiles',
    ];
  }

  /** Run a single count, degrading to -1 on error so one bad check is isolated. */
  private async safeCount(
    id: string,
    fn: () => Promise<number>,
  ): Promise<HealthCheckResult> {
    try {
      return { id, count: await fn() };
    } catch (error) {
      this.logger.error(
        `data-health check ${id} failed`,
        error instanceof Error ? error.message : error,
      );
      return { id, count: -1 };
    }
  }

  /** Active students with no linked guardian (neither a join row nor an inline email). */
  private studentsNoGuardian(
    tenantId: string,
    organizations?: string[],
  ): Promise<number> {
    return this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...(organizations ? { organization_id: { in: organizations } } : {}),
        deleted_at: null,
        student_guardians: { none: {} },
        OR: [{ guardian_email: null }, { guardian_email: '' }],
      },
    });
  }

  /** Staff with no department assigned. */
  private staffNoDepartment(
    tenantId: string,
    organizations?: string[],
  ): Promise<number> {
    return this.prisma.staff.count({
      where: {
        tenant_id: tenantId,
        ...(organizations ? { organization_id: { in: organizations } } : {}),
        deleted_at: null,
        OR: [{ department: null }, { department: '' }],
      },
    });
  }

  /** Number of email addresses shared by more than one profile in the tenant. */
  private async duplicateEmails(
    tenantId: string,
    organizations?: string[],
  ): Promise<number> {
    const groups = await this.prisma.profiles.groupBy({
      by: ['email'],
      where: {
        tenant_id: tenantId,
        email: { not: null },
        ...(organizations
          ? {
              OR: [
                { organization_id: { in: organizations } },
                { school_id: { in: organizations } },
              ],
            }
          : {}),
      },
      _count: { email: true },
      having: { email: { _count: { gt: 1 } } },
    });
    return groups.length;
  }

  /** Active students with no course/class enrollment. */
  private studentsNoClass(
    tenantId: string,
    organizations?: string[],
  ): Promise<number> {
    return this.prisma.students.count({
      where: {
        tenant_id: tenantId,
        ...(organizations ? { organization_id: { in: organizations } } : {}),
        deleted_at: null,
        current_status: 'active',
        course_enrollments: { none: {} },
      },
    });
  }

  /** Profiles missing essential contact info (email, phone or name). */
  private incompleteProfiles(
    tenantId: string,
    organizations?: string[],
  ): Promise<number> {
    return this.prisma.profiles.count({
      where: {
        tenant_id: tenantId,
        AND: [
          ...(organizations
            ? [
                {
                  OR: [
                    { organization_id: { in: organizations } },
                    { school_id: { in: organizations } },
                  ],
                },
              ]
            : []),
          {
            OR: [
              { email: null },
              { email: '' },
              { phone: null },
              { phone: '' },
              { full_name: null },
              { full_name: '' },
            ],
          },
        ],
      },
    });
  }
}
