import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import {
  academicFindingFor,
  evaluateReminderDispatch,
  recordReminderDelivery,
  REMINDER_DELIVERY_FAILED_METRIC,
} from './research-reminders.helper';
import {
  attemptDelivery,
  intentDigest,
  reminderDenied,
  toReminderRule,
} from './university-research-reminders-db.helper';
import {
  RESEARCH_REMINDER_PROVIDER,
  type ReminderDeliveryOutcome,
  type ResearchReminderProvider,
} from './research-reminder-provider';
import type { CreateReminderDto } from './dto/university-research-reminders.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchReminderService - FR-019 / US-77.11. The assigned supervisor
 * dispatches a reminder for policy-defined due work. Dispatch needs the exact
 * approved rule for that due work AND the recipient's current reminder consent;
 * otherwise nothing is written and no provider is called. A provider outcome only
 * sets delivery_state. No academic or milestone finding is written on any outcome.
 */
@Injectable()
export class UniversityResearchReminderService {
  private readonly logger = new Logger(UniversityResearchReminderService.name);

  constructor(
    private readonly prisma: PrismaService,
    @Inject(RESEARCH_REMINDER_PROVIDER)
    private readonly provider: ResearchReminderProvider,
  ) {}

  async dispatch(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreateReminderDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const digest = intentDigest([
      project.id,
      dto.due_work,
      dto.recipient_user_id,
    ]);
    const committed = await this.prisma.research_reminders.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return committed;
    }

    // Relationship check (FR-022): only the project's supervisor dispatches.
    const supervisor = await this.prisma.staff.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    if (!supervisor || supervisor.id !== project.supervisorId)
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'Only the assigned supervisor may dispatch a reminder',
        { pendingDecision: 'supervisor relationship' },
      );

    const rule = await this.prisma.research_reminder_rules.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        programme_id: project.programId,
        due_work: dto.due_work,
      },
      orderBy: { version: 'desc' },
    });
    // The latest consent row decides; no row means no consent (fail closed).
    const consent = await this.prisma.research_reminder_consents.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        recipient_user_id: dto.recipient_user_id,
      },
      orderBy: { recorded_at: 'desc' },
    });
    const verdict = evaluateReminderDispatch(
      rule ? toReminderRule(rule) : null,
      {
        recipientId: dto.recipient_user_id,
        consentActive: consent?.active ?? false,
        consentPurpose: (consent?.purpose ?? 'reminder') as
          'reminder' | 'other',
      },
    );
    if (!rule)
      throw reminderDenied({ dispatch: false, code: 'RULE_NOT_CONFIGURED' });
    if (!verdict.dispatch) throw reminderDenied(verdict);

    const queued = await this.prisma.$transaction(async (tx: Db) => {
      const created = await tx.research_reminders.create({
        data: {
          tenant_id: tenantId,
          organization_id: project.organizationId,
          project_id: project.id,
          due_work: dto.due_work,
          rule_id: rule.id,
          rule_version: rule.version,
          recipient_user_id: dto.recipient_user_id,
          delivery_state: 'queued',
          intent_id: dto.intent_id,
          intent_digest: digest,
          created_by: userId,
        },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.reminder.queued',
          resource_type: 'research_reminder',
          resource_id: created.id,
          school_id: project.organizationId,
          changes: { due_work: dto.due_work, rule_version: rule.version },
          status: 'success',
        },
      });
      return created;
    });

    const outcome = await attemptDelivery(this.provider, {
      reminderId: queued.id,
      recipientUserId: dto.recipient_user_id,
      dueWork: dto.due_work,
    });
    return this.recordDelivery(
      context,
      queued.id,
      project.organizationId,
      outcome,
    );
  }

  private async recordDelivery(
    context: UniversityAuthorizationContext,
    reminderId: string,
    organizationId: string,
    outcome: ReminderDeliveryOutcome,
  ) {
    const state = recordReminderDelivery(outcome);
    // A delivery outcome is never an academic finding: the audit records that explicitly.
    const academicFinding = academicFindingFor(state);
    if (state === 'delivery_failed') {
      // Metric name only: no recipient, project or school identifiers in the log.
      this.logger.warn(REMINDER_DELIVERY_FAILED_METRIC);
    }
    return this.prisma.$transaction(async (tx: Db) => {
      const updated = await tx.research_reminders.update({
        where: {
          id: reminderId,
          tenant_id: context.tenantId,
          organization_id: organizationId,
        },
        data: { delivery_state: state },
      });
      await writeAuditWithFact(tx, {
        data: {
          tenant_id: context.tenantId,
          user_id: context.userId,
          action: 'research.reminder.delivery_recorded',
          resource_type: 'research_reminder',
          resource_id: reminderId,
          school_id: organizationId,
          changes: {
            delivery_state: updated.delivery_state,
            academic_finding: academicFinding,
          },
          status: 'success',
        },
      });
      return updated;
    });
  }
}
