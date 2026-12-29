import { NotFoundException } from '@nestjs/common';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';
import type { TvetCompetencyCreateUnitVersionDto } from '../dto/tvet-competency-versions.dto';
import { parseTvetCompetencyRule } from './tvet-competency-rule-parse';
import type { TvetCompetencySchool } from './tvet-competency-scope';
import type { TvetUnitVersionDraft } from './tvet-competency-unit-version';
import { tvetUnitVersionState } from './tvet-competency-unit-version';
import { assertCompetencyPublicationCurrent } from './tvet-rule-publication.helper';

export const TVET_UNIT_VERSION_SELECT = {
  id: true,
  organization_id: true,
  unit_key: true,
  version_no: true,
  state: true,
  learning_outcomes: true,
  required_evidence: true,
  components: true,
  hours: true,
  provenance: true,
  rule_version_id: true,
  base_version: true,
  supersedes: true,
  created_at: true,
  request_digest: true,
} as const;

/**
 * Loads the rule by tenant first so a rule of ANOTHER school in the same
 * tenant is reported as a wrong-school reference (422); a rule outside the
 * tenant, or one not approved, is the generic not-found.
 */
export async function loadTvetRuleForUnit(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  ruleVersionId: string,
) {
  const row = await prisma.competency_rule_versions.findFirst({
    where: {
      id: ruleVersionId,
      tenant_id: school.tenantId,
      approved_at: { not: null },
    },
    select: {
      id: true,
      version_no: true,
      definition: true,
      organization_id: true,
      effective_from: true,
      effective_until: true,
    },
  });
  if (!row) throw new NotFoundException('Not found');
  if (row.organization_id !== school.organizationId) {
    throw new DomainException(
      ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
      'The rule version belongs to another school',
    );
  }
  assertCompetencyPublicationCurrent(row);
  return {
    rule: parseTvetCompetencyRule(row.id, row.version_no, row.definition),
    organizationId: row.organization_id,
  };
}

export function toTvetUnitVersionDraft(
  unitKey: string,
  dto: TvetCompetencyCreateUnitVersionDto,
): TvetUnitVersionDraft {
  return {
    unitKey,
    ruleVersionId: dto.rule_version_id,
    learningOutcomes: dto.learning_outcomes,
    components: dto.components,
    requiredEvidence: dto.required_evidence.map((e) => ({
      componentKey: e.component_key,
      evidenceForms: e.evidence_forms,
    })),
    hours:
      dto.hours === undefined || dto.hours === null
        ? null
        : dto.hours.map((h) => ({
            componentKey: h.component_key,
            required: h.required,
            unit: h.unit,
            sourceRuleVersionId: h.source_rule_version_id,
          })),
    provenance: dto.provenance ?? null,
    baseVersion: dto.base_version ?? null,
  };
}

type UnitVersionRow = {
  unit_key: string;
  version_no: number;
  request_digest: string;
} & Record<string, unknown>;

/** Public view: derived state, no internal digest. */
export function toTvetUnitVersionView(
  row: UnitVersionRow,
  latestVersionNo: number,
) {
  const { request_digest: _digest, ...rest } = row;
  void _digest;
  return {
    ...rest,
    state: tvetUnitVersionState(row.version_no, latestVersionNo),
  };
}

/** Latest version number per unit key in one school (bounded by the page). */
export async function latestTvetUnitVersions(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  unitKeys: string[],
): Promise<Map<string, number>> {
  if (unitKeys.length === 0) return new Map();
  const rows = await prisma.competency_unit_versions.groupBy({
    by: ['unit_key'],
    where: {
      tenant_id: school.tenantId,
      organization_id: school.organizationId,
      unit_key: { in: unitKeys },
    },
    _max: { version_no: true },
  });
  return new Map(rows.map((r) => [r.unit_key, r._max.version_no ?? 0]));
}
