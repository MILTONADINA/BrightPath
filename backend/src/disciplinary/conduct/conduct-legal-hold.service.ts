import { ConflictException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { PlaceLegalHoldDto } from '../dto/conduct-retention.dto';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { intakeRequestDigest } from './conduct-intake.helper';
import {
  loadScopedEvidenceItem,
  resolveEvidenceScope,
} from './conduct-evidence-custody.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

const HOLD_REUSED_MESSAGE = 'intent_id was already used for another request';

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-014: a legal hold is an append-only record on one evidence item. The item
 * is predicated on the tenant and the caller's school (ADR-006), so a foreign
 * item answers the identical 404. A replay of the intent returns the one hold.
 */
@Injectable()
export class ConductLegalHoldService {
  constructor(private readonly prisma: PrismaService) {}

  async place(
    tenantId: string,
    actorId: string,
    evidenceId: string,
    dto: PlaceLegalHoldDto,
  ) {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_MANAGE_ROLES,
    );
    const item = await loadScopedEvidenceItem(
      this.prisma,
      tenantId,
      scope,
      evidenceId,
    );
    const digest = intakeRequestDigest({
      ...dto,
      evidence_id: item.id,
      actor_id: actorId,
    });
    const replay = await this.prisma.conduct_legal_holds.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(HOLD_REUSED_MESSAGE);
      }
      return { id: replay.id, evidence_id: item.id, replayed: true };
    }
    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.conduct_legal_holds.create({
          data: {
            tenant_id: tenantId,
            organization_id: item.organization_id,
            item_id: item.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            reason: dto.reason,
            placed_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.legal_hold.placed',
            resource_type: 'conduct_evidence_item',
            resource_id: item.id,
            school_id: item.organization_id,
            status: 'success',
          },
        });
        return created;
      });
      return { id: row.id, evidence_id: item.id, replayed: false };
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(HOLD_REUSED_MESSAGE);
      }
      throw error;
    }
  }
}
