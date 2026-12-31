import { Injectable, NotFoundException } from '@nestjs/common';
import { callerCursorArgs } from '../common/keyset-pagination.helper';
import { PrismaService } from '../prisma/prisma.service';
import { keysetPage, LIST_MAX } from './cohort-section-link-view.helper';

/**
 * Feature 96 FR-013.a: the sections a drafter may link one cohort version to:
 * active sections of the path school in the academic year of that version's
 * calendar. The route guard decides the capability at the path school.
 */
@Injectable()
export class CohortSectionOptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async page(
    tenantId: string,
    organizationId: string,
    query: { cohort_version_id: string; cursor?: string; limit?: number },
  ) {
    const school = { tenant_id: tenantId, organization_id: organizationId };
    const cohort = await this.prisma.academic_cohort_versions.findFirst({
      where: { ...school, id: query.cohort_version_id },
      select: { calendar_version_id: true },
    });
    const period = cohort
      ? await this.prisma.academic_calendar_versions.findFirst({
          where: { ...school, id: cohort.calendar_version_id },
          select: { academic_year_id: true },
        })
      : null;
    if (!period) throw new NotFoundException('Cohort version not found');
    const limit = Math.min(query.limit ?? 50, LIST_MAX);
    const rows = await this.prisma.class_sections.findMany({
      where: {
        tenant_id: tenantId,
        is_active: true,
        // A section is this school's only through its class (INV-TENANCY-013).
        classes: { ...school, academic_year_id: period.academic_year_id },
      },
      select: { id: true, name: true, classes: { select: { name: true } } },
      orderBy: { id: 'asc' },
      take: limit + 1,
      // API-PAGE-AC-002: a cursor from another school or year is refused.
      ...callerCursorArgs(query.cursor),
    });
    return keysetPage(
      rows.map((row) => ({
        id: row.id,
        name: row.name,
        class_name: row.classes?.name ?? null,
      })),
      limit,
    );
  }
}
