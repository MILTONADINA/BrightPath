import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ResearchActorContext } from './research-actor-context.helper';
import {
  isLearner,
  lower,
  projectParties,
  staffAccounts,
} from './research-own-project.helper';
import {
  loadProjectForCaller,
  type ResearchProjectInScope,
} from './university-research-project-scope.helper';
import { intentConflict } from './university-research-progress.helper';
import { isUniqueViolation } from './university-research-review.helper';
import { RESEARCH_CAPABILITY } from './research-capability.helper';
import { UniversityResearchCapabilityService } from './university-research-capability.service';
import { evaluateExaminerAppointment } from './research-examination.helper';
import {
  examinerAppointmentView,
  examinerDenial,
  examinerDigest,
  toExaminerRule,
  type ExaminerRuleRow,
} from './university-research-examiner.helper';
import type { AppointExaminerDto } from './dto/university-research-examiner.dto';
import { writeAuditWithFact } from '../audit/integrity/audit-legacy-with-fact.helper';
import { inForceRowId } from './examination-policies/published-policy.helper';

type Db = Prisma.TransactionClient;

type Decision =
  { kind: 'written'; row: AppointmentRow } | { kind: 'denied'; code: string };

interface AppointmentRow {
  id: string;
  project_id: string;
  examiner_id: string;
  external: boolean;
  rule_version: number;
  created_at: Date;
  intent_digest: string;
}

/**
 * UniversityResearchExaminerService - FR-012 / FR-013. The registrar appoints an
 * examiner under the programme's versioned examiner rule. Authority is the
 * EXAMINER_APPOINT capability in the project's school (role labels grant nothing).
 * The rule has no default: a missing or undecided rule refuses with
 * RESEARCH.RULE.NOT_CONFIGURED. The supervisor cannot be the examiner, and a
 * declared conflict with the student or supervisor refuses. The project row is
 * locked FOR UPDATE inside the transaction; a refusal is audited and writes no
 * appointment; a success is audited in the same transaction.
 */
@Injectable()
export class UniversityResearchExaminerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly capability: UniversityResearchCapabilityService,
  ) {}

  async appoint(
    context: ResearchActorContext,
    projectId: string,
    dto: AppointExaminerDto,
  ) {
    const { tenantId } = context;
    const project = await loadProjectForCaller(this.prisma, context, projectId);
    await this.capability.requireCapability(
      context,
      RESEARCH_CAPABILITY.EXAMINER_APPOINT,
      project.organizationId,
    );
    const digest = examinerDigest(project.id, dto);
    try {
      const decision = await this.prisma.$transaction((tx: Db) =>
        this.decide(tx, context, project, dto, digest),
      );
      if (decision.kind === 'denied') throw examinerDenial(decision.code);
      return {
        ...examinerAppointmentView(decision.row),
        organization_id: project.organizationId,
        acted_by: context.userId,
      };
    } catch (error) {
      if (isUniqueViolation(error)) throw intentConflict();
      throw error;
    }
  }

  private async decide(
    tx: Db,
    context: ResearchActorContext,
    project: ResearchProjectInScope,
    dto: AppointExaminerDto,
    digest: string,
  ): Promise<Decision> {
    const { tenantId, userId } = context;
    await this.capability.fence(
      tx,
      context,
      RESEARCH_CAPABILITY.EXAMINER_APPOINT,
      project.organizationId,
    );
    await tx.$queryRaw`SELECT id FROM research_projects WHERE id = ${project.id}::uuid AND tenant_id = ${tenantId}::uuid FOR UPDATE`;
    const prior = await tx.examiner_appointments.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        appointed_by: userId,
        intent_id: dto.intent_id,
      },
    });
    if (prior) {
      if (prior.intent_digest !== digest) throw intentConflict();
      return { kind: 'written', row: prior };
    }
    const now = new Date();
    const ruleRow: ExaminerRuleRow | null = await tx.examiner_rules.findFirst({
      where: {
        id: await inForceRowId(tx, project, 'examiner_rules', now),
        tenant_id: tenantId,
        organization_id: project.organizationId,
        programme_id: project.programId,
        valid_from: { lte: now },
        OR: [{ valid_to: null }, { valid_to: { gt: now } }],
      },
      orderBy: { version: 'desc' },
      select: {
        version: true,
        external_examiner_required: true,
        viva_required: true,
      },
    });
    const declarations = await tx.supervisor_conflict_declarations.findMany({
      where: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        staff_id: project.supervisorId,
      },
      select: { person_id: true },
      take: 100,
    });
    // A uuid column ignores letter case, so the comparisons here do too. The
    // staff read names no school on purpose: the appointer's row at another
    // school is still the appointer (FR-069).
    const examinerId = dto.examiner_id.toLowerCase();
    const account = lower(userId);
    const accounts = await staffAccounts(tx, tenantId, examinerId);
    const parties = await projectParties(tx, project);
    // FR-039: never the appointer, the learner or a supervisor of the project.
    const self =
      examinerId === account ||
      accounts.includes(account) ||
      isLearner(parties, account) ||
      accounts.some((each) => isLearner(parties, each)) ||
      parties.supervisorStaff.has(examinerId) ||
      accounts.some((each) => parties.supervisorAccounts.has(each));
    const verdict = self
      ? { ok: false as const, code: 'SELF_APPOINTMENT' }
      : evaluateExaminerAppointment(
          toExaminerRule(ruleRow),
          {
            examinerId,
            // No detection source is named in the spec: only declared relations are checked.
            detectedRelatedPersonIds: [],
            declaredRelatedPersonIds: declarations.map((row) => row.person_id),
            external: dto.external,
          },
          { studentId: project.studentId, supervisorId: project.supervisorId },
        );
    if (!verdict.ok) {
      await tx.audit_logs.create({
        data: {
          tenant_id: tenantId,
          user_id: userId,
          action: 'research.examiner.denied',
          resource_type: 'research_project',
          resource_id: project.id,
          school_id: project.organizationId,
          changes: { code: verdict.code },
          status: 'denied',
        },
      });
      return { kind: 'denied', code: verdict.code };
    }
    const row = await tx.examiner_appointments.create({
      data: {
        tenant_id: tenantId,
        organization_id: project.organizationId,
        project_id: project.id,
        examiner_id: examinerId,
        external: verdict.external,
        rule_version: ruleRow?.version ?? 0,
        appointed_by: userId,
        intent_id: dto.intent_id,
        intent_digest: digest,
      },
    });
    await writeAuditWithFact(tx, {
      data: {
        tenant_id: tenantId,
        user_id: userId,
        action: 'research.examiner.appointed',
        resource_type: 'research_examiner_appointment',
        resource_id: row.id,
        school_id: project.organizationId,
        changes: { external: row.external, rule_version: row.rule_version },
        status: 'success',
      },
    });
    return { kind: 'written', row };
  }
}
