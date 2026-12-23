import { ConflictException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import {
  DISCIPLINE_MANAGE_ROLES,
  DISCIPLINE_READ_ROLES,
} from '../disciplinary-access';
import { AppendCustodyDto } from '../dto/conduct-evidence.dto';
import { intakeRequestDigest, runConductGate } from './conduct-intake.helper';
import { appendCustodyEvent } from './conduct-evidence-custody.policy';
import {
  CustodyEventView,
  EVIDENCE_REUSED_MESSAGE,
  MAX_CUSTODY_PAGE,
  assertChainIntact,
  chainStatus,
  isUniqueViolation,
  loadChain,
  loadScopedEvidenceItem,
  resolveEvidenceScope,
  toCustodyView,
  toPolicyChain,
} from './conduct-evidence-custody.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';
import { assertEvidenceNotSealed } from './conduct-retention-seal.helper';

export interface CustodyReadView {
  evidence_id: string;
  chain_ok: boolean;
  broken_at: number | null;
  events: CustodyEventView[];
}

/**
 * FR-005: appends custody changes to an evidence item's chain and reads the chain
 * with its verification. Originals are never rewritten; a broken chain refuses
 * any append.
 */
@Injectable()
export class ConductEvidenceChainService {
  constructor(private readonly prisma: PrismaService) {}

  /** Append a custody change. The original events are kept; a chain that fails verification refuses the append. */
  async appendCustody(
    tenantId: string,
    actorId: string,
    evidenceId: string,
    dto: AppendCustodyDto,
    now: Date = new Date(),
  ): Promise<CustodyEventView & { replayed: boolean }> {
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
      evidence_id: evidenceId,
      actor_id: actorId,
    });
    const replay = await this.prisma.conduct_custody_events.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (replay) {
      if (replay.request_digest !== digest) {
        throw new ConflictException(EVIDENCE_REUSED_MESSAGE);
      }
      return { ...toCustodyView(replay), replayed: true };
    }

    const chain = await loadChain(this.prisma, tenantId, item.id);
    runConductGate(() => assertChainIntact(chain));
    const next = runConductGate(() =>
      appendCustodyEvent(toPolicyChain(chain), {
        kind: dto.kind,
        objectDigest: dto.object_digest,
        custodianId: actorId,
      }).at(-1)!,
    );

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.conduct_custody_events.create({
          data: {
            tenant_id: tenantId,
            evidence_item_id: item.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            seq: next.seq,
            kind: next.kind,
            object_digest: next.objectDigest,
            custodian_id: actorId,
            chain_digest: next.chainDigest,
            created_at: now,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.evidence.custody.changed',
            resource_type: 'conduct_evidence_item',
            resource_id: item.id,
            school_id: item.organization_id,
            status: 'success',
          },
        });
        return row;
      });
      return { ...toCustodyView(created), replayed: false };
    } catch (error) {
      // A concurrent append takes the next seq or the same intent: refuse rather than fork the chain.
      if (isUniqueViolation(error)) {
        throw new ConflictException(EVIDENCE_REUSED_MESSAGE);
      }
      throw error;
    }
  }

  /** Custody chain with its verification result (no object bytes, no witness data). */
  async readCustody(
    tenantId: string,
    actorId: string,
    evidenceId: string,
  ): Promise<CustodyReadView> {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_READ_ROLES,
    );
    const item = await loadScopedEvidenceItem(
      this.prisma,
      tenantId,
      scope,
      evidenceId,
    );
    await assertEvidenceNotSealed(
      this.prisma,
      tenantId,
      item.organization_id,
      item.id,
    );
    const chain = await loadChain(this.prisma, tenantId, item.id);
    const status = chainStatus(chain);
    return {
      evidence_id: item.id,
      chain_ok: status.ok,
      broken_at: status.brokenAt,
      events: chain.slice(0, MAX_CUSTODY_PAGE).map(toCustodyView),
    };
  }
}
