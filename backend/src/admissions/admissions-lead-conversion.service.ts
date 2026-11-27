import { Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import { latestLeadDisposition } from './admissions-lead-latest.helper';
import {
  AdmissionsLeadConversionView,
  conversionReplayOrConflict,
  leadNotApproved,
  toConversionView,
} from './admissions-lead-conversion-helper';
import { leadStateConflict } from './admissions-lead-followup-helper';
import {
  admissionsNotFound,
  AdmissionsSchoolScope,
} from './admissions-school-scope.helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import { AdmissionsLeadConvertDto } from './dto/admissions-lead-staff.dto';

const LEAD_NOT_FOUND = 'Lead not found.';

/**
 * BP-LEAD-CONVERSION-IDENTITY-001 (FR-014). Converts one approved lead into one
 * application lineage: a DRAFT application plus a conversion row, and the lead
 * moves to CONVERTED, atomically with its audit and outbox fact. Nothing about the
 * visitor is copied (the application has no applicant fields; applicant data
 * arrives through feature 05), no account, guardian or payer is linked, and no
 * follow-up call or consent is inferred. Converting again, with the same intent or
 * a new one, returns the same lineage.
 */
@Injectable()
export class AdmissionsLeadConversionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly scope: AdmissionsSchoolScope,
  ) {}

  async convert(
    tenantId: string,
    leadId: string,
    dto: AdmissionsLeadConvertDto,
    actorId: string,
  ): Promise<AdmissionsLeadConversionView> {
    await this.scope.assert(
      tenantId,
      actorId,
      dto.organization_id,
      'admissions.lead_convert',
      LEAD_NOT_FOUND,
    );
    const byIntent = await this.prisma.admission_lead_conversions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: dto.organization_id,
        intent_id: dto.intent_id,
      },
    });
    if (byIntent) return conversionReplayOrConflict(byIntent, leadId);

    const lead = await this.prisma.admission_leads.findFirst({
      where: {
        id: leadId,
        tenant_id: tenantId,
        organization_id: dto.organization_id,
      },
    });
    if (!lead) throw admissionsNotFound(LEAD_NOT_FOUND);
    const existing = await this.findByLead(
      tenantId,
      dto.organization_id,
      leadId,
    );
    if (existing) return toConversionView(existing);
    if (lead.retention_expires_at.getTime() <= Date.now()) {
      throw admissionsNotFound(LEAD_NOT_FOUND);
    }
    if (lead.lead_state !== 'PENDING_FOLLOW_UP') {
      throw leadStateConflict('The lead is already converted or closed.');
    }
    const last = await latestLeadDisposition(
      this.prisma,
      tenantId,
      dto.organization_id,
      lead.id,
    );
    if (last !== 'APPROVED_FOR_APPLICATION') {
      throw leadNotApproved();
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const application = await tx.admission_applications.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            state: 'DRAFT',
          },
        });
        const row = await tx.admission_lead_conversions.create({
          data: {
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            lead_id: lead.id,
            application_id: application.id,
            converted_by: actorId,
            intent_id: dto.intent_id,
          },
        });
        const moved = await tx.admission_leads.updateMany({
          where: {
            id: lead.id,
            tenant_id: tenantId,
            organization_id: dto.organization_id,
            lead_state: 'PENDING_FOLLOW_UP',
          },
          data: { lead_state: 'CONVERTED', updated_at: new Date() },
        });
        if (moved.count !== 1) {
          throw leadStateConflict('The lead changed while it was converted.');
        }
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: actorId,
            action: 'CREATE',
            resourceType: 'AdmissionLeadConversion',
            resourceId: row.id,
            schoolId: dto.organization_id,
            changes: { lead_state: 'CONVERTED', application_state: 'DRAFT' },
          },
          'ADMISSION_LEAD_CONVERTED',
        );
        return toConversionView(row);
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        const winner =
          (await this.findByLead(tenantId, dto.organization_id, leadId)) ??
          null;
        if (winner) return toConversionView(winner);
        throw new DomainException(
          ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
          'This intent was already used for a different conversion.',
        );
      }
      throw error;
    }
  }

  private findByLead(tenantId: string, organizationId: string, leadId: string) {
    return this.prisma.admission_lead_conversions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        lead_id: leadId,
      },
    });
  }
}
