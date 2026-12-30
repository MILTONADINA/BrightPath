import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateHearingReceiptDto } from '../dto/conduct-hearing-receipt.dto';
import { assertHearingReceiptShape } from './conduct-hearing-binding.policy';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { assertConductCaseInActorSchool } from './conduct-case-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { toPartyRole, toReceiptKind } from './conduct-hearing-receipt.gate';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

export const RECEIPT_REUSED_MESSAGE =
  'intent_id was already used for another request';

export interface HearingReceiptResult {
  receipt_id: string;
  receipt_kind: string;
  replayed: boolean;
}

type ReceiptRow = {
  id: string;
  receipt_kind: string;
  request_digest: string;
};

function present(row: ReceiptRow, replayed: boolean): HearingReceiptResult {
  return { receipt_id: row.id, receipt_kind: row.receipt_kind, replayed };
}

function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === 'P2002'
  );
}

/**
 * FR-006 / FR-020: records one append-only receipt against a hearing that has
 * not been finalized. The hearing, its incident and its student are all
 * predicated on the caller's tenant; the school leaf is derived from the
 * student row, never from the client. Replays with the same intent_id and
 * request return the stored receipt; a different request is a conflict.
 */
@Injectable()
export class ConductHearingReceiptService {
  constructor(private readonly prisma: PrismaService) {}

  async recordReceipt(
    tenantId: string,
    actorId: string,
    hearingId: string,
    dto: CreateHearingReceiptDto,
  ): Promise<HearingReceiptResult> {
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: { id: hearingId, tenant_id: tenantId },
      select: { incident_id: true, is_final: true },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    if (hearing.is_final) {
      throw new ConflictException('Hearing outcome has already been finalized');
    }
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: hearing.incident_id, tenant_id: tenantId, deleted_at: null },
      select: { student_id: true },
    });
    if (!incident) throw new NotFoundException('Hearing not found');
    const student = await this.prisma.students.findFirst({
      where: { id: incident.student_id, tenant_id: tenantId, deleted_at: null },
      select: { organization_id: true },
    });
    if (!student) throw new NotFoundException('Hearing not found');
    // CONDUCT-SCOPE-hearing-receipt: the hearing's school must be the caller's.
    await assertConductCaseInActorSchool(
      this.prisma,
      tenantId,
      actorId,
      student.organization_id,
      DISCIPLINE_MANAGE_ROLES,
      'Hearing not found',
    );

    const digest = intakeRequestDigest({
      ...dto,
      hearing_id: hearingId,
      actor_id: actorId,
    });
    const replay = await this.findReplay(tenantId, dto.intent_id, digest);
    if (replay) return present(replay, true);

    const receiptKind = toReceiptKind(dto.receipt_kind);
    const partyRole = toPartyRole(dto.party_role ?? null);
    const deliveredOn = dto.delivered_on ?? null;
    runConductGate(() =>
      assertHearingReceiptShape({
        receiptKind,
        partyRole,
        deliveredOn,
      }),
    );

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const receipt = await tx.conduct_hearing_receipts.create({
          data: {
            tenant_id: tenantId,
            hearing_id: hearingId,
            intent_id: dto.intent_id,
            request_digest: digest,
            receipt_kind: receiptKind,
            party_role: partyRole,
            accessible: dto.accessible ?? false,
            delivered_on: deliveredOn
              ? new Date(`${deliveredOn}T00:00:00Z`)
              : null,
            recorded_by: actorId,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.hearing_receipt.recorded',
            resource_type: 'conduct_hearing_receipt',
            resource_id: receipt.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return receipt;
      });
      return present(created, false);
    } catch (error) {
      // A concurrent replay with the same intent wins the unique key: return it.
      if (isUniqueViolation(error)) {
        const winner = await this.findReplay(tenantId, dto.intent_id, digest);
        if (winner) return present(winner, true);
      }
      throw error;
    }
  }

  private async findReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<ReceiptRow | null> {
    const row = await this.prisma.conduct_hearing_receipts.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: { id: true, receipt_kind: true, request_digest: true },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new ConflictException(RECEIPT_REUSED_MESSAGE);
    }
    return row;
  }
}
