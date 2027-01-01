import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../../common/organization-scope.helper';
import { DISCIPLINE_MANAGE_ROLES } from '../disciplinary-access';
import {
  ConductOutcomeObligationCreateDto,
  ConductOutcomeObligationDto,
} from '../dto/conduct-outcome-obligation.dto';
import {
  isUniqueViolation,
  resolveEvidenceScope,
} from './conduct-evidence-custody.helper';
import { intakeRequestDigest } from './conduct-intake.helper';
import {
  decidePartitions,
  loadPrincipalGrants,
  requirePurposeGrant,
} from './conduct-purpose-access.helper';
import {
  assertObligationKindEnabled,
  assertSeparateObligationApprover,
  assertSupportRecordMatches,
} from './conduct-outcome-obligation.policy';
import {
  OBLIGATION_OPERATION_ID,
  OBLIGATION_SELECT,
  presentObligation,
  replayOrConflict,
  runObligationGate,
} from './conduct-outcome-obligation.helper';
import { writeAuditWithFact } from '../../audit/integrity/audit-legacy-with-fact.helper';

/**
 * FR-007 / US-60.5: links a separate support obligation (a counseling record)
 * to an approved outcome. The outcome is a disciplinary sanction predicated on
 * the tenant and the caller's school leaves through the learner; the caller
 * needs the exact current `outcome` purpose grant in that leaf and must not be
 * the outcome's approver. The link carries no money and never changes the
 * sanction. The financial kind is refused before any read or write. The link
 * and its audit row are written in one transaction; replays of the same intent
 * return the stored link and a different body is a 409.
 */
@Injectable()
export class ConductOutcomeObligationService {
  constructor(private readonly prisma: PrismaService) {}

  async linkObligation(
    tenantId: string,
    actorId: string,
    outcomeId: string,
    dto: ConductOutcomeObligationCreateDto,
    now: Date = new Date(),
  ): Promise<ConductOutcomeObligationDto> {
    runObligationGate(
      () => assertObligationKindEnabled(dto.obligation_kind),
      outcomeId,
    );
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      actorId,
      DISCIPLINE_MANAGE_ROLES,
    );
    const outcome = await this.prisma.disciplinary_sanctions.findFirst({
      where: {
        id: outcomeId,
        tenant_id: tenantId,
        behavior_incidents: { tenant_id: tenantId, deleted_at: null },
        students: {
          tenant_id: tenantId,
          deleted_at: null,
          ...requiredOrganizationRecordScopeWhere(scope),
        },
      },
      select: {
        id: true,
        incident_id: true,
        student_id: true,
        approved_by: true,
        students: { select: { organization_id: true } },
      },
    });
    if (!outcome) throw new NotFoundException('Outcome not found');
    const schoolId = outcome.students.organization_id;
    const grants = await loadPrincipalGrants(
      this.prisma,
      tenantId,
      actorId,
      schoolId,
      now,
    );
    requirePurposeGrant(
      decidePartitions(
        grants,
        actorId,
        tenantId,
        schoolId,
        now,
        outcome.incident_id,
      ),
      'outcome',
      OBLIGATION_OPERATION_ID,
      outcome.incident_id,
    );

    const digest = intakeRequestDigest({
      ...dto,
      outcome_id: outcome.id,
      actor_id: actorId,
    });
    const prior = await this.findByIntent(tenantId, dto.intent_id);
    if (prior) return replayOrConflict(prior, digest);

    runObligationGate(
      () =>
        assertSeparateObligationApprover({
          obligationApproverId: actorId,
          outcomeApproverId: outcome.approved_by ?? null,
        }),
      outcome.incident_id,
    );
    const support = await this.prisma.counseling_sessions.findFirst({
      where: {
        id: dto.linked_record_id,
        tenant_id: tenantId,
        students: { tenant_id: tenantId, organization_id: schoolId },
      },
      select: { student_id: true },
    });
    runObligationGate(
      () =>
        assertSupportRecordMatches({
          supportStudentId: support?.student_id ?? null,
          outcomeStudentId: outcome.student_id,
        }),
      outcome.incident_id,
    );

    try {
      const row = await this.prisma.$transaction(async (tx) => {
        const created = await tx.conduct_outcome_obligations.create({
          data: {
            tenant_id: tenantId,
            organization_id: schoolId,
            behavior_incident_id: outcome.incident_id,
            sanction_id: outcome.id,
            obligation_kind: dto.obligation_kind,
            linked_record_id: dto.linked_record_id,
            reason: dto.reason,
            intent_id: dto.intent_id,
            request_digest: digest,
            approved_by: actorId,
          },
          select: OBLIGATION_SELECT,
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: actorId,
            action: 'conduct.outcome.obligation_linked',
            resource_type: 'conduct_outcome_obligation',
            resource_id: created.id,
            school_id: schoolId,
            status: 'success',
          },
        });
        return created;
      });
      return presentObligation(row, false);
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const raced = await this.findByIntent(tenantId, dto.intent_id);
      if (raced) return replayOrConflict(raced, digest);
      // Same outcome, kind and record already linked under another intent.
      throw new ConflictException({
        code: 'OBLIGATION_ALREADY_LINKED',
        message: 'This record is already linked to the outcome',
      });
    }
  }

  private findByIntent(tenantId: string, intentId: string) {
    return this.prisma.conduct_outcome_obligations.findFirst({
      where: { tenant_id: tenantId, intent_id: intentId },
      select: OBLIGATION_SELECT,
    });
  }
}
