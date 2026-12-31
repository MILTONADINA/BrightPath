import { Injectable } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyCreateUnitVersionDto,
  TvetCompetencySchoolQueryDto,
} from '../dto/tvet-competency-versions.dto';
import {
  resolveTvetCompetencyReplay,
  tvetCompetencyRequestDigest,
} from './tvet-competency-intent';
import {
  isTvetCompetencyUniqueViolation,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  type TvetCompetencyActor,
  type TvetCompetencySchool,
} from './tvet-competency-scope';
import { planTvetUnitVersion } from './tvet-competency-unit-version';
import { insertTvetUnitVersion } from './tvet-competency-unit-write.helper';
import {
  TVET_UNIT_VERSION_SELECT,
  latestTvetUnitVersions,
  loadTvetRuleForUnit,
  toTvetUnitVersionDraft,
  toTvetUnitVersionView,
} from './tvet-competency-units.helper';

/** FR-014/FR-015/FR-016: immutable unit versions and programme references. */
@Injectable()
export class TvetCompetencyUnitsService {
  constructor(private readonly prisma: PrismaService) {}

  async createVersion(
    tenantId: string,
    unitKey: string,
    dto: TvetCompetencyCreateUnitVersionDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.unit_version.create',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      dto.organization_id,
      actor,
    );
    const digest = tvetCompetencyRequestDigest(
      'unit_version.create',
      { unit_key: unitKey },
      dto,
    );
    const replay = await this.versionByIntent(school, dto.intent_id, digest);
    if (replay) return replay;
    const staffId = await requireTvetCompetencyStaff(
      this.prisma,
      school,
      actor.userId,
    );
    const { rule, organizationId } = await loadTvetRuleForUnit(
      this.prisma,
      school,
      dto.rule_version_id,
    );
    const latest = await this.prisma.competency_unit_versions.findFirst({
      where: {
        tenant_id: tenantId,
        organization_id: school.organizationId,
        unit_key: unitKey,
      },
      orderBy: { version_no: 'desc' },
      select: { id: true, version_no: true },
    });
    const draft = toTvetUnitVersionDraft(unitKey, dto);
    const plan = planTvetUnitVersion(draft, {
      organizationId: school.organizationId,
      rule,
      ruleOrganizationId: organizationId,
      latest: latest && { id: latest.id, versionNo: latest.version_no },
    });
    try {
      const created = await this.prisma.$transaction((tx) =>
        insertTvetUnitVersion(tx, school, actor.userId, {
          unitKey,
          draft,
          plan,
          ruleVersionId: rule.id,
          staffId,
          intentId: dto.intent_id,
          digest,
        }),
      );
      return toTvetUnitVersionView(created, created.version_no);
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      const winner = await this.versionByIntent(school, dto.intent_id, digest);
      if (winner) return winner;
      throw new DomainException(
        ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE,
        'Another version was created concurrently; reload',
      );
    }
  }

  async listVersions(
    tenantId: string,
    unitKey: string | null,
    query: TvetCompetencySchoolQueryDto,
    actor: TvetCompetencyActor,
  ) {
    assertTvetCompetencyCapability(
      'tvet.competency.unit_version.read',
      actor.roles,
      undefined,
      actor.granted,
    );
    const school = await resolveTvetCompetencySchool(
      this.prisma,
      tenantId,
      query.organization_id,
      actor,
    );
    const page = query.page ?? 1;
    const limit = Math.min(query.limit ?? 50, 100);
    const where = {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      ...(unitKey ? { unit_key: unitKey } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.competency_unit_versions.findMany({
        where,
        orderBy: [{ unit_key: 'asc' }, { version_no: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
        select: TVET_UNIT_VERSION_SELECT,
      }),
      this.prisma.competency_unit_versions.count({ where }),
    ]);
    const latest = await latestTvetUnitVersions(this.prisma, school, [
      ...new Set(rows.map((r) => r.unit_key)),
    ]);
    return {
      data: rows.map((r) =>
        toTvetUnitVersionView(r, latest.get(r.unit_key) ?? r.version_no),
      ),
      page,
      limit,
      total,
    };
  }

  private async versionByIntent(
    school: TvetCompetencySchool,
    intentId: string,
    digest: string,
  ) {
    const row = await this.prisma.competency_unit_versions.findFirst({
      where: {
        tenant_id: school.tenantId,
        organization_id: school.organizationId,
        intent_id: intentId,
      },
      select: TVET_UNIT_VERSION_SELECT,
    });
    if (!resolveTvetCompetencyReplay(row, digest) || !row) return null;
    const latest = await latestTvetUnitVersions(this.prisma, school, [
      row.unit_key,
    ]);
    return toTvetUnitVersionView(
      row,
      latest.get(row.unit_key) ?? row.version_no,
    );
  }
}
