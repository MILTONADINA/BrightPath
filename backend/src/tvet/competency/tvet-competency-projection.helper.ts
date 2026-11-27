import { ConflictException } from '@nestjs/common';
import type { PrismaService } from '../../prisma/prisma.service';
import { tvetSecondAssessorAwaited } from './tvet-competency-assessor';
import {
  deriveTvetCompetency,
  type TvetAwaitedEvidence,
  type TvetComponentOutcome,
} from './tvet-competency-derivation';
import type { TvetUnitProjectionRow } from './tvet-competency-progress-summary';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';
import {
  loadTvetCompetencyRule,
  type TvetCompetencySchool,
} from './tvet-competency-scope';

/** A programme snapshot is complete or refused, never silently truncated. */
const PROGRAMME_UNIT_CAP = 500;
const EVIDENCE_CAP = PROGRAMME_UNIT_CAP * 20;

function complete<T>(rows: T[]): T[] {
  if (rows.length > EVIDENCE_CAP) {
    throw new ConflictException(
      'The evidence exceeds the projection snapshot limit',
    );
  }
  return rows;
}

export interface TvetProgrammeProjection {
  rows: TvetUnitProjectionRow[];
  assessorIds: string[];
}

/**
 * Derived, rebuildable projection (never user-writable): for every unit
 * version the programme references, the learner's latest attempt is derived
 * under the rule version the outcomes were recorded with. No attempt is
 * `unassessed`; an opened attempt without outcomes is `pending`.
 */
export async function loadTvetProgrammeProjection(
  prisma: PrismaService,
  school: TvetCompetencySchool,
  studentId: string,
  programId: string,
): Promise<TvetProgrammeProjection> {
  const scope = {
    tenant_id: school.tenantId,
    organization_id: school.organizationId,
  };
  const refs = await prisma.programme_unit_references.findMany({
    where: { ...scope, program_id: programId },
    orderBy: { unit_key: 'asc' },
    take: PROGRAMME_UNIT_CAP + 1,
    select: { unit_version_id: true, unit_key: true },
  });
  if (refs.length > PROGRAMME_UNIT_CAP) {
    throw new ConflictException(
      'The programme exceeds the projection snapshot limit',
    );
  }
  const unitIds = refs.map((r) => r.unit_version_id);
  const units = await prisma.competency_unit_versions.findMany({
    where: { ...scope, id: { in: unitIds } },
    take: PROGRAMME_UNIT_CAP,
    select: { id: true, rule_version_id: true },
  });
  const rules = new Map<string, TvetCompetencyRuleVersion>();
  for (const ruleId of new Set(units.map((u) => u.rule_version_id))) {
    rules.set(ruleId, await loadTvetCompetencyRule(prisma, school, ruleId));
  }
  const attempts = await prisma.competency_attempts.findMany({
    where: {
      ...scope,
      student_id: studentId,
      unit_version_id: { in: unitIds },
    },
    orderBy: [{ unit_version_id: 'asc' }, { attempt_no: 'desc' }],
    distinct: ['unit_version_id'],
    take: PROGRAMME_UNIT_CAP,
    select: { id: true, unit_version_id: true },
  });
  const outcomes = complete(
    await prisma.competency_component_outcomes.findMany({
      where: { ...scope, attempt_id: { in: attempts.map((a) => a.id) } },
      take: EVIDENCE_CAP + 1,
      select: {
        id: true,
        attempt_id: true,
        component_key: true,
        value: true,
        assessor_staff_id: true,
        rule_version_id: true,
      },
    }),
  );
  const invalid = new Set(
    complete(
      await prisma.competency_outcome_invalidations.findMany({
        where: { ...scope, outcome_id: { in: outcomes.map((o) => o.id) } },
        take: EVIDENCE_CAP + 1,
        select: { outcome_id: true },
      }),
    ).map((i) => i.outcome_id),
  );
  const rows = refs.map((ref) => {
    const unit = units.find((u) => u.id === ref.unit_version_id);
    const rule = unit ? rules.get(unit.rule_version_id) : undefined;
    if (!unit || !rule)
      throw new ConflictException('A referenced unit version is unavailable');
    const attempt = attempts.find((a) => a.unit_version_id === unit.id);
    const recorded: TvetComponentOutcome[] = outcomes
      .filter((o) => attempt && o.attempt_id === attempt.id)
      .map((o) => ({
        id: o.id,
        componentKey: o.component_key,
        value: o.value,
        assessorId: o.assessor_staff_id,
        ruleVersionId: o.rule_version_id,
        invalidated: invalid.has(o.id),
      }));
    const awaited: TvetAwaitedEvidence = attempt
      ? Object.fromEntries(
          rule.composition.components.map((k) => [k, 'pending' as const]),
        )
      : {};
    for (const o of recorded) delete awaited[o.componentKey];
    if (attempt)
      Object.assign(awaited, tvetSecondAssessorAwaited(rule, recorded));
    return {
      unitKey: ref.unit_key,
      unitVersionId: unit.id,
      derivation: deriveTvetCompetency(rule, recorded, awaited),
    };
  });
  return {
    rows,
    assessorIds: [...new Set(outcomes.map((o) => o.assessor_staff_id))],
  };
}
