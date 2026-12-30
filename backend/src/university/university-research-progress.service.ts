import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { assertScopeCoversOrganization } from '../common/organization-scope.helper';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadResearchProjectInScope } from './university-research-project-scope.helper';
import { evaluateProgressCheckIn } from './research-ethics-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  intentConflict,
  progressDigest,
  toProgressRule,
} from './university-research-progress.helper';
import type { CreateProgressCheckInDto } from './dto/university-research-progress.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchProgressService - FR-008 / US-77.4. A supervisor records a
 * check-in against the project. The check-in carries the programme rule version
 * it was recorded under, the rule's frequency, the minimum audience, and the next
 * due instant. A programme with no rule refuses with RESEARCH.RULE.NOT_CONFIGURED
 * and writes nothing.
 */
@Injectable()
export class UniversityResearchProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async createCheckIn(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreateProgressCheckInDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadResearchProjectInScope(
      this.prisma,
      tenantId,
      context.organizationScope,
      projectId,
    );
    assertScopeCoversOrganization(
      context.organizationScope,
      project.organizationId,
      'that project school',
    );
    const digest = progressDigest(project.id, dto.summary);
    const committed = await this.prisma.research_progress_records.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return committed;
    }

    // Relationship check (FR-022): only the project's supervisor records a check-in.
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
        'Only the assigned supervisor may record a check-in',
        { pendingDecision: 'supervisor relationship' },
      );

    const rule = await this.prisma.research_progress_rules.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        programme_id: project.programId,
      },
      orderBy: { version: 'desc' },
    });
    // The check-in opens its cycle now, so the next due instant is measured from
    // now under the programme's frequency (no last-check-in input).
    const verdict = evaluateProgressCheckIn(
      rule ? toProgressRule(rule) : null,
      null,
      Date.now(),
    );
    if (!rule || !verdict.ok)
      throw new DomainException(
        ErrorCode.RESEARCH_RULE_NOT_CONFIGURED,
        'No progress rule is configured for this programme',
        { pendingDecision: 'programme progress rule' },
      );

    try {
      return await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_progress_records.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            rule_id: rule.id,
            rule_version: rule.version,
            frequency_days: rule.frequency_days,
            audience: [...verdict.audience],
            summary: dto.summary,
            next_due_at: new Date(verdict.dueAt),
            recorded_by: supervisor.id,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.progress.recorded',
            resource_type: 'research_progress_record',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: {
              rule_version: rule.version,
              next_due_at: created.next_due_at,
            },
            status: 'success',
          },
        });
        return created;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }
}
