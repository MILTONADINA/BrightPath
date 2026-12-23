import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertIntentReplay,
  intentDigest,
  requireLeafPerson,
  resolveJourneyScope,
  scopeWhere,
  writeJourneyAudit,
} from './asj-context.helper';
import {
  ACTIVE_RESERVATION_STATES,
  decideTransition,
  statusAfterTransition,
  type ReservationState,
} from './asj-handover.helper';
import type { AssetJourneyTransitionDto } from './dto/asj-custody.dto';

const TRANSITION_AUDIT: Record<string, string> = {
  REVOKE: 'asset.assignment.revoked',
  LOST: 'asset.assignment.lost',
  RETURN: 'asset.assignment.returned',
  REASSIGN: 'asset.assignment.reassigned',
};

/**
 * FR-004: revocation, loss, return and reassignment append an attributable
 * transition, or an explicit PENDING/CONFLICT row that changes nothing.
 */
@Injectable()
export class AssetJourneyTransitionsService {
  constructor(private readonly prisma: PrismaService) {}

  async transition(
    actorId: string,
    assetId: string,
    dto: AssetJourneyTransitionDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.assignment.transition',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ assetId, ...dto });
    const replay = await this.prisma.asset_assignment_transitions.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: assetId },
      select: { custody_version: true, assigned_to: true },
    });
    if (!asset)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    if (dto.toHolderId) {
      await requireLeafPerson(this.prisma, scope, dto.toHolderId);
    }
    const reservation = await this.prisma.asset_reservations.findFirst({
      where: {
        ...where,
        asset_id: assetId,
        state: { in: [...ACTIVE_RESERVATION_STATES] },
      },
    });
    const outcome = decideTransition({
      kind: dto.kind,
      baseCustodyVersion: dto.baseCustodyVersion,
      currentCustodyVersion: asset.custody_version,
      reservationState: (reservation?.state ?? null) as ReservationState | null,
      toHolderId: dto.toHolderId,
    });
    return this.prisma.$transaction(async (tx) => {
      if (outcome === 'APPLIED' && reservation) {
        const cas = await tx.assets.updateMany({
          where: {
            ...where,
            id: assetId,
            custody_version: dto.baseCustodyVersion,
          },
          data: {
            custody_version: { increment: 1 },
            assigned_to: null,
            ...(statusAfterTransition(dto.kind)
              ? { status: statusAfterTransition(dto.kind) }
              : {}),
            updated_at: new Date(),
          },
        });
        if (cas.count !== 1) {
          throw new DomainException(
            ErrorCode.ASSET_STALE_CUSTODY,
            'Custody changed.',
          );
        }
        await tx.asset_reservations.updateMany({
          where: { ...where, id: reservation.id },
          data: {
            state: 'RELEASED',
            state_version: { increment: 1 },
            updated_at: new Date(),
          },
        });
        if (dto.kind === 'REASSIGN' && dto.toHolderId) {
          // The new holder still needs a handover and acknowledgement.
          await tx.asset_reservations.create({
            data: {
              ...where,
              asset_id: assetId,
              base_custody_version: dto.baseCustodyVersion + 1,
              recipient_id: dto.toHolderId,
              state: 'RESERVED',
              reserved_by: actorId,
              intent_id: dto.intent_id,
              request_digest: digest,
            },
          });
        }
      }
      const row = await tx.asset_assignment_transitions.create({
        data: {
          ...where,
          asset_id: assetId,
          kind: dto.kind,
          outcome,
          base_custody_version: dto.baseCustodyVersion,
          from_holder_id: reservation?.recipient_id ?? null,
          to_holder_id: dto.toHolderId ?? null,
          reason: dto.reason,
          actor_id: actorId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        TRANSITION_AUDIT[dto.kind],
        'asset',
        assetId,
        {
          outcome,
        },
      );
      return row;
    });
  }
}
