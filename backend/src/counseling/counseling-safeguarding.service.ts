import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import { requireCaseAccess } from './counseling-case-access.helper';
import {
  intentConflict,
  isUniqueViolation,
} from './counseling-case-notes.helper';
import { listHoldPage } from './counseling-safeguarding-list.helper';
import {
  expireHoldUnderPolicy,
  HoldExpiryResult,
  HoldExpiryScope,
} from './counseling-safeguarding-expiry.helper';
import {
  holdAudit,
  holdNotFound,
  holdRequestDigest,
  holdStateChanged,
  legalHoldActive,
  toHoldDto,
} from './counseling-safeguarding.helper';
import {
  HoldDto,
  HoldPageDto,
  HoldPageQueryDto,
  PlaceHoldDto,
  ReleaseHoldDto,
} from './dto/safeguarding.dto';

/**
 * Safeguarding evidence holds (FR-005). A hold is its own partition with its own
 * capabilities: holding a note never implies a hold, and ordinary note editing
 * cannot reach a held row (note versions are append-only). Referrers and
 * administrators without the read capability and an assignment get the same 404
 * as an absent case. Release needs its own capability and no legal hold.
 * Expiry is internal and disabled until an approved retention exists.
 */
@Injectable()
export class CounselingSafeguardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly capability: CounselingCapabilityService,
  ) {}

  listHolds(
    actor: CounselingActor,
    caseId: string,
    query: HoldPageQueryDto,
  ): Promise<HoldPageDto> {
    return listHoldPage(
      { prisma: this.prisma, audit: this.audit, capability: this.capability },
      actor,
      caseId,
      query,
    );
  }

  async placeHold(
    actor: CounselingActor,
    caseId: string,
    dto: PlaceHoldDto,
  ): Promise<HoldDto> {
    const digest = holdRequestDigest(caseId, dto);
    try {
      return await this.writeHold(actor, caseId, dto, digest);
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      return this.writeHold(actor, caseId, dto, digest);
    }
  }

  private writeHold(
    actor: CounselingActor,
    caseId: string,
    dto: PlaceHoldDto,
    digest: string,
  ): Promise<HoldDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.SAFEGUARDING_HOLD,
          operation: 'counseling.safeguarding.place',
        },
      );
      const prior = await tx.counseling_safeguarding_holds.findFirst({
        where: { tenant_id: actor.tenantId, intent_id: dto.intent_id },
      });
      if (prior) {
        if (prior.request_digest !== digest) throw intentConflict();
        return toHoldDto(prior);
      }
      const row = await tx.counseling_safeguarding_holds.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: found.organization_id,
          case_id: found.id,
          purpose: dto.purpose,
          retention_authority_ref: dto.retention_authority_ref,
          legal_hold: dto.legal_hold ?? false,
          placed_by: actor.actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await this.audit.logAwait(
        holdAudit(
          actor.tenantId,
          actor.actorId,
          'CREATE',
          'hold.placed',
          COUNSELING_CAPABILITY.SAFEGUARDING_HOLD,
        ),
        { tx },
      );
      return toHoldDto(row);
    });
  }

  /**
   * Releases one hold. A hold already released returns its stored state (the
   * release is idempotent); a legal hold refuses with 409 and changes nothing.
   */
  async releaseHold(
    actor: CounselingActor,
    caseId: string,
    holdId: string,
    dto: ReleaseHoldDto,
  ): Promise<HoldDto> {
    return this.prisma.$transaction(async (tx) => {
      const found = await requireCaseAccess(
        tx,
        { capability: this.capability, audit: this.audit },
        {
          tenantId: actor.tenantId,
          actorId: actor.actorId,
          caseId,
          capability: COUNSELING_CAPABILITY.SAFEGUARDING_RELEASE,
          operation: 'counseling.safeguarding.release',
          requireAssignment: false,
        },
      );
      const scope = {
        tenant_id: actor.tenantId,
        organization_id: found.organization_id,
        case_id: found.id,
        id: holdId,
      };
      const row = await tx.counseling_safeguarding_holds.findFirst({
        where: scope,
      });
      if (!row) throw holdNotFound();
      if (row.state === 'RELEASED') return toHoldDto(row);
      if (row.legal_hold) throw legalHoldActive();
      const released = await tx.counseling_safeguarding_holds.updateMany({
        where: { ...scope, state: 'ACTIVE' },
        data: {
          state: 'RELEASED',
          released_by: actor.actorId,
          release_authority_ref: dto.authority_ref,
          released_at: new Date(),
        },
      });
      if (released.count !== 1) throw holdStateChanged();
      await this.audit.logAwait(
        holdAudit(
          actor.tenantId,
          actor.actorId,
          'UPDATE',
          'hold.released',
          COUNSELING_CAPABILITY.SAFEGUARDING_RELEASE,
        ),
        { tx },
      );
      const after = await tx.counseling_safeguarding_holds.findFirst({
        where: scope,
      });
      if (!after) throw holdNotFound();
      return toHoldDto(after);
    });
  }

  /** Internal FR-005 expiry: no route, no schedule, disabled without policy. */
  expireHold(scope: HoldExpiryScope): Promise<HoldExpiryResult> {
    return expireHoldUnderPolicy(this.prisma, this.audit, scope);
  }
}
