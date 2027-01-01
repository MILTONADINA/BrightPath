import {
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { ActorOrganizationScope } from '../../common/organization-scope.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyAttemptListQueryDto,
  TvetCompetencyAwardDecisionListQueryDto,
  TvetCompetencyReadQueryDto,
} from '../dto/tvet-competency-reads.dto';
import {
  TVET_ATTEMPT_SELECT,
  TVET_OUTCOME_SELECT,
  stripTvetDigest,
} from './tvet-competency-attempts.helper';
import { TVET_AWARD_DECISION_SELECT } from './tvet-competency-awards.helper';
import {
  assertTvetCompetencyStudent,
  loadTvetCompetencyRule,
  resolveTvetCompetencySchool,
} from './tvet-competency-scope';

export interface TvetCompetencyReader {
  tenantId: string;
  userId: string;
  scope: ActorOrganizationScope;
}

/** Outcomes of one page of attempts; more is refused, never cut short. */
const OUTCOMES_PER_PAGE_CAP = 2000;

const limitOf = (query: { limit?: number }) => Math.min(query.limit ?? 50, 100);

/** One row past the page says whether there is a next one. */
function keysetPage<T extends { id: string }>(rows: T[], limit: number) {
  const data = rows.slice(0, limit);
  const next_cursor = rows.length > limit ? data[data.length - 1].id : null;
  return { data, pagination: 'LIVE_KEYSET' as const, limit, next_cursor };
}

/** Feature 91 reads (J057, J058, J060). Every query names tenant and school. */
@Injectable()
export class TvetCompetencyReadsService {
  constructor(private readonly prisma: PrismaService) {}

  async ruleVersion(
    reader: TvetCompetencyReader,
    ruleVersionId: string,
    query: TvetCompetencyReadQueryDto,
  ) {
    const school = await this.school(reader, query.organization_id);
    return loadTvetCompetencyRule(this.prisma, school, ruleVersionId);
  }

  async attempts(
    reader: TvetCompetencyReader,
    studentId: string,
    unitKey: string,
    query: TvetCompetencyAttemptListQueryDto,
  ) {
    const school = await this.school(reader, query.organization_id);
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const owned = {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
    };
    const unit = await this.prisma.competency_unit_versions.findFirst({
      where: { id: query.unit_version_id, unit_key: unitKey, ...owned },
      select: { id: true },
    });
    if (!unit) throw new NotFoundException('Not found');
    const limit = limitOf(query);
    const where = { ...owned, student_id: studentId, unit_version_id: unit.id };
    if (query.after) {
      const known = await this.prisma.competency_attempts.findFirst({
        where: { ...where, id: query.after },
        select: { id: true },
      });
      if (!known) throw new NotFoundException('Not found');
    }
    const found = await this.prisma.competency_attempts.findMany({
      where,
      orderBy: [{ attempt_no: 'desc' }, { id: 'asc' }],
      // Seek from `after`, proved above to be in this list.
      ...(query.after ? { cursor: { id: query.after } } : {}),
      skip: query.after ? 1 : 0,
      take: limit + 1,
      select: TVET_ATTEMPT_SELECT,
    });
    const page = keysetPage(found, limit);
    const rows = page.data;
    const outcomes = rows.length
      ? await this.prisma.competency_component_outcomes.findMany({
          where: { ...owned, attempt_id: { in: rows.map((row) => row.id) } },
          orderBy: [{ recorded_at: 'asc' }, { id: 'asc' }],
          take: OUTCOMES_PER_PAGE_CAP + 1,
          select: TVET_OUTCOME_SELECT,
        })
      : [];
    if (outcomes.length > OUTCOMES_PER_PAGE_CAP) {
      throw new UnprocessableEntityException('Ask for a smaller page');
    }
    const data = rows.map((row) => ({
      ...stripTvetDigest(row),
      outcomes: outcomes
        .filter((outcome) => outcome.attempt_id === row.id)
        .map(stripTvetDigest),
    }));
    return { ...page, data };
  }

  async awardDecisions(
    reader: TvetCompetencyReader,
    studentId: string,
    query: TvetCompetencyAwardDecisionListQueryDto,
  ) {
    const school = await this.school(reader, query.organization_id);
    await assertTvetCompetencyStudent(this.prisma, school, studentId);
    const owned = {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
    };
    const program = await this.prisma.programs.findFirst({
      where: { id: query.program_id, ...owned },
      select: { id: true },
    });
    if (!program) throw new NotFoundException('Not found');
    const limit = limitOf(query);
    const where = { ...owned, student_id: studentId, program_id: program.id };
    if (query.after) {
      const known = await this.prisma.competency_award_decisions.findFirst({
        where: { ...where, id: query.after },
        select: { id: true },
      });
      if (!known) throw new NotFoundException('Not found');
    }
    const found = await this.prisma.competency_award_decisions.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'asc' }],
      // Seek from `after`, proved above to be in this list.
      ...(query.after ? { cursor: { id: query.after } } : {}),
      skip: query.after ? 1 : 0,
      take: limit + 1,
      select: TVET_AWARD_DECISION_SELECT,
    });
    const page = keysetPage(found, limit);
    return { ...page, data: page.data.map(stripTvetDigest) };
  }

  private school(reader: TvetCompetencyReader, organizationId: string) {
    return resolveTvetCompetencySchool(
      this.prisma,
      reader.tenantId,
      organizationId,
      { userId: reader.userId, roles: [], scope: reader.scope },
    );
  }
}
