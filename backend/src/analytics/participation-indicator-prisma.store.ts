import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ENROLLED_STATUSES } from '../students/enrollment-status';
import { CollectionAvailability } from './lms-analytics-policy-guard.helper';
import { isStaffAssignedToSection } from './participation-assignment.helper';
import { AnalyticsCollectionPolicyService } from './analytics-collection-policy.service';
import {
  IndicatorDefinitionFacts,
  IndicatorValue,
  ParticipationSource,
  SourceReading,
} from './participation-indicator.helper';
import {
  IndicatorScope,
  ParticipationIndicatorStore,
} from './participation-indicators.service';

/**
 * Prisma persistence for participation indicators (FR-001). service_role
 * bypasses RLS, so every query predicates tenant_id and the school leaf. Only
 * raw counts are read; `forum_posts` has no table on this branch and is
 * reported MISSING, never as zero.
 */
@Injectable()
export class ParticipationIndicatorPrismaStore implements ParticipationIndicatorStore {
  constructor(
    private readonly prisma: PrismaService,
    private readonly policy: AnalyticsCollectionPolicyService,
  ) {}

  /** Teacher assignment to the class section, inside the school leaf (FR-011). */
  async isStaffAssignedToClass(
    scope: IndicatorScope,
    actorId: string,
    classId: string,
  ): Promise<boolean> {
    const section = await this.prisma.class_sections.findFirst({
      where: {
        id: classId,
        tenant_id: scope.tenantId,
        classes: { is: { organization_id: scope.organizationId } },
      },
      select: { id: true },
    });
    if (!section) return false;
    return isStaffAssignedToSection(
      this.prisma,
      scope.tenantId,
      actorId,
      classId,
    );
  }

  collectionAvailability(
    scope: IndicatorScope,
    collectionCode: string,
  ): Promise<CollectionAvailability> {
    return this.policy.availability(scope, collectionCode);
  }

  async findDefinition(
    scope: IndicatorScope,
    definitionId: string,
  ): Promise<IndicatorDefinitionFacts | null> {
    const row = await this.prisma.participation_indicator_definitions.findFirst(
      {
        where: {
          id: definitionId,
          tenant_id: scope.tenantId,
          organization_id: scope.organizationId,
        },
      },
    );
    if (!row) return null;
    return {
      id: row.id,
      code: row.code,
      version: row.version_no,
      inputs: Array.isArray(row.inputs)
        ? row.inputs.filter((v): v is string => typeof v === 'string')
        : [],
      windowDays: row.window_days,
      formulaRef: row.formula_ref,
      permittedUse: row.permitted_use,
      approvedBy: row.approved_by,
      effectiveFrom: row.effective_from,
      effectiveTo: row.effective_to,
    };
  }

  /** Keyset page of learner ids enrolled in the class section, ordered by id. */
  async findClassLearnerIds(
    scope: IndicatorScope,
    classId: string,
    cursor: string | null,
    limit: number,
  ): Promise<string[]> {
    const rows = await this.prisma.students.findMany({
      where: {
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
        deleted_at: null,
        ...(cursor ? { id: { gt: cursor } } : {}),
        student_enrollments: {
          some: {
            tenant_id: scope.tenantId,
            class_section_id: classId,
            status: { in: ENROLLED_STATUSES },
            deleted_at: null,
          },
        },
      },
      orderBy: { id: 'asc' },
      take: limit,
      select: { id: true },
    });
    return rows.map((row) => row.id);
  }

  async readSource(
    scope: IndicatorScope,
    studentId: string,
    source: ParticipationSource,
    window: { start: Date; end: Date },
  ): Promise<SourceReading> {
    const learner = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        tenant_id: scope.tenantId,
        organization_id: scope.organizationId,
      },
      select: { id: true },
    });
    if (!learner) return { status: 'MISSING' };
    if (source === 'submissions_on_time') {
      const rows = await this.prisma.$queryRaw<{ n: number }[]>(Prisma.sql`
        SELECT count(*)::int AS n
        FROM assignment_submissions s
        JOIN lms_assignments a ON a.id = s.assignment_id AND a.tenant_id = s.tenant_id
        WHERE s.tenant_id = ${scope.tenantId}::uuid
          AND s.student_id = ${studentId}::uuid
          AND s.submitted_at >= ${window.start}
          AND s.submitted_at < ${window.end}
          AND a.due_date IS NOT NULL
          AND s.submitted_at <= a.due_date`);
      return { status: 'PRESENT', count: rows[0]?.n ?? 0 };
    }
    if (source === 'materials_opened') {
      const count = await this.prisma.material_progress.count({
        where: {
          tenant_id: scope.tenantId,
          student_id: studentId,
          last_accessed_at: { gte: window.start, lt: window.end },
        },
      });
      return { status: 'PRESENT', count };
    }
    return { status: 'MISSING' };
  }

  /** One value per (definition, student, window); a replay reads the stored id. */
  async saveIndicatorValue(
    scope: IndicatorScope,
    row: {
      definitionId: string;
      studentId: string;
      windowStart: Date;
      windowEnd: Date;
      value: number | null;
      completeness: IndicatorValue['completeness'];
    },
    tx: Prisma.TransactionClient = this.prisma,
  ): Promise<string> {
    const key = {
      tenant_id: scope.tenantId,
      organization_id: scope.organizationId,
      definition_id: row.definitionId,
      student_id: row.studentId,
      window_start: row.windowStart,
      window_end: row.windowEnd,
    };
    const existing = await tx.participation_indicator_values.findFirst({
      where: key,
      select: { id: true },
    });
    if (existing) return existing.id;
    // A JSON round trip yields the plain-JSON object the column stores.
    const completeness: unknown = JSON.parse(JSON.stringify(row.completeness));
    const created = await tx.participation_indicator_values.create({
      data: {
        ...key,
        value: row.value,
        completeness: completeness as Prisma.InputJsonObject,
      },
      select: { id: true },
    });
    return created.id;
  }
}
