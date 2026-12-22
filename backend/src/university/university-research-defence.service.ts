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
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { evaluateDefenceRecord } from './research-examination.helper';
import { capstonePresentationGate } from './university-research-capstone.helper';
import {
  defenceDenial,
  defenceDigest,
  defenceView,
  toSchoolInterval,
  type DefenceRecordRow,
} from './university-research-defence.helper';
import { publicationInForce } from './examination-policies/published-policy.helper';
import type { RecordDefenceDto } from './dto/university-research-defence.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';

type Db = Prisma.TransactionClient;

type Decision =
  | { kind: 'written'; row: DefenceRecordRow }
  | { kind: 'denied'; code: string; missing?: readonly string[] };

/**
 * UniversityResearchDefenceService - FR-014 / US-77.7. A defence is recorded against
 * an exact school-local defence interval (research_calendar_intervals, kind
 * defence), with the actual attendance kept apart from the schedule, the
 * accommodation and the programme vocabulary version. Authority is the
 * EXAMINER_APPOINT capability in the project's school (the registrar's examiner
 * control; role labels grant nothing). A missing vocabulary version or an invalid
 * interval refuses and writes nothing. A refusal is audited; a success is audited
 * in the same transaction.
 */
@Injectable()
export class UniversityResearchDefenceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async record(
    context: UniversityAuthorizationContext,
    projectId: string,
    dto: RecordDefenceDto,
  ) {
    const { tenantId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.EXAMINER_APPOINT,
      project.organizationId,
    );
    const digest = defenceDigest(project.id, dto);
    const committed = await this.prisma.research_defence_records.findFirst({
      where: { tenant_id: tenantId, intent_id: dto.intent_id },
    });
    if (committed) {
      if (committed.intent_digest !== digest) throw intentConflict();
      return defenceView(committed);
    }
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest),
      );
      if (decision.kind === 'denied')
        throw defenceDenial(decision.code, decision.missing);
      return defenceView(decision.row);
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: UniversityAuthorizationContext,
    project: ResearchProjectInScope,
    dto: RecordDefenceDto,
    digest: string,
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    const now = new Date();
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const interval = await tx.research_calendar_intervals.findFirst({
      where: {
        tenant_id: tenantId,
        project_id: project.id,
        id: dto.defence_interval_id,
        kind: 'defence',
      },
    });
    // A new record uses the vocabulary in force, never an older or unpublished one.
    const publication = await publicationInForce(
      tx,
      project,
      'decision_vocabularies',
      now,
    );
    const vocabulary = publication
      ? await tx.decision_vocabularies.findFirst({
          where: {
            tenant_id: tenantId,
            organization_id: project.organizationId,
            programme_id: project.programId,
            id: publication.id,
            version: dto.vocabulary_version.trim(),
          },
          select: { version: true },
        })
      : null;
    if (!interval) {
      await this.auditDenied(tx, project, userId, 'DEFENCE_INTERVAL_INVALID');
      return { kind: 'denied', code: 'DEFENCE_INTERVAL_INVALID' };
    }
    const verdict = evaluateDefenceRecord({
      interval: toSchoolInterval(interval),
      accommodation: dto.accommodation,
      attendance: dto.attendance,
      vocabularyVersion: vocabulary ? vocabulary.version : null,
    });
    if (!verdict.ok) {
      await this.auditDenied(tx, project, userId, verdict.code);
      return { kind: 'denied', code: verdict.code };
    }
    // FR-020 / FR-021: a presentation for a capstone programme needs the rule, its
    // required authorities and every predecessor step.
    const gate = await capstonePresentationGate(tx, project, now);
    if (!gate.ok) {
      await this.auditDenied(tx, project, userId, gate.code);
      return { kind: 'denied', code: gate.code, missing: gate.missing };
    }
    const row = await tx.research_defence_records.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        calendar_interval_id: dto.defence_interval_id,
        attendance: dto.attendance,
        accommodation: dto.accommodation.trim(),
        vocabulary_version: dto.vocabulary_version.trim(),
        recorded_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.defence.recorded',
        resource_type: 'research_defence_record',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: { attendance: row.attendance },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }

  private async auditDenied(
    tx: Db,
    project: ResearchProjectInScope,
    userId: string,
    code: string,
  ): Promise<void> {
    await tx.audit_logs.create({
      data: {
        tenant_id: project.tenantId,
        user_id: userId,
        action: 'research.defence.denied',
        resource_type: 'research_project',
        resource_id: project.id,
        school_id: project.organizationId,
        changes: { code },
        status: 'denied',
      },
    });
  }
}
