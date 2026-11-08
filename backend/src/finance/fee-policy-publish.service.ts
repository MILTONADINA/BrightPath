import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PublishFeePolicyDto } from './dto/fee-policy.dto';
import {
  assertSeparationOfDuties,
  snapshotFeeLines,
} from './fee-policy-publish.helper';
import {
  assertFeePolicyPublishable,
  FeePolicyDraftShape,
} from './fee-policy-validation.helper';
import {
  feePolicyWriteScopeWhere,
  loadUsableFeeStructures,
} from './fee-policy-scope.helper';

const CONFLICT_MESSAGE =
  'This fee policy revision is already published; reload and retry';

/**
 * BP-FEE-POLICY-PUBLISH-001: publishes one immutable version of a draft.
 * Concurrent publishers serialize on the draft row lock, and the unique
 * (policy_id, revision) index makes at most one of them create the version.
 */
@Injectable()
export class FeePolicyPublishService {
  constructor(private readonly prisma: PrismaService) {}

  async publish(
    userId: string,
    id: string,
    dto: PublishFeePolicyDto,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    try {
      return await this.prisma.$transaction(
        (tx) =>
          this.publishInTransaction(
            tx,
            userId,
            id,
            dto.expected_revision,
            scope,
            tenantId,
          ),
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          timeout: 10_000,
        },
      );
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(CONFLICT_MESSAGE);
      }
      throw error;
    }
  }

  private async publishInTransaction(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    expectedRevision: number,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM public.fee_policy_versions WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND status = 'draft' FOR UPDATE`;

    const draft = await tx.fee_policy_versions.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        status: 'draft',
        ...feePolicyWriteScopeWhere(scope),
      },
    });
    if (!draft) throw new NotFoundException('Fee policy draft not found');
    assertSeparationOfDuties(userId, draft);
    if (draft.revision !== expectedRevision) {
      throw new ConflictException('Fee policy draft changed; reload and retry');
    }

    assertFeePolicyPublishable(draft satisfies FeePolicyDraftShape);
    const fees = await loadUsableFeeStructures(tx, tenantId, {
      academic_year_id: draft.academic_year_id,
      organization_id: draft.organization_id,
      fee_structure_ids: draft.fee_structure_ids,
    });
    const latest = await tx.fee_policy_versions.aggregate({
      where: { policy_id: draft.policy_id, status: 'published' },
      _max: { version_no: true },
    });

    return tx.fee_policy_versions.create({
      data: {
        tenant_id: draft.tenant_id,
        policy_id: draft.policy_id,
        status: 'published',
        revision: draft.revision,
        version_no: (latest._max.version_no ?? 0) + 1,
        organization_id: draft.organization_id,
        academic_year_id: draft.academic_year_id,
        name: draft.name,
        cohort_grade_level_id: draft.cohort_grade_level_id,
        cohort_all_grades: draft.cohort_all_grades,
        currency: draft.currency,
        due_rule: draft.due_rule,
        due_offset: draft.due_offset,
        discount_precedence: draft.discount_precedence,
        fee_structure_ids: draft.fee_structure_ids,
        lines: snapshotFeeLines(fees),
        created_by: draft.created_by,
        updated_by: userId,
        published_by: userId,
        published_at: new Date(),
      },
    });
  }
}
