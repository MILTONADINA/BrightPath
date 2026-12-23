import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PublishFeePolicyDto } from './dto/fee-policy.dto';
import {
  assertSeparationOfDuties,
  feePolicyRevisionConflict,
  publishedVersionData,
  snapshotFeeLines,
  snapshotItemLines,
  writeFeePolicyAudit,
} from './fee-policy-publish.helper';
import {
  assertFeePolicyPublishable,
  FeePolicyDraftShape,
} from './fee-policy-validation.helper';
import {
  feePolicyWriteScopeSql,
  feePolicyWriteScopeWhere,
  loadUsableFeeStructures,
} from './fee-policy-scope.helper';
import { lockUsableFeeItems } from './fee-policy-items.helper';

/**
 * BP-FEE-POLICY-PUBLISH-001: publishes one immutable version of a draft
 * revision, independently of invoicing. Concurrent publishers serialize on the
 * draft row lock; the unique (policy_id, revision) and (policy_id, version_no)
 * indexes make at most one of them create the version, and every later caller
 * for the same revision receives that same frozen version. The audit row is
 * written in the publishing transaction.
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
        // A concurrent publisher froze this revision first: return that version.
        const frozen = await this.findFrozenVersion(
          this.prisma,
          id,
          dto.expected_revision,
          scope,
          tenantId,
        );
        if (frozen) return frozen;
        throw feePolicyRevisionConflict();
      }
      throw error;
    }
  }

  /** The published version of this draft's policy at this revision, if one is committed and in scope. */
  private async findFrozenVersion(
    db: Prisma.TransactionClient | PrismaService,
    id: string,
    revision: number,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    const draft = await db.fee_policy_versions.findFirst({
      where: { id, tenant_id: tenantId, ...feePolicyWriteScopeWhere(scope) },
      select: { policy_id: true },
    });
    if (!draft) return null;
    return db.fee_policy_versions.findFirst({
      where: {
        policy_id: draft.policy_id,
        tenant_id: tenantId,
        status: 'published',
        revision,
        ...feePolicyWriteScopeWhere(scope),
      },
    });
  }

  private async publishInTransaction(
    tx: Prisma.TransactionClient,
    userId: string,
    id: string,
    expectedRevision: number,
    scope: ActorOrganizationScope | undefined,
    tenantId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM public.fee_policy_versions WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid AND status = 'draft' ${feePolicyWriteScopeSql(scope)} FOR UPDATE`;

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
    if (draft.revision !== expectedRevision) throw feePolicyRevisionConflict();

    // The loser of a concurrent publish, once it holds the lock, sees the
    // winner's committed version and returns it: one frozen version, no second
    // version number and no second audit row.
    const already = await this.findFrozenVersion(
      tx,
      id,
      draft.revision,
      scope,
      tenantId,
    );
    if (already) return already;

    assertFeePolicyPublishable(draft satisfies FeePolicyDraftShape);
    const fees = await loadUsableFeeStructures(tx, tenantId, {
      academic_year_id: draft.academic_year_id,
      organization_id: draft.organization_id,
      fee_structure_ids: draft.fee_structure_ids,
    });
    // FR-015.a: the item rule again, on the publishing transaction's own rows.
    const items = await lockUsableFeeItems(tx, tenantId, draft, draft);
    const latest = await tx.fee_policy_versions.aggregate({
      where: {
        tenant_id: tenantId,
        policy_id: draft.policy_id,
        status: 'published',
        ...feePolicyWriteScopeWhere(scope),
      },
      _max: { version_no: true },
    });

    const version = await tx.fee_policy_versions.create({
      data: publishedVersionData(
        draft,
        userId,
        (latest._max.version_no ?? 0) + 1,
        [...snapshotFeeLines(fees), ...snapshotItemLines(items)],
      ),
    });
    await writeFeePolicyAudit(tx, {
      tenantId,
      actorId: userId,
      resourceId: version.id,
      organizationId: version.organization_id,
      action: 'finance.fee_policy.published',
    });
    return version;
  }
}
