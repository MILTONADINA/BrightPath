import { Inject, Injectable } from '@nestjs/common';
import { AuditService } from '../audit/audit.service';
import { ProductAnalyticsGate } from '../analytics/product-analytics-gate';
import { RateLimitService } from '../cache/rate-limit.service';
import { PrismaService } from '../prisma/prisma.service';
import { recordAdmissionFact } from './admissions-fact.helper';
import {
  ADMISSIONS_LEAD_INTAKE_TARGET,
  AdmissionsLeadIntakeTarget,
} from './admissions-lead-intake-target';
import {
  addDays,
  LEAD_CONTACT_DAILY_BUDGET,
  LEAD_CONTACT_WINDOW_SECONDS,
  LEAD_GLOBAL_HOURLY_CEILING,
  LEAD_GLOBAL_WINDOW_SECONDS,
  leadAbuseBudgetExceeded,
  leadIntakeDigest,
  leadNotAccepted,
  normalizeLeadContact,
  normalizeLeadName,
} from './admissions-lead-intake-helper';
import { isUniqueViolation } from './admissions-write-error.helper';
import { AdmissionsLeadSubmitDto } from './dto/admissions-lead-submit.dto';

const ACKNOWLEDGEMENT = { accepted: true } as const;

/**
 * BP-LEAD-CAPTURE-001 (FR-012, FR-013, FR-020). A public visitor submits one
 * purpose-specific lead. The server derives the school; nothing in the body names
 * one. The lead is retained as PENDING_FOLLOW_UP together with its audit and outbox
 * fact in one transaction, and no provider is called in the request, so a provider
 * outage cannot discard an accepted lead and cannot fake a follow-up outcome. A
 * duplicate and a new lead answer the same acknowledgement; every refusal answers
 * the same generic error. No account, consent, application or analytics event is
 * created unless the analytics gate separately admits the event.
 */
@Injectable()
export class AdmissionsLeadIntakeService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly limits: RateLimitService,
    private readonly analytics: ProductAnalyticsGate,
    @Inject(ADMISSIONS_LEAD_INTAKE_TARGET)
    private readonly target: AdmissionsLeadIntakeTarget,
  ) {}

  async submit(
    dto: AdmissionsLeadSubmitDto,
  ): Promise<{ readonly accepted: true }> {
    const scope = await this.target.resolve(dto.purpose);
    if (!scope) throw leadNotAccepted();
    const { tenantId, organizationId } = scope;
    const global = await this.limits.check(
      `admissions-lead:school:${organizationId}`,
      LEAD_GLOBAL_HOURLY_CEILING,
      LEAD_GLOBAL_WINDOW_SECONDS,
    );
    if (!global.allowed) throw leadAbuseBudgetExceeded();

    const policy = await this.prisma.admission_lead_policies.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        purpose: dto.purpose,
      },
      orderBy: { version: 'desc' },
    });
    const ended =
      policy &&
      (await this.prisma.admission_lead_policy_ends.findFirst({
        where: {
          tenant_id: tenantId,
          organization_id: organizationId,
          policy_id: policy.id,
        },
        select: { id: true },
      }));
    const name = normalizeLeadName(dto.contact_name);
    const contact = normalizeLeadContact(dto.channel, dto.contact_value);
    if (
      !policy ||
      ended ||
      !policy.allowed_channels.includes(dto.channel) ||
      policy.notice_version !== dto.notice_version ||
      dto.declares_adult_submitter !== true ||
      name === null ||
      contact === null
    ) {
      throw leadNotAccepted();
    }

    const digest = leadIntakeDigest(
      tenantId,
      organizationId,
      dto.purpose,
      dto.channel,
      contact,
    );
    const budget = await this.limits.check(
      `admissions-lead:contact:${digest}`,
      LEAD_CONTACT_DAILY_BUDGET,
      LEAD_CONTACT_WINDOW_SECONDS,
    );
    if (!budget.allowed) return ACKNOWLEDGEMENT;
    const existing = await this.prisma.admission_leads.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        intake_digest: digest,
      },
      select: { id: true },
    });
    if (existing) return ACKNOWLEDGEMENT;
    const pending = await this.prisma.admission_leads.count({
      where: {
        tenant_id: tenantId,
        organization_id: organizationId,
        lead_state: 'PENDING_FOLLOW_UP',
      },
    });
    if (pending >= policy.max_pending_leads) throw leadNotAccepted();

    const received = new Date();
    try {
      await this.prisma.$transaction(async (tx) => {
        const row = await tx.admission_leads.create({
          data: {
            tenant_id: tenantId,
            organization_id: organizationId,
            policy_id: policy.id,
            policy_version: policy.version,
            purpose: dto.purpose,
            channel: dto.channel,
            contact_name: name,
            contact_value: contact,
            intake_digest: digest,
            received_at: received,
            retention_expires_at: addDays(received, policy.retention_days),
          },
        });
        await recordAdmissionFact(
          tx,
          this.audit,
          {
            tenantId,
            userId: null,
            action: 'CREATE',
            resourceType: 'AdmissionLead',
            resourceId: row.id,
            schoolId: organizationId,
            changes: {
              lead_state: 'PENDING_FOLLOW_UP',
              policy_version: policy.version,
            },
          },
          'ADMISSION_LEAD_RECEIVED',
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) return ACKNOWLEDGEMENT;
      throw error;
    }
    await this.analytics.emit('admissions.lead_received');
    return ACKNOWLEDGEMENT;
  }
}
