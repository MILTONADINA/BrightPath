import {
  lockTransferSchools,
  revokeTransferGrants,
} from './transfer-grants.helper';
import { beforeWrite } from '../common/errors/before-write.helper';
import { lockCurrentOwner } from './owner-lifecycle.helper';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { withNaturalKeyLock } from '../common/natural-key-lock.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { TenancyLifecycleStaffTransferDto } from './dto/staff-transfer.dto';
import {
  assertBothSchoolScopes,
  assertNotSourcePrincipal,
  assertProfilesOpen,
  assertSiblingLeaves,
  claimStaffAssignment,
  loadTransferStaff,
  refileSchoolScope,
  rotateAssignmentHistory,
} from './staff-transfer.helper';
import {
  isUniqueViolation,
  lifecycleRequestDigest,
  replayOrRefuse,
  writeLifecycleAudit,
} from './tenancy-lifecycle-intent.helper';
import { findTransferCandidates } from './staff-transfer-candidates.helper';
import type { TenancyLifecycleTransferCandidatesQueryDto } from './dto/staff-transfer.dto';

/**
 * BP-STAFF-SCHOOL-TRANSFER-001 (feature 36 FR-017). One staff member moves
 * from a leaf school to a sibling leaf of the same tenant:
 *   - authority over BOTH schools is required (source-only or
 *     destination-only refused); foreign ids are 404;
 *   - an archived source or destination refuses with a typed reason;
 *   - the staff row is compare-and-set on the observed source and the work is
 *     serialized per staff member, so concurrent requests yield exactly one
 *     attributable `staff_school_transfers` transition;
 *   - assignment history is effective-dated (close old, open new; never
 *     overwritten);
 *   - school-scoped role rows are re-filed, never added, so the transfer does
 *     not broaden access;
 *   - the same intent_id replays the same transition.
 * Deny-by-default: only an admitted `staff.school.transfer` grant passes.
 */
@Injectable()
export class StaffTransferService {
  constructor(private readonly prisma: PrismaService) {}

  candidates(
    tenantId: string,
    actorScope: ActorOrganizationScope | undefined,
    query: TenancyLifecycleTransferCandidatesQueryDto,
  ) {
    return findTransferCandidates(this.prisma, tenantId, actorScope, query);
  }

  async transfer(
    tenantId: string,
    actorUserId: string,
    actorScope: ActorOrganizationScope | undefined,
    dto: TenancyLifecycleStaffTransferDto,
  ) {
    if (!actorScope) {
      throw new DomainException(
        ErrorCode.OPERATION_NOT_PERMITTED,
        'School authorization scope is required',
      );
    }
    const { intent_id, ...request } = dto;
    const sourceId = dto.source_organization_id;
    const destinationId = dto.destination_organization_id;
    const digest = lifecycleRequestDigest('STAFF_SCHOOL_TRANSFER', {
      tenant_id: tenantId,
      ...request,
    });
    try {
      return await withNaturalKeyLock(
        this.prisma,
        'staff-school-transfer',
        [tenantId, dto.staff_id],
        async (tx) => {
          const execute = await beforeWrite(async () => {
            await lockTransferSchools(tx, tenantId, sourceId, destinationId);
            await lockCurrentOwner(tx, tenantId, actorUserId);
            const replay = replayOrRefuse(
              await tx.staff_school_transfers.findUnique({
                where: {
                  tenant_id_intent_id: { tenant_id: tenantId, intent_id },
                },
              }),
              digest,
            );
            if (replay) {
              assertBothSchoolScopes(
                actorScope,
                replay.from_organization_id,
                replay.to_organization_id,
              );
              return () => replay;
            }
            await assertSiblingLeaves(
              tx,
              tenantId,
              actorScope,
              sourceId,
              destinationId,
            );
            await assertProfilesOpen(tx, tenantId, sourceId, destinationId);
            const staff = await loadTransferStaff(
              tx,
              tenantId,
              dto.staff_id,
              sourceId,
            );
            await assertNotSourcePrincipal(tx, tenantId, sourceId, staff);
            return async () => {
              await claimStaffAssignment(
                tx,
                tenantId,
                staff.id,
                sourceId,
                destinationId,
              );
              const at = new Date();
              const transition = await tx.staff_school_transfers.create({
                data: {
                  tenant_id: tenantId,
                  staff_id: staff.id,
                  from_organization_id: sourceId,
                  to_organization_id: destinationId,
                  effective_at: at,
                  reason: dto.reason,
                  intent_id,
                  request_digest: digest,
                  actor_id: actorUserId,
                },
              });
              await rotateAssignmentHistory(tx, {
                tenantId,
                staffId: staff.id,
                sourceId,
                destinationId,
                transferId: transition.id,
                at,
              });
              await revokeTransferGrants(
                tx,
                tenantId,
                sourceId,
                staff.user_id,
                actorUserId,
                digest,
                at,
              );
              await refileSchoolScope(
                tx,
                tenantId,
                staff,
                sourceId,
                destinationId,
              );
              await writeLifecycleAudit(tx, {
                tenantId,
                actorUserId,
                action: 'STAFF_SCHOOL_TRANSFER',
                resourceType: 'staff',
                resourceId: staff.id,
                changes: { transfer_id: transition.id },
              });
              return transition;
            };
          });
          return execute();
        },
      );
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      // Intent reused for another staff member, or a second open assignment
      // was attempted: no effect committed.
      throw new DomainException(
        ErrorCode.STAFF_TRANSFER_CONFLICT,
        'A concurrent or reused transfer request was refused; re-read and retry',
      );
    }
  }
}
