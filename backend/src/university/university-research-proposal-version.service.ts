import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { loadProjectForCaller } from './university-research-project-scope.helper';
import {
  appendProposalVersion,
  findProposalVersion,
} from './research-proposal-version.helper';
import type {
  CreateProposalVersionDto,
  ListProposalVersionsQueryDto,
} from './dto/university-research-proposal-version.dto';
import {
  intentConflict,
  isUniqueViolation,
  findLivePanelRow,
  reviewDenial,
} from './university-research-review.helper';
import {
  proposalDenial,
  proposalDigest,
  proposalVersionView,
  toPureVersion,
  type ProposalVersionRow,
  type ProposalVersionView,
} from './university-research-proposal-version.helper';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchProposalVersionService - FR-003 / US-77.2. A proposal is
 * never edited in place: each change appends an immutable version through the
 * pure appendProposalVersion rule, written with its audit entry in one
 * transaction. Authority is the assigned supervisor or a live panel member of
 * the project (staff row linked to the caller). The project's proposal_version
 * column follows the newest version under an optimistic guard.
 */
@Injectable()
export class UniversityResearchProposalVersionService {
  constructor(private readonly prisma: PrismaService) {}

  async appendVersion(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: CreateProposalVersionDto,
  ): Promise<ProposalVersionView> {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const digest = proposalDigest(project.id, dto);
    const committed = await this.prisma.research_proposal_versions.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return proposalVersionView(committed);
    }

    const staff = await this.prisma.staff.findFirst({
      where: {
        user_id: userId,
        tenant_id: tenantId,
        organization_id: project.organizationId,
        deleted_at: null,
      },
      select: { id: true },
    });
    const panelRow =
      staff && staff.id !== project.supervisorId
        ? await findLivePanelRow(
            this.prisma,
            tenantId,
            project.organizationId,
            project.id,
            staff.id,
          )
        : null;
    if (!staff || (staff.id !== project.supervisorId && !panelRow)) {
      throw reviewDenial('AUTHORITY_MISSING', project.proposalVersion);
    }

    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const latest = await tx.research_proposal_versions.findFirst({
          where: { tenant_id: tenantId, project_id: project.id },
          orderBy: { version: 'desc' },
        });
        const result = appendProposalVersion(
          latest ? [toPureVersion(latest)] : [],
          {
            contentDigest: dto.content_digest,
            transition: dto.transition,
            actorId: staff.id,
            recordedAt: Date.now(),
            provenance: dto.provenance,
            baseVersion: dto.base_version,
          },
        );
        if (!result.ok)
          throw proposalDenial(result.reason, project.proposalVersion);
        const next = result.version;
        if (next.version < project.proposalVersion) {
          throw proposalDenial('VERSION_CONFLICT', project.proposalVersion);
        }
        const moved = await tx.research_projects.updateMany({
          where: {
            id: project.id,
            tenant_id: tenantId,
            proposal_version: project.proposalVersion,
          },
          data: { proposal_version: next.version },
        });
        if (moved.count !== 1) {
          throw proposalDenial('VERSION_CONFLICT', project.proposalVersion);
        }
        const created = await tx.research_proposal_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            version: next.version,
            content_digest: next.contentDigest,
            transition: next.transition,
            provenance: next.provenance,
            actor_id: staff.id,
            recorded_at: new Date(next.recordedAt),
            intent_id: dto.intent_id,
            intent_digest: digest,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.proposal.version_appended',
            resource_type: 'research_proposal_version',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: {
              version: next.version,
              transition: next.transition,
              provenance: next.provenance,
            },
            status: 'success',
          },
        });
        return created;
      });
      return proposalVersionView(row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  async listVersions(
    context: UniversityAuthorizationContext,
    projectId: string,
    query: ListProposalVersionsQueryDto,
  ): Promise<{ items: ProposalVersionView[]; limit: number; offset: number }> {
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    const rows = await this.prisma.research_proposal_versions.findMany({
      where: { tenant_id: context.tenantId, project_id: project.id },
      orderBy: { version: 'asc' },
      skip: offset,
      take: limit,
    });
    return { items: rows.map(proposalVersionView), limit, offset };
  }

  /** A superseded version stays retrievable: no version is ever dropped. */
  async getVersion(
    context: UniversityAuthorizationContext,
    projectId: string,
    version: number,
  ): Promise<ProposalVersionView> {
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const rows: ProposalVersionRow[] =
      await this.prisma.research_proposal_versions.findMany({
        where: { tenant_id: context.tenantId, project_id: project.id },
        orderBy: { version: 'asc' },
      });
    const pure = findProposalVersion(rows.map(toPureVersion), version);
    const row = pure ? rows.find((r) => r.version === pure.version) : undefined;
    if (!row) {
      throw new DomainException(
        ErrorCode.RESOURCE_NOT_FOUND,
        'Proposal version not found',
      );
    }
    return proposalVersionView(row);
  }
}
