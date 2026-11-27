import {
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { projectWorkload } from '../academic/tertiary-registration.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { LecturerWorkloadQueryDto } from './dto/tertiary-lecturer-workload.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import { currentWorkloadRule } from './university-lecturer-assignment.helper';

export interface LecturerWorkloadProjection {
  organization_id: string;
  staff_id: string;
  rule_version: number;
  source_rule_versions: number[];
  course_count: number;
  teaching_credit_hundredths: number;
  contact_hundredths: number;
  assignments: Array<{
    assignment_id: string;
    offering_id: string;
    credit_hundredths: number;
    contact_hundredths: number;
    rule_version: number;
  }>;
}

/**
 * UniversityLecturerWorkloadReadService — FR-017. The current projection counts
 * only active assignments in the viewer's school, with the effective rule
 * version and the rule versions the assignments were made under. A viewer
 * outside the school or without TERTIARY_WORKLOAD_VIEW receives a refusal and
 * no rows or totals.
 */
@Injectable()
export class UniversityLecturerWorkloadReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async project(
    context: UniversityAuthorizationContext,
    query: LecturerWorkloadQueryDto,
  ): Promise<LecturerWorkloadProjection> {
    if (
      !scopeCoversOrganization(context.organizationScope, query.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'LECTURER_WORKLOAD_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_WORKLOAD_VIEW',
      query.organization_id,
      'LECTURER_WORKLOAD_VIEW_REFUSED',
    );
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: query.organization_id,
    };
    const rule = await currentWorkloadRule(this.prisma, leaf, new Date());
    if (rule.maxCourses === undefined) {
      throw new UnprocessableEntityException({
        code: 'WORKLOAD_RULE_UNCONFIGURED',
        message: 'No workload rule version is configured for this school',
      });
    }
    const rows = await this.prisma.tertiary_lecturer_assignments.findMany({
      where: { ...leaf, staff_id: query.staff_id, ended_at: null },
      orderBy: { started_at: 'asc' },
      take: 100,
    });
    const totals = projectWorkload(
      rows.map((r) => ({
        schoolId: r.organization_id,
        courseId: r.offering_id,
        creditHundredths: r.credit_hundredths,
        contactHundredths: r.contact_hundredths,
      })),
      { schoolId: query.organization_id, authorised: true },
      rule,
    );
    return {
      organization_id: query.organization_id,
      staff_id: query.staff_id,
      rule_version: rule.version,
      source_rule_versions: [...new Set(rows.map((r) => r.rule_version))].sort(
        (a, b) => a - b,
      ),
      course_count: totals?.courseCount ?? 0,
      teaching_credit_hundredths: totals?.teachingCreditHundredths ?? 0,
      contact_hundredths: totals?.contactHundredths ?? 0,
      assignments: rows.map((r) => ({
        assignment_id: r.id,
        offering_id: r.offering_id,
        credit_hundredths: r.credit_hundredths,
        contact_hundredths: r.contact_hundredths,
        rule_version: r.rule_version,
      })),
    };
  }
}
