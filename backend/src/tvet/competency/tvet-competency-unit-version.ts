import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertTvetDurationRequirements,
  type TvetDurationRequirement,
} from './tvet-competency-hours';
import type { TvetCompetencyRuleVersion } from './tvet-competency-rule';

export interface TvetUnitRequiredEvidence {
  componentKey: string;
  evidenceForms: string[];
}

export interface TvetUnitVersionDraft {
  unitKey: string;
  ruleVersionId: string;
  learningOutcomes: string[];
  components: string[];
  requiredEvidence: TvetUnitRequiredEvidence[];
  hours: TvetDurationRequirement[] | null;
  provenance: { source: string; reference: string } | null;
  baseVersion: number | null;
}

export interface TvetUnitVersionContext {
  organizationId: string;
  rule: TvetCompetencyRuleVersion;
  ruleOrganizationId: string;
  latest: { id: string; versionNo: number } | null;
}

export interface TvetUnitVersionPlan {
  versionNo: number;
  supersedes: string | null;
}

function fail(code: ErrorCode, message: string): never {
  throw new DomainException(code, message);
}

/**
 * FR-014/FR-016: plan one immutable draft version. Provenance is mandatory,
 * the rule must be in the same leaf school, the components and evidence must
 * be compatible with that rule, and the base version must be the latest.
 * Nothing is defaulted: no theory+practical, hours or vocabulary is inserted.
 */
export function planTvetUnitVersion(
  draft: TvetUnitVersionDraft,
  ctx: TvetUnitVersionContext,
): TvetUnitVersionPlan {
  const p = draft.provenance;
  if (!p || p.source.trim() === '' || p.reference.trim() === '') {
    fail(
      ErrorCode.COMPETENCY_UNIT_PROVENANCE_MISSING,
      'Provenance is required',
    );
  }
  if (
    ctx.ruleOrganizationId !== ctx.organizationId ||
    ctx.rule.id !== draft.ruleVersionId
  ) {
    fail(
      ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
      'The rule version belongs to another school',
    );
  }
  const ruleKeys = ctx.rule.composition.components;
  const comps = draft.components;
  const compatible =
    comps.length > 0 &&
    new Set(comps).size === comps.length &&
    comps.length === ruleKeys.length &&
    comps.every((k) => ruleKeys.includes(k));
  if (!compatible) {
    fail(
      ErrorCode.COMPETENCY_UNIT_INCOMPATIBLE,
      'Components must be exactly those the rule composes',
    );
  }
  for (const ev of draft.requiredEvidence) {
    const def = ctx.rule.components.find((c) => c.key === ev.componentKey);
    if (
      !def ||
      !comps.includes(ev.componentKey) ||
      ev.evidenceForms.length === 0 ||
      ev.evidenceForms.some((f) => !def.evidenceForms.includes(f))
    ) {
      fail(
        ErrorCode.COMPETENCY_UNIT_INCOMPATIBLE,
        `Required evidence for ${ev.componentKey} is not permitted by the rule`,
      );
    }
  }
  assertTvetDurationRequirements(draft.hours, comps, ctx.rule.id);
  const latestNo = ctx.latest?.versionNo ?? null;
  if (draft.baseVersion !== latestNo) {
    fail(
      ErrorCode.COMPETENCY_UNIT_VERSION_STALE_BASE,
      'The base version is not the latest version',
    );
  }
  return {
    versionNo: (latestNo ?? 0) + 1,
    supersedes: ctx.latest?.id ?? null,
  };
}

/** Versions are never edited; "superseded" is derived from a later version. */
export function tvetUnitVersionState(
  versionNo: number,
  latestVersionNo: number,
): 'draft' | 'superseded' {
  return versionNo < latestVersionNo ? 'superseded' : 'draft';
}

/**
 * FR-015: a programme references an exact unit version of its own leaf
 * school. Earlier evidence stays bound to the version it was recorded under.
 */
export function assertTvetProgrammeReference(
  unitVersion: { organizationId: string },
  programme: { organizationId: string | null },
): void {
  if (
    programme.organizationId === null ||
    programme.organizationId !== unitVersion.organizationId
  ) {
    fail(
      ErrorCode.COMPETENCY_UNIT_WRONG_SCHOOL_REFERENCE,
      'The unit version belongs to another school',
    );
  }
}

/**
 * FR-015: evidence recorded under one unit version is never re-read under
 * another; a moved learner needs an explicit, recorded transition.
 */
export function assertTvetEvidenceBinding(
  outcomeUnitVersionId: string,
  projectionUnitVersionId: string,
): void {
  if (outcomeUnitVersionId !== projectionUnitVersionId) {
    fail(
      ErrorCode.COMPETENCY_UNIT_VERSION_CONFLICT,
      'Evidence is bound to another unit version',
    );
  }
}
