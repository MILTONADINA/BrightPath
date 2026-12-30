import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { UniversityAuthorizationContext } from './university-authorization-context.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import {
  evaluateCorrectionResubmission,
  type CorrectionCycle,
} from './research-examination.helper';
import { callerIsProjectStudent } from './university-research-submission.helper';
import {
  correctionDenial,
  correctionDigest,
  correctionView,
  toCorrectionCycle,
  type CorrectionCycleRow,
} from './university-research-correction.helper';
import type { ResubmitCorrectionDto } from './dto/university-research-correction.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  | { kind: 'written' | 'replayed'; row: CorrectionCycleRow }
  | { kind: 'denied'; code: string }
  | { kind: 'conflict' };

/**
 * UniversityResearchCorrectionService - FR-015 / US-77.8. The enrolled student
 * resubmits corrections against the exact examined version. The examined version
 * is the latest thesis submission; a base that is not the latest is a version
 * conflict. Authority (the enrolled student) is checked before any replay is
 * answered. A replay of the same intent returns the same cycle. Prior submission
 * versions are never changed. The project row is locked FOR UPDATE inside the
 * transaction; a refusal is audited and writes nothing.
 */
@Injectable()
export class UniversityResearchCorrectionService {
  constructor(private readonly prisma: PrismaService) {}

  async resubmit(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: ResubmitCorrectionDto,
  ) {
    const { tenantId, userId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    const isStudent = await callerIsProjectStudent(
      this.prisma,
      tenantId,
      userId,
      project.studentId,
    );
    const digest = correctionDigest(project.id, dto);
    if (isStudent) {
      const committed = await this.prisma.research_correction_cycles.findFirst({
        where: { tenant_id: tenantId, intent_id: dto.intent_id },
      });
      if (committed) {
        if (committed.intent_digest !== digest) throw intentConflict();
        return correctionView(committed);
      }
    }
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest, isStudent),
      );
      if (decision.kind === 'conflict') throw intentConflict();
      if (decision.kind === 'denied') throw correctionDenial(decision.code);
      return correctionView(decision.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    dto: ResubmitCorrectionDto,
    digest: string,
    isStudent: boolean,
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const latestSubmission = await tx.research_thesis_submissions.findFirst({
      where: { tenant_id: tenantId, project_id: project.id },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
    const sameIntent = await tx.research_correction_cycles.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    const latestCycle = await tx.research_correction_cycles.findFirst({
      where: { tenant_id: tenantId, project_id: project.id },
      orderBy: { resubmitted_version: 'desc' },
    });
    if (sameIntent && sameIntent.intent_digest !== digest) {
      return { kind: 'conflict' };
    }
    const cycles: CorrectionCycle[] = [];
    for (const row of [sameIntent, latestCycle]) {
      if (row) cycles.push(toCorrectionCycle(row));
    }
    const verdict = evaluateCorrectionResubmission(
      cycles,
      latestSubmission ? [latestSubmission.version] : [],
      {
        intentId: dto.intent_id,
        baseVersion: dto.base_version,
        authorityActive: isStudent,
      },
    );
    if (!verdict.ok) {
      await this.auditDenied(project, userId, verdict.code, tx);
      return { kind: 'denied', code: verdict.code };
    }
    if (verdict.status === 'replayed' && sameIntent) {
      return { kind: 'replayed', row: sameIntent };
    }
    const row = await tx.research_correction_cycles.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        base_version: dto.base_version,
        resubmitted_version: verdict.resubmittedVersion,
        content_digest: dto.content_digest,
        submitted_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.correction.created',
        resource_type: 'research_correction_cycle',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: {
          base_version: row.base_version,
          resubmitted_version: row.resubmitted_version,
        },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }

  private async auditDenied(
    project: ResearchProjectInScope,
    userId: string,
    code: string,
    client: Pick<PrismaService, 'audit_logs'> = this.prisma,
  ): Promise<void> {
    await client.audit_logs.create({
      data: {
        tenant_id: project.tenantId,
        user_id: userId,
        action: 'research.correction.denied',
        resource_type: 'research_project',
        resource_id: project.id,
        school_id: project.organizationId,
        changes: { code },
        status: 'denied',
      },
    });
  }
}
