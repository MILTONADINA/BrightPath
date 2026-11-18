import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { RecordSupportPlanDto } from './dto/support-grant.dto';
import { assertStudentInActorSchool } from './transcript-student-scope.helper';
import {
  SUPPORT_PURPOSE,
  canReadSupportData,
  type SupportGrant,
} from './support-grant.helper';

/**
 * FR-024 / US-90.12: support plan entries are append-only and are read only by the
 * grantee of an unexpired, unrevoked support grant for that learner and purpose.
 * A grant for any other purpose, and the standing projection, never open this data.
 */
@Injectable()
export class SupportPlanService {
  private readonly logger = new Logger(SupportPlanService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async recordPlan(
    tenantId: string,
    userId: string,
    dto: RecordSupportPlanDto,
  ) {
    // ADR-006: a plan is recorded only for a learner in the author's school.
    await assertStudentInActorSchool(
      this.prisma,
      tenantId,
      userId,
      dto.student_id,
    );
    const replay = await this.prisma.support_plans.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) return this.assertSamePlan(replay, dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const student = await tx.students.findFirst({
          where: { id: dto.student_id, tenant_id: tenantId },
          select: { id: true },
        });
        if (!student) throw new NotFoundException('Student not found');
        const row = await tx.support_plans.create({
          data: {
            tenant_id: tenantId,
            student_id: dto.student_id,
            intent_id: dto.intent_id,
            plan_body: dto.plan_body,
            recorded_by: userId,
          },
        });
        await this.audit.logAwait(
          {
            tenantId,
            userId,
            action: 'CREATE',
            resourceType: 'SupportPlan',
            resourceId: row.id,
            changes: { student_id: dto.student_id },
          },
          { tx },
        );
        return row;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.prisma.support_plans.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (raced) return this.assertSamePlan(raced, dto);
      throw new ConflictException('A support plan conflict occurred');
    }
  }

  /** Read the latest plan for a grant's learner, only under that grant. */
  async readPlanUnderGrant(
    grantId: string,
    tenantId: string,
    callerId: string,
  ) {
    const grant = await this.prisma.support_grants.findFirst({
      where: { id: grantId, tenant_id: tenantId },
    });
    const allowed =
      grant !== null &&
      canReadSupportData(toGrant(grant), {
        student_id: grant.student_id,
        grantee_id: callerId,
        purpose: SUPPORT_PURPOSE,
        now: new Date(),
      });
    // ADR-006: the grantee must also be staff in the learner's school; the refusal is
    // the same as a missing grant so a sibling school learns nothing.
    const inSchool =
      grant !== null &&
      (await assertStudentInActorSchool(
        this.prisma,
        tenantId,
        callerId,
        grant.student_id,
      ).then(
        () => true,
        () => false,
      ));
    if (!grant || !allowed || !inSchool) {
      this.logger.warn('Support plan read denied: no valid grant for caller');
      throw new ForbiddenException('Support plan access is not granted');
    }
    const plan = await this.prisma.support_plans.findFirst({
      where: { tenant_id: tenantId, student_id: grant.student_id },
      orderBy: { recorded_at: 'desc' },
    });
    await this.audit.logAwait({
      tenantId,
      userId: callerId,
      action: 'READ',
      resourceType: 'SupportPlan',
      resourceId: grant.student_id,
      changes: { grant_id: grantId, found: plan !== null },
    });
    return {
      grant_id: grantId,
      plan_body: plan?.plan_body ?? null,
      recorded_at: plan?.recorded_at ?? null,
    };
  }

  private assertSamePlan<T extends { student_id: string; plan_body: string }>(
    existing: T,
    dto: RecordSupportPlanDto,
  ): T {
    if (
      existing.student_id !== dto.student_id ||
      existing.plan_body !== dto.plan_body
    ) {
      throw new ConflictException(
        'This intent_id was already used for a different support plan',
      );
    }
    return existing;
  }
}

function toGrant(row: {
  id: string;
  student_id: string;
  grantee_id: string;
  purpose: string;
  expires_at: Date;
  revoked_at: Date | null;
}): SupportGrant {
  return {
    grant_id: row.id,
    student_id: row.student_id,
    grantee_id: row.grantee_id,
    purpose: row.purpose,
    expires_at: row.expires_at,
    revoked_at: row.revoked_at,
  };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}
