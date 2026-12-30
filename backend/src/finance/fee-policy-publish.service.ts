import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { PublishFeePolicyDto } from './dto/fee-policy.dto';
import {
  assertSeparationOfDuties,
  lacksFrozenFrequency,
  feePolicyRevisionConflict,
  publishedVersionData,
  writeFeePolicyAudit,
} from './fee-policy-publish.helper';
import {
  assertFeePolicyPublishable,
  FeePolicyDraftShape,
} from './fee-policy-validation.helper';
import {
  feePolicyWriteScopeSql,
  feePolicyWriteScopeWhere,
} from './fee-policy-scope.helper';
import { assertOneTerm, lockFeeItems } from './fee-policy-items.helper';
import { resolveDraftLines } from './fee-policy-lines.helper';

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
        if (frozen && !lacksFrozenFrequency(frozen.lines)) return frozen;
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
    if (already && !lacksFrozenFrequency(already.lines)) return already;
    // One published row per revision: the replacement takes the next one.
    const frozen = already
      ? await tx.fee_policy_versions.update({
          where: { id, tenant_id: tenantId },
          data: { revision: { increment: 1 }, updated_at: new Date() },
        })
      : draft;

    assertFeePolicyPublishable(draft satisfies FeePolicyDraftShape);
    await lockFeeItems(tx, tenantId, draft.organization_id, draft.fee_item_ids);
    // FR-015.b: the same builder the approver's preview read, on this
    // transaction's rows; a fee it cannot resolve refuses the publication.
    const resolved = (await resolveDraftLines(tx, tenantId, [draft])).get(
      draft.id,
    );
    if (!resolved) throw new NotFoundException('Fee policy draft not found');
    if (resolved.missing.length > 0) {
      throw new BadRequestException(
        `These fees are not available to this fee policy: ${resolved.missing.join(', ')}`,
      );
    }
    await assertOneTerm(tx, tenantId, draft.academic_year_id, resolved.items);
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
        frozen,
        userId,
        (latest._max.version_no ?? 0) + 1,
        resolved.lines,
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
