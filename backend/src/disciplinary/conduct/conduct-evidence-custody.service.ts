import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../../common/organization-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import { RegisterEvidenceDto } from '../dto/conduct-evidence.dto';
import { intakeRequestDigest } from './conduct-intake.helper';
import { appendCustodyEvent } from './conduct-evidence-custody.policy';
import {
  CustodyEventView,
  EVIDENCE_REUSED_MESSAGE,
  isUniqueViolation,
  loadChain,
  resolveEvidenceScope,
  toCustodyView,
} from './conduct-evidence-custody.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

export interface EvidenceRegistered {
  id: string;
  reference_type: string;
  object_digest: string;
  custody: CustodyEventView[];
  replayed: boolean;
}

/**
 * FR-005 / US-60.8 evidence: registers a typed reference with an `ingested`
 * custody event in one transaction, with an audit row. The incident and student
 * are predicated on the caller's tenant and the schools the caller holds
 * authority in (ADR-006); the school is derived from the student.
 * Later custody changes go through ConductEvidenceChainService and disclosure
 * through ConductEvidenceDisclosureService.
 */
@Injectable()
export class ConductEvidenceCustodyService {
  constructor(private readonly prisma: PrismaService) {}

  async register(
    tenantId: string,
    actorId: string,
    incidentId: string,
    dto: RegisterEvidenceDto,
    now: Date = new Date(),
  ): Promise<EvidenceRegistered> {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_MANAGE_ROLES,
    );
    const incident = await this.prisma.behavior_incidents.findFirst({
      where: { id: incidentId, tenant_id: tenantId, deleted_at: null },
      select: { student_id: true },
    });
    if (!incident) throw new NotFoundException('Incident not found');
    const student = await this.prisma.students.findFirst({
      where: {
        id: incident.student_id,
        tenant_id: tenantId,
        deleted_at: null,
        ...requiredOrganizationRecordScopeWhere(scope),
      },
      select: { id: true, organization_id: true },
    });
    if (!student) throw new NotFoundException('Incident not found');

    const digest = intakeRequestDigest({
      ...dto,
      incident_id: incidentId,
      actor_id: actorId,
    });
    const replay = await this.findItemReplay(tenantId, dto.intent_id, digest);
    if (replay) return { ...replay, replayed: true };

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const item = await tx.conduct_evidence_items.create({
          data: {
            tenant_id: tenantId,
            organization_id: student.organization_id,
            student_id: student.id,
            behavior_incident_id: incidentId,
            intent_id: dto.intent_id,
            request_digest: digest,
            reference_type: dto.reference_type,
            object_digest: dto.object_digest,
            created_by: actorId,
            created_at: now,
          },
        });
        const first = appendCustodyEvent([], {
          kind: 'ingested',
          objectDigest: dto.object_digest,
          custodianId: actorId,
        })[0];
        const event = await tx.conduct_custody_events.create({
          data: {
            tenant_id: tenantId,
            evidence_item_id: item.id,
            intent_id: dto.intent_id,
            request_digest: digest,
            seq: first.seq,
            kind: first.kind,
            object_digest: first.objectDigest,
            custodian_id: actorId,
            chain_digest: first.chainDigest,
            created_at: now,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.evidence.registered',
            resource_type: 'conduct_evidence_item',
            resource_id: item.id,
            school_id: student.organization_id,
            status: 'success',
          },
        });
        return { item, events: [event] };
      });
      return {
        id: created.item.id,
        reference_type: created.item.reference_type,
        object_digest: created.item.object_digest,
        custody: created.events.map(toCustodyView),
        replayed: false,
      };
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findItemReplay(
          tenantId,
          dto.intent_id,
          digest,
        );
        if (winner) return { ...winner, replayed: true };
        throw new ConflictException(EVIDENCE_REUSED_MESSAGE);
      }
      throw error;
    }
  }

  private async findItemReplay(
    tenantId: string,
    intentId: string,
    digest: string,
  ): Promise<Omit<EvidenceRegistered, 'replayed'> | null> {
    const row = await this.prisma.conduct_evidence_items.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
    });
    if (!row) return null;
    if (row.request_digest !== digest) {
      throw new ConflictException(EVIDENCE_REUSED_MESSAGE);
    }
    const chain = await loadChain(this.prisma, tenantId, row.id);
    return {
      id: row.id,
      reference_type: row.reference_type,
      object_digest: row.object_digest,
      custody: chain.map(toCustodyView),
    };
  }
}
