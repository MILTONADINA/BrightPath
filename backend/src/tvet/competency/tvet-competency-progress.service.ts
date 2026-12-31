import { Injectable, NotFoundException } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyProgressQueryDto } from '../dto/tvet-competency-versions.dto';
import { evaluateTvetAwardEligibility } from './tvet-competency-award';
import { loadTvetAwardRule } from './tvet-competency-awards.helper';
import { tvetCompetenceEstablished } from './tvet-competency-hours';
import { summarizeTvetProgress } from './tvet-competency-progress-summary';
import { loadTvetProgrammeProjection } from './tvet-competency-projection.helper';
import {
  assertTvetCompetencyStudent,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/** FR-011 / US-91.6 / FR-012: truthful progress and read-only eligibility. */
@Injectable()
export class TvetCompetencyProgressService {
  constructor(private readonly prisma: PrismaService) {}

  async progress(
    tenantId: string,
    studentId: string,
    query: TvetCompetencyProgressQueryDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.progress.read',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await this.scope(
      tenantId,
      studentId,
      query.organization_id,
      query.program_id,
      actor,
    );
    const { rows } = await loadTvetProgrammeProjection(
      this.prisma,
      school,
      studentId,
      query.program_id,
    );
    const summary = summarizeTvetProgress(rows);
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 50, 100);
    return {
      ...summary,
      snapshotAt: new Date().toISOString(),
      units: rows.slice((page - 1) * limit, page * limit).map((r) => ({
        unitKey: r.unitKey,
        unitVersionId: r.unitVersionId,
        state: r.derivation.state,
        result: r.derivation.result,
        competent: tvetCompetenceEstablished({
          derivationState: r.derivation.state,
          derivationClass: r.derivation.resultClass,
        }),
        derivation: {
          ruleVersionId: r.derivation.ruleVersionId,
          componentOutcomeIds: r.derivation.componentOutcomeIds,
        },
      })),
      page,
      limit,
      total: rows.length,
    };
  }

  async eligibility(
    tenantId: string,
    studentId: string,
    query: TvetCompetencyProgressQueryDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.award.eligibility.read',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await this.scope(
      tenantId,
      studentId,
      query.organization_id,
      query.program_id,
      actor,
    );
    const rule = await loadTvetAwardRule(this.prisma, school, query.program_id);
    if (!rule) return evaluateTvetAwardEligibility(null, []);
    const { rows } = await loadTvetProgrammeProjection(
      this.prisma,
      school,
      studentId,
      query.program_id,
    );
    return evaluateTvetAwardEligibility(rule, rows);
  }

  private async scope(
    tenantId: string,
    studentId: string,
    organizationId: string,
    programId: string,
    actor: TvetCompetencyActor,
  ): Promise<TvetCompetencySchool> {
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      organizationId,
      actor,
    );
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const program = await this.prisma.programs.findFirst({
      where: {
        id: programId,
        tenant_id: tenantId,
        organization_id: school.organizationId,
      },
      select: { id: true },
    });
    if (!program) throw new NotFoundException('Not found');
    return school;
  }
}
