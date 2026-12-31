import {
  ConflictException,
  ForbiddenException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import type { EvaluatePrerequisitesDto } from './dto/tertiary-prerequisite-evaluation.dto';
import {
  TertiaryCapabilityGrants,
  requireTertiaryCapability,
} from './university-capability-grants';
import {
  decidePrerequisites,
  evaluationResult,
  overallOutcome,
  type PrerequisiteEvaluationResult,
} from './university-prerequisite-evaluation.helper';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

/**
 * UniversityPrerequisiteEvaluationService — FR-006 / BP-BLUEPRINT-0506-001.
 * One Serializable transaction: intent replay, school scope, the
 * TERTIARY_PREREQUISITE_EVALUATE capability, the latest immutable course version
 * and the live catalogue publication, then a decision per prerequisite from the
 * learner's latest achievement version and waivers, stored with its rule version
 * and exact evidence plus an audit row. A stale client catalogue version, an
 * unpublished grade or a corrected transfer equivalency is a safe non-met outcome.
 */
@Injectable()
export class UniversityPrerequisiteEvaluationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly grants: TertiaryCapabilityGrants,
  ) {}

  async evaluate(
    context: UniversityAuthorizationContext,
    dto: EvaluatePrerequisitesDto,
  ): Promise<PrerequisiteEvaluationResult> {
    try {
      return await this.prisma.$transaction(
        (tx) => this.evaluateIn(tx, context, dto),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2034' || error.code === 'P2002')
      ) {
        throw new ConflictException({
          code: 'PREREQUISITE_EVALUATION_CHANGED_CONCURRENTLY',
          message: 'The evaluation changed concurrently; retry',
        });
      }
      throw error;
    }
  }

  private async evaluateIn(
    tx: Prisma.TransactionClient,
    context: UniversityAuthorizationContext,
    dto: EvaluatePrerequisitesDto,
  ): Promise<PrerequisiteEvaluationResult> {
    const leaf = {
      tenant_id: context.tenantId,
      organization_id: dto.organization_id,
    };
    const prior = await tx.tertiary_prerequisite_decisions.findFirst({
      where: { tenant_id: context.tenantId, intent_id: dto.intent_id },
    });
    if (prior) {
      if (
        prior.student_id !== dto.student_id ||
        prior.course_key !== dto.course_key ||
        prior.organization_id !== dto.organization_id
      ) {
        throw new ConflictException({
          code: 'INTENT_ID_REUSED',
          message: 'intent_id was already used for a different evaluation',
        });
      }
      return evaluationResult(prior, 'replayed');
    }
    if (
      !scopeCoversOrganization(context.organizationScope, dto.organization_id)
    ) {
      throw new ForbiddenException({
        code: 'PREREQUISITE_SCHOOL_SCOPE_REFUSED',
        message: 'Your role is not scoped to this school',
      });
    }
    await requireTertiaryCapability(
      this.grants,
      context,
      'TERTIARY_PREREQUISITE_EVALUATE',
      dto.organization_id,
      'PREREQUISITE_EVALUATE_AUTHORITY_REFUSED',
    );
    const [student, course, publication] = await Promise.all([
      tx.students.findFirst({
        where: { ...leaf, id: dto.student_id, deleted_at: null },
        select: { id: true },
      }),
      tx.tertiary_course_versions.findFirst({
        where: { ...leaf, course_key: dto.course_key },
        orderBy: { version: 'desc' },
        select: { version: true, prerequisites: true },
      }),
      tx.tertiary_catalogue_publications.findFirst({
        where: leaf,
        orderBy: { publication_version: 'desc' },
        select: { publication_version: true },
      }),
    ]);
    if (!student || !course) {
      throw new UnprocessableEntityException({
        code: 'PREREQUISITE_SUBJECT_NOT_FOUND',
        message: 'The learner or course is not defined in this school',
      });
    }
    const live = publication?.publication_version ?? 0;
    const decisions = await decidePrerequisites(
      tx,
      leaf,
      dto.student_id,
      {
        courseKey: dto.course_key,
        prerequisites: course.prerequisites,
        version: course.version,
      },
      { client: dto.catalogue_publication_version, live },
    );
    const outcome = overallOutcome(decisions);
    const row = await tx.tertiary_prerequisite_decisions.create({
      data: {
        ...leaf,
        student_id: dto.student_id,
        course_key: dto.course_key,
        course_version: course.version,
        catalogue_version: dto.catalogue_publication_version,
        live_catalogue_version: live,
        outcome,
        decisions,
        intent_id: dto.intent_id,
        actor_id: context.userId,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: context.tenantId,
        user_id: context.userId,
        action: 'tertiary.prerequisite.evaluated',
        resource_type: 'tertiary_prerequisite_decision',
        resource_id: row.id,
        school_id: dto.organization_id,
        changes: {
          course_key: dto.course_key,
          course_version: course.version,
          outcome,
        },
        status: 'success',
      },
    });
    return evaluationResult(row, 'evaluated');
  }
}
