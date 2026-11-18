import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateEvidenceHoldDto,
  EvidenceHoldResponseDto,
} from './dto/evidence-hold.dto';
import {
  EVIDENCE_READ_CAPABILITY,
  EvidenceSnapshotResponseDto,
  evidenceContentDigest,
  evidenceHoldDigest,
  evidenceHoldExpiryError,
  readHeldEvidenceTx,
  toEvidenceHoldResponse,
} from './evidence-hold-rules.helper';
import {
  COMM_CAPABILITY_GRANTS,
  requireCommCapability,
  type CommCapabilityGrantSource,
} from './outbox/comm-capability-grants';

const EVIDENCE_MESSAGE_UNAVAILABLE = 'EVIDENCE_MESSAGE_UNAVAILABLE';
const EVIDENCE_HOLD_INTENT_REUSED = 'EVIDENCE_HOLD_INTENT_REUSED';

/**
 * features/feature-09 FR-004 (BP-COMMS-EVIDENCE-PRESERVE-001). Places a safeguarding
 * or dispute hold on one message in the caller's tenant. The hold row and a copy of
 * the message content as it stands now are written in one transaction with the audit
 * row. The snapshot is append-only and nothing here touches the live message, so a
 * later edit or retraction of the user view cannot destroy the held copy.
 */
@Injectable()
export class EvidenceHoldService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(COMM_CAPABILITY_GRANTS)
    private readonly grants: CommCapabilityGrantSource,
  ) {}

  /**
   * FR-004: held evidence is readable only under communication.evidence.read, asked
   * before any row is read. Moderators, referrers and the hold placer hold no such
   * grant by their role; with no grant source (OWNER-GRANT-001) every read refuses.
   */
  async readSnapshot(
    tenantId: string,
    actorId: string,
    holdId: string,
  ): Promise<EvidenceSnapshotResponseDto> {
    await requireCommCapability(this.grants, {
      tenantId,
      organizationId: null,
      actorId,
      capability: EVIDENCE_READ_CAPABILITY,
    });
    return this.prisma.$transaction((tx) =>
      readHeldEvidenceTx(tx, { tenantId, actorId, holdId, now: new Date() }),
    );
  }

  async place(
    tenantId: string,
    actorId: string,
    dto: CreateEvidenceHoldDto,
  ): Promise<EvidenceHoldResponseDto> {
    const expiryError = evidenceHoldExpiryError(dto, new Date());
    if (expiryError) throw new BadRequestException(expiryError);

    const digest = evidenceHoldDigest(dto);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const replay = await tx.comm_evidence_holds.findFirst({
          where: { tenant_id: tenantId, intent_id: dto.intent_id },
        });
        if (replay) {
          // An intent id is bound to its placer and request body.
          if (
            replay.placed_by !== actorId ||
            replay.request_digest !== digest
          ) {
            throw new ConflictException(EVIDENCE_HOLD_INTENT_REUSED);
          }
          return toEvidenceHoldResponse(replay);
        }

        const message = await tx.conversation_messages.findFirst({
          where: {
            id: dto.message_id,
            conversation_id: dto.conversation_id,
            tenant_id: tenantId,
          },
          select: {
            id: true,
            conversation_id: true,
            sender_id: true,
            content: true,
          },
        });
        if (!message) {
          throw new NotFoundException(EVIDENCE_MESSAGE_UNAVAILABLE);
        }

        const row = await tx.comm_evidence_holds.create({
          data: {
            tenant_id: tenantId,
            conversation_id: message.conversation_id,
            message_id: message.id,
            purpose: dto.purpose,
            hold_kind: dto.hold_kind,
            hold_until: dto.hold_until ? new Date(dto.hold_until) : null,
            placed_by: actorId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
        });
        await tx.comm_evidence_snapshots.create({
          data: {
            tenant_id: tenantId,
            hold_id: row.id,
            conversation_id: message.conversation_id,
            message_id: message.id,
            sender_id: message.sender_id,
            content: message.content,
            content_digest: evidenceContentDigest(message.content),
          },
        });
        const changes: Prisma.InputJsonObject = {
          message_id: message.id,
          purpose: dto.purpose,
          hold_kind: dto.hold_kind,
          hold_until: dto.hold_until ?? null,
        };
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'CREATE',
            resource_type: 'communication_evidence_hold',
            resource_id: row.id,
            changes,
            status: 'success',
          },
        });
        return toEvidenceHoldResponse(row);
      });
    } catch (err) {
      if (err instanceof ConflictException) throw err;
      if ((err as { code?: string }).code === 'P2002') {
        throw new ConflictException(EVIDENCE_HOLD_INTENT_REUSED);
      }
      throw err;
    }
  }
}
