import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { evaluateCollectionWrite } from './research-ethics-progress.helper';
import {
  collectionDigest,
  ethicsDenial,
  loadProjectInWriteScope,
  requestSubjectClasses,
  toEthicsApproval,
} from './university-research-ethics.helper';
import type { RecordCollectionDto } from './dto/university-research-ethics.dto';

type Db = Prisma.TransactionClient;

/**
 * UniversityResearchCollectionService - FR-007 / US-77.4. The deny-before-
 * collection gate. The verdict is taken at the request instant from the
 * approvals in tenant and school scope. A refusal writes a denial audit entry and
 * no collection row; an allowed write records the collection, in one transaction
 * with its audit entry, and replays by intent_id.
 */
@Injectable()
export class UniversityResearchCollectionService {
  constructor(private readonly prisma: PrismaService) {}

  async recordCollection(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: RecordCollectionDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectInWriteScope(
      this.prisma,
      context,
      projectId,
    );
    const siteIds = dto.site_ids ?? [];
    const digest = collectionDigest(project.id, dto.subjects, siteIds);
    const committed = await this.prisma.research_collection_events.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return { recorded: true, replayed: true, id: committed.id };
    }
    const subjects = requestSubjectClasses(dto.subjects);
    if (subjects === null) {
      throw ethicsDenial({
        allowed: false,
        code: 'AUTHORITY_MISSING',
        reviewRequired: false,
        pendingDecision: 'ethics approval',
      });
    }
    const approvals = await this.prisma.research_ethics_approvals.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
      },
    });
    const verdict = evaluateCollectionWrite(
      approvals.map((row) => toEthicsApproval(row)),
      { projectId: project.id, subjects, siteIds, at: Date.now() },
    );
    if (!verdict.allowed) {
      await this.prisma.audit_logs.create({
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
      throw ethicsDenial(verdict);
    }
    try {
      const row = await this.prisma.$transaction(async (tx: Db) => {
        const created = await tx.research_collection_events.create({
          data: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            project_id: project.id,
            subjects: [...subjects],
            site_ids: [...siteIds],
            intent_id: dto.intent_id,
            intent_digest: digest,
            recorded_by: userId,
          },
        });
        await tx.audit_logs.create({
          data: {
            tenant_id: tenantId,
            user_id: userId,
            action: 'research.collection.recorded',
            resource_type: 'research_collection_event',
            resource_id: created.id,
            school_id: project.organizationId,
            changes: { subjects: [...subjects] },
            status: 'success',
          },
        });
        return created;
      });
      return { recorded: true, replayed: false, id: row.id };
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }
}
