import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../../common/organization-scope.helper';
import { DISCIPLINE_READ_ROLES } from '../disciplinary-access';
import { ConductHearingFairProcessDto } from '../dto/conduct-case-list.dto';
import { resolveEvidenceScope } from './conduct-evidence-custody.helper';
import {
  decidePartitions,
  loadPrincipalGrants,
  requirePurposeGrant,
} from './conduct-purpose-access.helper';
import {
  evaluateFinalizeGates,
  toReceiptView,
} from './conduct-fair-process-read.helper';

const OPERATION_ID = 'conduct.hearing.fair_process.read';
const RECEIPT_VIEW_LIMIT = 100;

/**
 * FR-010 / US-60.4: the fair-process status of one hearing for the hearing
 * scheduler. Returns the recorded notice, accommodation and participation
 * receipts, the advocate evidence, the approved exception (none can be
 * recorded yet), the per-allegation decision count and whether finalization is
 * currently admitted with the gate's refusal reason. The hearing is predicated
 * on the tenant and the caller's school leaves through the learner's school;
 * a foreign tenant or school hearing is the same 404 as an unknown id. Reading
 * it needs the exact current `allegation` purpose grant in that leaf.
 */
@Injectable()
export class ConductFairProcessReadService {
  constructor(private readonly prisma: PrismaService) {}

  async readFairProcess(
    tenantId: string,
    principalId: string,
    hearingId: string,
    now: Date = new Date(),
  ): Promise<ConductHearingFairProcessDto> {
    const scope = await resolveEvidenceScope(
      this.prisma,
      tenantId,
      principalId,
      DISCIPLINE_READ_ROLES,
    );
    const hearing = await this.prisma.disciplinary_hearings.findFirst({
      where: {
        id: hearingId,
        tenant_id: tenantId,
        behavior_incidents: {
          tenant_id: tenantId,
          deleted_at: null,
          students: {
            tenant_id: tenantId,
            deleted_at: null,
            ...requiredOrganizationRecordScopeWhere(scope),
          },
        },
      },
      select: {
        id: true,
        incident_id: true,
        hearing_date: true,
        is_final: true,
        behavior_incidents: {
          select: { students: { select: { organization_id: true } } },
        },
      },
    });
    if (!hearing) throw new NotFoundException('Hearing not found');
    const schoolId = hearing.behavior_incidents.students.organization_id;

    const grants = await loadPrincipalGrants(
      this.prisma,
      tenantId,
      principalId,
      schoolId,
      now,
    );
    requirePurposeGrant(
      decidePartitions(
        grants,
        principalId,
        tenantId,
        schoolId,
        now,
        hearing.incident_id,
      ),
      'allegation',
      OPERATION_ID,
      hearing.incident_id,
    );

    const receiptRows = await this.prisma.conduct_hearing_receipts.findMany({
      where: { tenant_id: tenantId, hearing_id: hearing.id },
      select: {
        id: true,
        receipt_kind: true,
        party_role: true,
        accessible: true,
        delivered_on: true,
        created_at: true,
      },
      orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
      take: RECEIPT_VIEW_LIMIT + 1,
    });
    const advocate = await this.prisma.conduct_hearing_receipts.findFirst({
      where: {
        tenant_id: tenantId,
        hearing_id: hearing.id,
        receipt_kind: 'participant_present',
        party_role: 'advocate',
      },
      select: { id: true },
    });
    const allegationsTotal = await this.prisma.conduct_allegations.count({
      where: {
        tenant_id: tenantId,
        organization_id: schoolId,
        behavior_incident_id: hearing.incident_id,
      },
    });
    const allegationsDecided =
      await this.prisma.conduct_hearing_allegation_decisions.count({
        where: { tenant_id: tenantId, hearing_id: hearing.id },
      });
    const finalize = await evaluateFinalizeGates(this.prisma, tenantId, {
      id: hearing.id,
      incidentId: hearing.incident_id,
      hearingDate: hearing.hearing_date,
      isFinal: hearing.is_final === true,
    });

    return {
      hearing_id: hearing.id,
      hearing_date: hearing.hearing_date.toISOString().slice(0, 10),
      is_final: hearing.is_final === true,
      receipts: receiptRows.slice(0, RECEIPT_VIEW_LIMIT).map(toReceiptView),
      receipts_truncated: receiptRows.length > RECEIPT_VIEW_LIMIT,
      advocate_present: advocate !== null,
      // OPEN QUESTION (FR-010): no approved-exception record exists yet, so
      // no exception can be evidenced and the gates run without one.
      approved_exception_id: null,
      allegations_total: allegationsTotal,
      allegations_decided: allegationsDecided,
      finalize_allowed: finalize.allowed,
      finalize_refusal_code: finalize.code,
      finalize_refusal_reason: finalize.reason,
    };
  }
}
