import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  evaluateDraftAccess,
  issueDraftCapability,
} from './research-draft-partition.helper';
import {
  activeGrantsFor,
  draftView,
  loadScopedDraft,
  toDraftObject,
  type DraftView,
} from './university-research-drafts.helper';
import type { DraftScanResultDto } from './dto/university-research-drafts.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchDraftAccessService - FR-009 / FR-010. The scanner records a
 * draft's quarantine outcome exactly once; a draft yields an object capability
 * only while usable and only to a holder with an active draft_access grant.
 */
@Injectable()
export class UniversityResearchDraftAccessService {
  constructor(private readonly prisma: PrismaService) {}

  /** Records the scanner outcome once. The same outcome replayed returns the draft unchanged. */
  async recordScan(
    context: UniversityAuthorizationContext,
    projectId: string,
    draftId: string,
    dto: DraftScanResultDto,
  ): Promise<DraftView> {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const draft = await loadScopedDraft(
      this.prisma,
      tenantId,
      project.id,
      project.organizationId,
      draftId,
    );
    if (draft.quarantine_state !== 'pending_scan') {
      if (draft.quarantine_state === dto.state) return draftView(draft);
      throw new DomainException(
        ErrorCode.RESEARCH_INTENT_CONFLICT,
        'The scan outcome for this draft is already recorded',
      );
    }
    const moved = await this.prisma.$transaction(async (tx: Db) => {
      const result = await tx.research_draft_objects.updateMany({
        where: {
          id: draft.id,
          tenant_id: tenantId,
          organization_id: project.organizationId,
          quarantine_state: 'pending_scan',
        },
        data: { quarantine_state: dto.state },
      });
      if (result.count === 1)
        await writeAuditWithFact(tx, {
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.draft.scanned',
            resource_type: 'research_draft_object',
            resource_id: draft.id,
            school_id: project.organizationId,
            changes: { quarantine_state: dto.state },
            status: 'success',
          },
        });
      return result.count;
    });
    if (moved !== 1) return this.recordScan(context, projectId, draftId, dto);
    return draftView({ ...draft, quarantine_state: dto.state });
  }

  /** An exact, short-lived capability for a usable draft to a holder with draft_access. */
  async capability(
    context: UniversityAuthorizationContext,
    projectId: string,
    draftId: string,
    ttlSeconds: number,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const draft = await loadScopedDraft(
      this.prisma,
      tenantId,
      project.id,
      project.organizationId,
      draftId,
    );
    const grants = await activeGrantsFor(
      this.prisma,
      tenantId,
      project,
      userId,
    );
    const verdict = evaluateDraftAccess(
      toDraftObject(draft),
      grants,
      userId,
      'draft_access',
    );
    if (!verdict.allowed) {
      if (verdict.code === 'DRAFT_NOT_USABLE')
        throw new DomainException(
          ErrorCode.RESEARCH_DRAFT_NOT_USABLE,
          'The draft is not usable until its scan completes',
        );
      throw new DomainException(
        ErrorCode.RESEARCH_AUTHORITY_MISSING,
        'A draft access grant is required',
        { pendingDecision: verdict.pendingDecision },
      );
    }
    const capability = issueDraftCapability(
      toDraftObject(draft),
      ttlSeconds,
      Date.now(),
    );
    if (!capability)
      throw new DomainException(
        ErrorCode.RESEARCH_DRAFT_NOT_USABLE,
        'The draft has no classification or retention and cannot be shared',
      );
    return capability;
  }
}
