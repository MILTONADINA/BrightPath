import { beforeWrite } from '../common/errors/before-write.helper';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { TenancyLifecycleMoveSchoolDto } from './dto/school-move.dto';
import {
  assertLeafPaired,
  assertMovableTopology,
  assertReplayAuthority,
  assertSourceAndDestinationAuthority,
  listScopedTopology,
  loadTenantNode,
  reparentLeaf,
} from './school-move.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

/**
 * BP-SCHOOL-MOVE-001 (feature 36 FR-015, ADR-006). A leaf school is reparented
 * to another group root of the SAME tenant in one transaction:
 *   - foreign or unknown ids are 404; the tenant is server-derived;
 *   - current authority over the leaf, the source group and the destination
 *     group is required (source-only / destination-only refused);
 *   - the one-school-per-leaf pairing is checked inside the transaction;
 *   - the reparent is compare-and-set on the observed parent and is written
 *     together with an append-only `school_moves` fact and an audit row, so a
 *     partial reparent is never visible;
 *   - the same intent_id replays the same move; a reused intent with different
 *     content is refused.
 * Concurrent moves of one leaf are serialized on a tenant-bound advisory lock.
 * LB-04: no production journey, so the `school.move` grant is deny-by-default.
 */
@Injectable()
export class SchoolMoveService {
  constructor(private readonly prisma: PrismaService) {}

  /** Bounded, scope-limited topology read for the move and transfer screens. */
  topology(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    after: string | undefined,
    limit = 25,
  ) {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    return listScopedTopology(this.prisma, tenantId, actorScope, after, limit);
  }

  async move(
    tenantId: string,
    organizationId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: TenancyLifecycleMoveSchoolDto,
  ) {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    const { intent_id, ...request } = dto;
    const digest = lifecycleRequestDigest('SCHOOL_MOVE', {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...request,
    });
    try {
      return await withNaturalKeyLock(
        this.prisma,
        'school-move',
        [tenantId, organizationId],
        async (tx) => {
          const execute = await beforeWrite(async () => {
            await lockCurrentOwner(tx, tenantId, actorUserId);
            const leaf = await loadTenantNode(
              tx,
              tenantId,
              organizationId,
              'School',
            );
            const replay = replayOrRefuse(
              await tx.school_moves.findUnique({
                where: {
                  tenant_id_intent_id: { tenant_id: tenantId, intent_id },
                },
              }),
              digest,
            );
            if (replay) {
              assertReplayAuthority(actorScope, replay);
              return () => replay;
            }
            const destination = await loadTenantNode(
              tx,
              tenantId,
              dto.destination_parent_id,
              'Destination group',
            );
            // Authority before topology, so an unauthorized caller learns
            // nothing about the tree. A parentless node is its own source.
            assertSourceAndDestinationAuthority(
              actorScope,
              leaf.id,
              leaf.parent_organization_id ?? leaf.id,
              destination.id,
            );
            const sourceId = assertMovableTopology(
              leaf,
              destination,
              dto.expected_parent_id,
            );
            await assertLeafPaired(tx, tenantId, leaf.id);
            return async () => {
              await reparentLeaf(
                tx,
                tenantId,
                leaf.id,
                sourceId,
                destination.id,
              );
              const fact = await tx.school_moves.create({
                data: {
                  tenant_id: tenantId,
                  organization_id: leaf.id,
                  from_parent_id: sourceId,
                  to_parent_id: destination.id,
                  reason: dto.reason,
                  intent_id,
                  request_digest: digest,
                  actor_id: actorUserId,
                },
              });
              await writeLifecycleAudit(tx, {
                tenantId,
                actorUserId,
                action: 'SCHOOL_MOVE',
                resourceType: 'organization',
                resourceId: leaf.id,
                changes: { move_id: fact.id },
              });
              return fact;
            };
          });
          return execute();
        },
      );
    } catch (error) {
      // The same intent_id already names a move of a different leaf.
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.LIFECYCLE_INTENT_CONFLICT,
        'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      );
    }
  }
}
