import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { CreateExamComponentDto } from './dto/university-exam-component.dto';

/**
 * FR-008 assessment components. Identity is (tenant, period, offering,
 * component key). A replayed intent returns the original component; a second
 * component with the same key is a conflict, so accidental duplicates are
 * refused while two distinct components both stand.
 */
@Injectable()
export class UniversityExamComponentsService {
  constructor(private readonly prisma: PrismaService) {}

  async listComponents(
    context: UniversityAuthorizationContext,
    examPeriodId: string,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    return this.prisma.university_exam_components.findMany({
      where: { tenant_id: context.tenantId, exam_period_id: examPeriodId },
      orderBy: { created_at: 'asc' },
      take: 100,
    });
  }

  async createComponent(
    context: UniversityAuthorizationContext,
    dto: CreateExamComponentDto,
  ) {
    assertTenantWideOrganizationScope(context.organizationScope);
    const { tenantId, userId } = context;

    const replay = await this.prisma.university_exam_components.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return this.sameOrConflict(replay, dto);

    await this.assertPeriodAndOffering(tenantId, dto);
    try {
      return await this.prisma.university_exam_components.create({
        data: {
          tenant_id: tenantId,
          exam_period_id: dto.exam_period_id,
          course_offering_id: dto.course_offering_id,
          component_key: dto.component_key,
          name: dto.name.trim(),
          recorded_by: userId,
          intent_id: dto.intent_id,
        },
      });
    } catch (error) {
      if ((error as { code?: unknown })?.code === 'P2002') {
        throw new ConflictException(
          'This component key already exists for the course and period',
        );
      }
      throw error;
    }
  }

  private async assertPeriodAndOffering(
    tenantId: string,
    dto: CreateExamComponentDto,
  ) {
    const period = await this.prisma.university_exam_periods.findFirst({
      where: { id: dto.exam_period_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!period) {
      throw new NotFoundException('Exam period not found for this tenant');
    }
    const offering = await this.prisma.course_offerings.findFirst({
      where: { id: dto.course_offering_id, tenant_id: tenantId },
      select: { id: true },
    });
    if (!offering) {
      throw new NotFoundException('Course offering not found for this tenant');
    }
  }

  private sameOrConflict(
    existing: {
      exam_period_id: string;
      course_offering_id: string;
      component_key: string;
    },
    dto: CreateExamComponentDto,
  ) {
    if (
      existing.exam_period_id !== dto.exam_period_id ||
      existing.course_offering_id !== dto.course_offering_id ||
      existing.component_key !== dto.component_key
    ) {
      throw new ConflictException(
        'intent_id was already used for another component',
      );
    }
    return existing;
  }
}
