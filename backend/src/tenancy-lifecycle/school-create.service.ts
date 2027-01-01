import { createSchoolGroup } from './school-group.helper';
import type { CreateSchoolGroupDto } from './dto/create-school-group.dto';
import { beforeWrite } from '../common/errors/before-write.helper';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  TenancyLifecycleCreateSchoolDto,
  TenancyLifecycleSchoolCreateResponseDto,
} from './dto/school-create.dto';
import {
  assertGroupOwnerAuthority,
  insertLeafProfilePair,
  loadGroupRootForCreate,
  projectCreation,
} from './school-create.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';

/**
 * BP-SCHOOL-CREATE-001 (feature 36 FR-014, ADR-006 item 6). One transaction
 * creates the leaf organization, its single school profile, the durable
 * `school_creations` fact and the audit row:
 *   - the tenant is server-derived; a foreign group root id is 404;
 *   - the caller's scope must cover the group root (partial owner refused);
 *   - a failed profile insert rolls the leaf back (no orphan topology);
 *   - concurrent or retried requests with one intent are serialized on a
 *     tenant-bound advisory lock and create exactly one pair; the same intent
 *     returns the same creation (response-loss recovery by the same actor);
 *   - the same intent with different content (swapped subject) is refused.
 * The `school.create` grant is deny-by-default (OWNER-GRANT-001).
 */
@Injectable()
export class SchoolCreateService {
  constructor(private readonly prisma: PrismaService) {}

  createGroup(tenantId: string, actor: string, dto: CreateSchoolGroupDto) {
    return createSchoolGroup(this.prisma, tenantId, actor, dto);
  }

  async create(
    tenantId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: TenancyLifecycleCreateSchoolDto,
  ): Promise<TenancyLifecycleSchoolCreateResponseDto> {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    const { intent_id, institution_level, ...request } = dto;
    // An omitted level stays out of the digest so prior intents still replay.
    const digest = lifecycleRequestDigest('SCHOOL_CREATE', {
      tenant_id: tenantId,
      ...request,
      ...(institution_level === undefined ? {} : { institution_level }),
    });
    try {
      return await withNaturalKeyLock(
        this.prisma,
        'school-create',
        [tenantId, intent_id],
        async (tx) => {
          const execute = await beforeWrite(async () => {
            await lockCurrentOwner(tx, tenantId, actorUserId);
            const stored = replayOrRefuse(
              await tx.school_creations.findUnique({
                where: {
                  tenant_id_intent_id: { tenant_id: tenantId, intent_id },
                },
              }),
              digest,
            );
            if (stored) {
              // Recovery is for a caller who still holds authority over the group.
              assertGroupOwnerAuthority(actorScope, stored.group_root_id);
              if (stored.actor_id !== actorUserId) {
                throw new DomainException(
                  ErrorCode.LIFECYCLE_INTENT_CONFLICT,
                  'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
                );
              }
              return () => projectCreation(stored);
            }
            const root = await loadGroupRootForCreate(
              tx,
              tenantId,
              dto.group_root_id,
            );
            assertGroupOwnerAuthority(actorScope, root.id);
            return async () => {
              const pair = await insertLeafProfilePair(tx, {
                tenantId,
                groupRootId: root.id,
                displayName: dto.display_name,
                schoolType: dto.school_type,
                contact: {
                  address: dto.address,
                  phone: dto.phone,
                  email: dto.email,
                  city: dto.city,
                  country: dto.country,
                },
                institutionLevel: institution_level ?? null,
              });
              const fact = await tx.school_creations.create({
                data: {
                  tenant_id: tenantId,
                  group_root_id: root.id,
                  organization_id: pair.organizationId,
                  school_id: pair.schoolId,
                  display_name: dto.display_name,
                  school_type: dto.school_type,
                  intent_id,
                  request_digest: digest,
                  actor_id: actorUserId,
                },
              });
              await writeLifecycleAudit(tx, {
                tenantId,
                actorUserId,
                action: 'SCHOOL_CREATE',
                resourceType: 'organization',
                resourceId: pair.organizationId,
                changes: { creation_id: fact.id, group_root_id: root.id },
              });
              return projectCreation(fact);
            };
          });
          return execute();
        },
      );
    } catch (error) {
      // A unique pairing or intent constraint fired: nothing was committed.
      if (!isUniqueViolation(error)) throw error;
      throw new DomainException(
        ErrorCode.SCHOOL_PAIR_CONFLICT,
        'The school could not be created as one pair; nothing was saved. Retry with the same request.',
      );
    }
  }
}
