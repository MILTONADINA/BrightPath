import { beforeWrite } from '../common/errors/before-write.helper';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import {
  TenancyLifecycleArchiveSchoolDto,
  TenancyLifecycleSchoolArchiveResponseDto,
} from './dto/school-archive.dto';
import {
  alreadyArchived,
  archiveUniqueConflict,
  assertArchivableLeaf,
  loadPairedProfile,
  markPairArchived,
  projectArchive,
} from './school-archive.helper';
import { loadTenantNode } from './school-move.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

/**
 * BP-SCHOOL-ARCHIVE-001 (feature 36 FR-013, ADR-006 item 8). Archive is its
 * own catalogued transition, separate from rename:
 *   - the tenant is server-derived; a foreign or unknown id is 404;
 *   - the caller's leaf scope must cover the school;
 *   - the profile and the leaf scope are marked archived together
 *     (compare-and-set) with an append-only `school_archives` fact and an
 *     audit row in the same transaction;
 *   - nothing is deleted, no assignment is closed or orphaned, and no
 *     `is_active` flip widens the effect: only the operations catalogued in
 *     SCHOOL_ARCHIVE_BLOCKED_OPERATIONS are refused afterwards;
 *   - the same intent replays the same archive; a reused intent with other
 *     content is refused. Concurrent archives of one leaf are serialized on a
 *     tenant-bound advisory lock.
 * The `school.archive` grant and its step-up are deny-by-default.
 */
@Injectable()
export class SchoolArchiveService {
  constructor(private readonly prisma: PrismaService) {}

  async archive(
    tenantId: string,
    organizationId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: TenancyLifecycleArchiveSchoolDto,
  ): Promise<TenancyLifecycleSchoolArchiveResponseDto> {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    const { intent_id, ...request } = dto;
    const digest = lifecycleRequestDigest('SCHOOL_ARCHIVE', {
      tenant_id: tenantId,
      organization_id: organizationId,
      ...request,
    });
    try {
      return await withNaturalKeyLock(
        this.prisma,
        'school-archive',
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
            assertScopeCoversOrganization(actorScope, leaf.id, 'that school');
            const replay = replayOrRefuse(
              await tx.school_archives.findUnique({
                where: {
                  tenant_id_intent_id: { tenant_id: tenantId, intent_id },
                },
              }),
              digest,
            );
            if (replay) return () => projectArchive(replay);

            assertArchivableLeaf(leaf);
            const profile = await loadPairedProfile(tx, tenantId, leaf.id);
            if (profile.archived_at) throw alreadyArchived(profile.archived_at);

            const at = new Date();
            return async () => {
              await markPairArchived(tx, tenantId, leaf.id, profile.id, at);
              const fact = await tx.school_archives.create({
                data: {
                  tenant_id: tenantId,
                  organization_id: leaf.id,
                  school_id: profile.id,
                  reason: dto.reason,
                  archived_at: at,
                  intent_id,
                  request_digest: digest,
                  actor_id: actorUserId,
                },
              });
              await writeLifecycleAudit(tx, {
                tenantId,
                actorUserId,
                action: 'SCHOOL_ARCHIVE',
                resourceType: 'organization',
                resourceId: leaf.id,
                changes: { archive_id: fact.id },
              });
              return projectArchive(fact);
            };
          });
          return execute();
        },
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      throw archiveUniqueConflict(
        error as Prisma.PrismaClientKnownRequestError,
      );
    }
  }
}
