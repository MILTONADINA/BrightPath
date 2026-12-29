import { ForbiddenException, Injectable } from '@nestjs/common';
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
  type JourneyScope,
} from './asj-context.helper';
import {
  assertReservable,
  assertSameHandover,
  decideAcknowledgement,
  handoverExpiry,
  isUniqueViolation,
  staleCustody,
} from './asj-handover.helper';
import {
  applyAcknowledgement,
  expireHandover,
} from './asj-handover-ack.helper';
import type {
  AssetJourneyAcknowledgementDto,
  AssetJourneyHandoverDto,
  AssetJourneyReservationDto,
} from './dto/asj-custody.dto';

/** FR-003 / US-58.2: reservation, idempotent handover and acknowledgement. */
@Injectable()
export class AssetJourneyHandoverService {
  constructor(private readonly prisma: PrismaService) {}

  async reserve(
    actorId: string,
    assetId: string,
    dto: AssetJourneyReservationDto,
  ) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.assignment.reserve',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const digest = intentDigest({ assetId, ...dto });
    const replay = await this.prisma.asset_reservations.findFirst({
      where: { ...where, intent_id: dto.intent_id },
    });
    if (assertIntentReplay(replay, digest)) return replay;
    const asset = await this.prisma.assets.findFirst({
      where: { ...where, id: assetId },
      select: { custody_version: true, status: true },
    });
    if (!asset)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    const outOfService = await this.prisma.maintenance_out_of_service.count({
      where: { ...where, asset_id: assetId, state: 'ACTIVE' },
    });
    assertReservable(asset, dto.baseCustodyVersion, outOfService > 0);
    await requireLeafPerson(this.prisma, scope, dto.recipientId);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.asset_reservations.create({
          data: {
            ...where,
            asset_id: assetId,
            base_custody_version: dto.baseCustodyVersion,
            recipient_id: dto.recipientId,
            state: 'RESERVED',
            reserved_by: actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await writeJourneyAudit(
          tx,
          scope,
          'asset.reservation.created',
          'asset',
          assetId,
        );
        return row;
      });
    } catch (error) {
      // The single-active-reservation index lost the race: one reservation exists.
      if (isUniqueViolation(error)) throw staleCustody(asset.custody_version);
      throw error;
    }
  }

  async createHandover(actorId: string, dto: AssetJourneyHandoverDto) {
    const scope = await resolveJourneyScope(
      this.prisma,
      actorId,
      'asset.handover.create',
      dto.organizationId,
    );
    const where = scopeWhere(scope);
    const existing = await this.prisma.asset_handovers.findFirst({
      where: { ...where, handover_id: dto.handoverId },
    });
    if (assertSameHandover(existing, dto.reservationId)) return existing;
    const reservation = await this.prisma.asset_reservations.findFirst({
      where: { ...where, id: dto.reservationId },
    });
    if (!reservation)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    return this.prisma.$transaction(async (tx) => {
      const moved = await tx.asset_reservations.updateMany({
        where: {
          ...where,
          id: reservation.id,
          state: 'RESERVED',
          state_version: reservation.state_version,
        },
        data: {
          state: 'HANDED_OVER',
          approved_by: actorId,
          state_version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (moved.count !== 1) {
        throw new DomainException(
          ErrorCode.ASSET_HANDOVER_CONFLICT,
          'Reservation is not open.',
        );
      }
      const row = await tx.asset_handovers.create({
        data: {
          ...where,
          handover_id: dto.handoverId,
          reservation_id: reservation.id,
          asset_id: reservation.asset_id,
          recipient_id: reservation.recipient_id,
          state: 'AWAITING_ACK',
          expires_at: handoverExpiry(new Date()),
          created_by: actorId,
          request_digest: intentDigest({ ...dto }),
        },
      });
      await writeJourneyAudit(
        tx,
        scope,
        'asset.handover.created',
        'asset_handover',
        row.id,
      );
      return row;
    });
  }

  /** Recipient acknowledgement; a lost response replays the same handover. */
  async acknowledge(
    actorId: string,
    handoverId: string,
    dto: AssetJourneyAcknowledgementDto,
  ) {
    const scope = await this.recipientScope(actorId, dto.organizationId);
    const where = scopeWhere(scope);
    const handover = await this.prisma.asset_handovers.findFirst({
      where: { ...where, handover_id: handoverId },
    });
    if (!handover)
      throw new DomainException(ErrorCode.RESOURCE_NOT_FOUND, 'Not found');
    const decision = decideAcknowledgement(handover, actorId, new Date());
    if (decision.kind === 'REPLAY') {
      return this.prisma.asset_handover_acks.findFirst({
        where: { ...where, handover_id: handover.id },
      });
    }
    if (decision.kind === 'EXPIRE') {
      await expireHandover(this.prisma, scope, handover);
      throw new DomainException(
        ErrorCode.ASSET_HANDOVER_EXPIRED,
        'The handover expired before acknowledgement.',
      );
    }
    return applyAcknowledgement(this.prisma, scope, handover, dto.intent_id);
  }

  /** The recipient needs no stage capability: only tenant and leaf membership. */
  private async recipientScope(
    actorId: string,
    organizationId: string,
  ): Promise<JourneyScope> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: actorId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id)
      throw new ForbiddenException('The caller has no tenant');
    return { tenantId: profile.tenant_id, organizationId, actorId };
  }
}
