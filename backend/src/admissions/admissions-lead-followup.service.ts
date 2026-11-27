import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { latestLeadDisposition } from './admissions-lead-latest.helper';
import {
  assertContactAllowed,
  assertOwnerCanFollowUp,
  AdmissionsLeadFollowUpView,
  followUpIntentReused,
  followUpInvalid,
  followUpReplayOrConflict,
  LEAD_CLOSING_DISPOSITIONS,
  leadStateConflict,
  toFollowUpView,
} from './admissions-lead-followup-helper';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import { AdmissionsLeadFollowUpDto } from './dto/admissions-lead-staff.dto';

const LEAD_NOT_FOUND = 'Lead not found.';

/**
 * BP-LEAD-FOLLOWUP-001 (FR-015). Records one contact attempt and its truthful
 * disposition for a lead. The attempt must use the purpose and the channel the
 * visitor chose, an assigned owner must hold the follow-up capability in the school,
 * an opt-out or wrong-recipient lead takes no further contact, and a lead past its
 * retention is not found. A provider timeout is recorded as such and never as
 * contact. Nothing here creates marketing consent.
 */
@Injectable()
export class AdmissionsLeadFollowUpService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async record(
    tenantId: string,
    leadId: string,
    dto: AdmissionsLeadFollowUpDto,
    actorId: string,
  ): Promise<AdmissionsLeadFollowUpView> {
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      'admissions.lead_follow_up',
      LEAD_NOT_FOUND,
    );
    const replay = await this.findByIntent(
      tenantId,
      dto.organization_id,
      dto.intent_id,
    );
    if (replay) {
      return followUpReplayOrConflict(
        replay,
        leadId,
        dto,
        await this.leadState(tenantId, dto.organization_id, replay.lead_id),
      );
    }

    const lead = await this.prisma.admission_leads.findFirst({
      where: {
        id: leadId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
    });
    if (!lead || lead.retention_expires_at.getTime() <= Date.now()) {
      throw admissionsNotFound(LEAD_NOT_FOUND);
    }
    const last = await latestLeadDisposition(
      this.prisma,
      tenantId,
      dto.organization_id,
      lead.id,
    );
    assertContactAllowed(last);
    if (lead.lead_state !== 'PENDING_FOLLOW_UP') {
      throw leadStateConflict('The lead is already converted or closed.');
    }
    if (dto.purpose !== lead.purpose || dto.channel !== lead.channel) {
      throw followUpInvalid(
        'A follow-up must use the purpose and channel the visitor chose.',
      );
    }
    await assertOwnerCanFollowUp(
      this.scope,
      tenantId,
      dto.assigned_owner_id,
      dto.organization_id,
    );
    const closes = LEAD_CLOSING_DISPOSITIONS.includes(dto.disposition);

    try {
      return await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_lead_followups.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            lead_id: lead.id,
            assigned_owner_id: dto.assigned_owner_id,
            recorded_by: actorId,
            purpose: dto.purpose,
            channel: dto.channel,
            disposition: dto.disposition,
            intent_id: dto.intent_id,
          },
        });
        if (closes) {
          const moved = await tx.admission_leads.updateMany({
            where: {
              id: lead.id,
              tenant_id: tenantId,
              organization_id: dto.organization_id,
              lead_state: 'PENDING_FOLLOW_UP',
            },
            data: { lead_state: 'CLOSED', updated_at: new Date() },
          });
          if (moved.count !== 1) {
            throw leadStateConflict('The lead changed while it was updated.');
          }
        }
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: actorId,
            action: 'CREATE',
            resourceType: 'AdmissionLeadFollowUp',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { disposition: dto.disposition, channel: dto.channel },
          },
          'ADMISSION_LEAD_FOLLOWED_UP',
        );
        return toFollowUpView(row, closes ? 'CLOSED' : lead.lead_state);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner = await this.findByIntent(
          tenantId,
          dto.organization_id,
          dto.intent_id,
        );
        if (winner) {
          return followUpReplayOrConflict(
            winner,
            leadId,
            dto,
            await this.leadState(tenantId, dto.organization_id, leadId),
          );
        }
        throw followUpIntentReused();
      }
      throw error;
    }
  }

  private findByIntent(
    tenantId: string,
    organizationId: string,
    intentId: string,
  ) {
    return this.prisma.admission_lead_followups.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intent_id: intentId,
      },
    });
  }

  private async leadState(
    tenantId: string,
    organizationId: string,
    leadId: string,
  ): Promise<string> {
    const lead = await this.prisma.admission_leads.findFirst({
      where: {
        id: leadId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
      select: { lead_state: true },
    });
    if (!lead) throw admissionsNotFound(LEAD_NOT_FOUND);
    return lead.lead_state;
  }
}
