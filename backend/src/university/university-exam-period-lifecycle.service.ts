import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import {
  assertPublishable,
  assertWindowOrdered,
} from './university-exam-period-window.helper';
import type { SupersedeExamPeriodDto } from './dto/university-exam-period-lifecycle.dto';

const DRAFT_STATUSES = ['draft', 'planned'];
const CHANGED = 'Exam period changed concurrently; re-read it and retry';

/**
 * FR-003 versioned publication lifecycle for tertiary exam periods. Every
 * transition is a compare-and-set on status so a racing publish, cancel or
 * supersede resolves to exactly one winner (the loser gets 409).
 */
@Injectable()
export class UniversityExamPeriodLifecycleService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(context: UniversityAuthorizationContext, id: string) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const period = await this.findPeriod(tenantId, id);
    if (!DRAFT_STATUSES.includes(period.status)) {
      throw new ConflictException('Only a draft exam period can be published');
    }
    assertPublishable(period);
    try {
      const result = await this.prisma.university_exam_periods.updateMany({
        where: { id, tenant_id: tenantId, status: { in: DRAFT_STATUSES } },
        data: { status: 'published', published_at: new Date() },
      });
      if (result.count !== 1) throw new ConflictException(CHANGED);
    } catch (error) {
      // A second published version of the same lineage hits the partial
      // unique index; surface it as a typed conflict, not a 500.
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'Another version of this period is published',
        );
      }
      throw error;
    }
    return this.findPeriod(tenantId, id);
  }

  async cancel(context: UniversityAuthorizationContext, id: string) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    const period = await this.findPeriod(tenantId, id);
    if (!['draft', 'planned', 'published'].includes(period.status)) {
      throw new ConflictException(
        'This exam period can no longer be cancelled',
      );
    }
    const result = await this.prisma.university_exam_periods.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        status: { in: [...DRAFT_STATUSES, 'published'] },
      },
      data: { status: 'cancelled' },
    });
    if (result.count !== 1) throw new ConflictException(CHANGED);
    return this.findPeriod(tenantId, id);
  }

  /**
   * Supersede a published version: the old row becomes 'superseded' and a new
   * draft version (same period_key, version + 1) carries the new window. Both
   * writes commit together, so there is never zero or two published versions.
   */
  async supersede(
    context: UniversityAuthorizationContext,
    id: string,
    dto: SupersedeExamPeriodDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId } = context;
    assertWindowOrdered(
      new Date(dto.window_opens_at),
      new Date(dto.window_closes_at),
    );
    const current = await this.findPeriod(tenantId, id);
    if (current.status !== 'published') {
      throw new ConflictException(
        'Only a published exam period can be superseded',
      );
    }
    return this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const closed = await tx.university_exam_periods.updateMany({
        where: { id, tenant_id: tenantId, status: 'published' },
        data: { status: 'superseded', superseded_at: now },
      });
      if (closed.count !== 1) throw new ConflictException(CHANGED);
      return tx.university_exam_periods.create({
        data: {
          tenant_id: tenantId,
          semester_id: current.semester_id,
          name: dto.name?.trim() ?? current.name,
          start_date: current.start_date,
          end_date: current.end_date,
          status: 'draft',
          version: current.version + 1,
          period_key: current.period_key,
          window_opens_at: new Date(dto.window_opens_at),
          window_closes_at: new Date(dto.window_closes_at),
          window_start_inclusive: dto.window_start_inclusive ?? true,
          window_end_inclusive: dto.window_end_inclusive ?? false,
        },
      });
    });
  }

  private async findPeriod(tenantId: string, id: string) {
    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!period)
      throw new NotFoundException('Exam period not found for this tenant');
    return period;
  }
}
