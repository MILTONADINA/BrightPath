import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import { appendDraftRevision } from './research-draft-partition.helper';
import { evaluateCollectionWrite } from './research-ethics-progress.helper';
import {
  assertWithinReadBound,
  boundedTake,
} from '../common/bounded-read.helper';
import { RESEARCH_FACT_READ_BOUND } from './research-read-bound.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  assertAssignedSupervisor,
  draftDigest,
  draftIntentConflict,
  draftView,
  toDraftObject,
  type DraftView,
} from './university-research-drafts.helper';
import {
  ethicsDenial,
  toEthicsApproval,
} from './university-research-ethics.helper';
import type { CreateResearchDraftDto } from './dto/university-research-drafts.dto';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchDraftsService - FR-009 / US-77.5. The assigned supervisor
 * registers one exact, content-addressed draft revision in quarantine. Identical
 * bytes are one version; a revision must extend the current latest version.
 * Scanning and sharing are in UniversityResearchDraftAccessService.
 */
@Injectable()
export class UniversityResearchDraftsService {
  constructor(private readonly prisma: PrismaService) {}

  async createDraft(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreateResearchDraftDto,
  ): Promise<DraftView> {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const digest = draftDigest(project.id, dto);
    const committed = await this.prisma.research_draft_objects.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw draftIntentConflict();
      return draftView(committed);
    }
    const supervisorId = await assertAssignedSupervisor(
      this.prisma,
      tenantId,
      userId,
      project,
    );
    const sameBytes = await this.prisma.research_draft_objects.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        content_digest: dto.content_digest,
      },
    });
    if (sameBytes) return draftView(sameBytes);
    const latest = await this.prisma.research_draft_objects.findFirst({
      where: { tenant_id: tenantId, project_id: project.id },
      orderBy: { version: 'desc' },
    });
    const candidate = {
      id: 'pending',
      project_id: project.id,
      version: (latest?.version ?? 0) + 1,
      parent_version: dto.base_version ?? null,
      content_digest: dto.content_digest,
      quarantine_state: 'pending_scan',
      classification: dto.classification,
      retention_days: dto.retention_days,
    };
    const lineage = latest ? [toDraftObject(latest)] : [];
    const appended = appendDraftRevision(lineage, toDraftObject(candidate));
    if (!appended.ok)
      throw new DomainException(
        ErrorCode.RESEARCH_VERSION_CONFLICT,
        'The base version is not the current draft version',
        { currentVersion: latest?.version ?? 0 },
      );

    try {
      const outcome = await this.prisma.$transaction(async (tx: Db) => {
        const approvals = assertWithinReadBound(
          await tx.research_ethics_approvals.findMany({
            where: {
              tenant_id: tenantId,
              organization_id: project.organizationId,
              project_id: project.id,
            },
            take: boundedTake(RESEARCH_FACT_READ_BOUND),
          }),
          RESEARCH_FACT_READ_BOUND,
          'Ethics approvals',
        );
        const verdict = evaluateCollectionWrite(
          approvals.map((row) => toEthicsApproval(row)),
          {
            projectId: project.id,
            subjects: dto.subjects,
            siteIds: dto.site_ids ?? [],
            at: Date.now(),
          },
        );
        if (!verdict.allowed) {
          await tx.audit_logs.create({
            data: {
              tenant_id: tenantId,
              user_id: userId,
              action: 'research.collection.denied',
              resource_type: 'research_project',
              resource_id: project.id,
              school_id: project.organizationId,
              changes: { code: verdict.code },
              status: 'denied',
            },
          });
          return { kind: 'denied' as const, denied: verdict };
        }
        const created = await tx.research_draft_objects.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            version: candidate.version,
            parent_version: candidate.parent_version,
            content_digest: dto.content_digest,
            object_ref: dto.object_ref,
            classification: dto.classification,
            retention_days: dto.retention_days,
            recorded_by: supervisorId,
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.draft.registered',
            resource_type: 'research_draft_object',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: {
              version: created.version,
              classification: dto.classification,
            },
            status: 'success',
          },
        });
        return { kind: 'written' as const, row: created };
      });
      if (outcome.kind === 'denied') throw ethicsDenial(outcome.denied);
      return draftView(outcome.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw draftIntentConflict();
      throw error;
    }
  }
}
