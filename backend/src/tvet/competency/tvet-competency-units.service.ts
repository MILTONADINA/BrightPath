import { Injectable, NotFoundException } from '@nestjs/common';
import { assertTvetCompetencyCapability } from '../../common/capabilities/tvet-competency.capabilities';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  TvetCompetencyCreateProgrammeReferenceDto,
  TvetCompetencyCreateUnitVersionDto,
  TvetCompetencySchoolQueryDto,
} from '../dto/tvet-competency-versions.dto';
import { writeTvetCompetencyAudit } from './tvet-competency-audit.helper';
import { resolveTvetCompetencyReplay, tvetCompetencyRequestDigest } from './tvet-competency-intent';
import {
  isTvetCompetencyUniqueViolation,
  requireTvetCompetencyStaff,
  resolveTvetCompetencySchool,
  tvetCompetencyJson,
  type TvetCompetencyActor,
  type TvetCompetencySchool,
} from './tvet-competency-scope';
import { assertTvetProgrammeReference, planTvetUnitVersion } from './tvet-competency-unit-version';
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

  async createVersion(tenantId: string, unitKey: string, dto: TvetCompetencyCreateUnitVersionDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.unit_version.create', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('unit_version.create', { unit_key: unitKey }, dto);
    const replay = await this.versionByIntent(school, dto.intent_id, digest);
    if (replay) return replay;
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    const { rule, organizationId } = await loadTvetRuleForUnit(this.prisma, school, dto.rule_version_id);
    const latest = await this.prisma.competency_unit_versions.findFirst({
      where: { tenant_id: tenantId, organization_id: school.organizationId, unit_key: unitKey },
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
      const created = await this.prisma.$transaction(async (tx) => {
        const row = await tx.competency_unit_versions.create({
          data: {
            tenant_id: tenantId,
            organization_id: school.organizationId,
            unit_key: unitKey,
            version_no: plan.versionNo,
            state: 'draft',
            learning_outcomes: tvetCompetencyJson(draft.learningOutcomes),
            required_evidence: tvetCompetencyJson(draft.requiredEvidence),
            components: tvetCompetencyJson(draft.components),
            ...(draft.hours ? { hours: tvetCompetencyJson(draft.hours) } : {}),
            provenance: tvetCompetencyJson(draft.provenance),
            rule_version_id: rule.id,
            base_version: draft.baseVersion,
            supersedes: plan.supersedes,
            created_by: staffId,
            intent_id: dto.intent_id,
            request_digest: digest,
          },
          select: TVET_UNIT_VERSION_SELECT,
        });
        await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.unit_version.create', 'competency_unit_versions', row.id, {
          unit_key: unitKey,
          version_no: row.version_no,
          rule_version_id: rule.id,
          supersedes: plan.supersedes,
        });
        return row;
      });
      return toTvetUnitVersionView(created, created.version_no);
    } catch (error) {
      if (!isTvetCompetencyUniqueViolation(error)) throw error;
      const winner = await this.versionByIntent(school, dto.intent_id, digest);
      if (winner) return winner;
      throw new DomainException(ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE, 'Another version was created concurrently; reload');
    }
  }

  async listVersions(tenantId: string, unitKey: string | null, query: TvetCompetencySchoolQueryDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.unit_version.read', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, query.organization_id, actor);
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
    const latest = await latestTvetUnitVersions(this.prisma, school, [...new Set(rows.map((r) => r.unit_key))]);
    return {
      data: rows.map((r) => toTvetUnitVersionView(r, latest.get(r.unit_key) ?? r.version_no)),
      page,
      limit,
      total,
    };
  }

  async createProgrammeReference(tenantId: string, programId: string, dto: TvetCompetencyCreateProgrammeReferenceDto, actor: TvetCompetencyActor) {
    assertTvetCompetencyCapability('tvet.competency.programme_reference.create', actor.roles);
    const school = await resolveTvetCompetencySchool(this.prisma, tenantId, dto.organization_id, actor);
    const digest = tvetCompetencyRequestDigest('programme_reference.create', { program_id: programId }, dto);
    const select = { id: true, program_id: true, unit_version_id: true, unit_key: true, created_at: true, request_digest: true };
    const prior = await this.prisma.programme_unit_references.findFirst({
      where: { tenant_id: tenantId, organization_id: school.organizationId, intent_id: dto.intent_id },
      select,
    });
    if (resolveTvetCompetencyReplay(prior, digest)) return prior;
    const [unit, program] = await Promise.all([
      this.prisma.competency_unit_versions.findFirst({
        where: { id: dto.unit_version_id, tenant_id: tenantId, organization_id: school.organizationId },
        select: { id: true, unit_key: true, organization_id: true },
      }),
      this.prisma.programs.findFirst({ where: { id: programId, tenant_id: tenantId }, select: { organization_id: true } }),
    ]);
    if (!unit || !program) throw new NotFoundException('Not found');
    assertTvetProgrammeReference({ organizationId: unit.organization_id }, { organizationId: program.organization_id });
    const staffId = await requireTvetCompetencyStaff(this.prisma, school, actor.userId);
    return this.prisma.$transaction(async (tx) => {
      const row = await tx.programme_unit_references.create({
        data: {
          tenant_id: tenantId,
          organization_id: school.organizationId,
          program_id: programId,
          unit_version_id: unit.id,
          unit_key: unit.unit_key,
          created_by: staffId,
          intent_id: dto.intent_id,
          request_digest: digest,
        },
        select,
      });
      await writeTvetCompetencyAudit(tx, school, actor.userId, 'tvet.competency.programme_reference.create', 'programme_unit_references', row.id, {
        program_id: programId,
        unit_version_id: unit.id,
      });
      return row;
    });
  }

  private async versionByIntent(school: TvetCompetencySchool, intentId: string, digest: string) {
    const row = await this.prisma.competency_unit_versions.findFirst({
      where: { tenant_id: school.tenantId, organization_id: school.organizationId, intent_id: intentId },
      select: TVET_UNIT_VERSION_SELECT,
    });
    if (!resolveTvetCompetencyReplay(row, digest) || !row) return null;
    const latest = await latestTvetUnitVersions(this.prisma, school, [row.unit_key]);
    return toTvetUnitVersionView(row, latest.get(row.unit_key) ?? row.version_no);
  }
}
