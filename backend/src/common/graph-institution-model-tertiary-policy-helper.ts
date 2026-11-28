/**
 * BPB-INSTITUTION-MODEL D2 - tertiary structure, appointment and
 * registration-preparation verdicts.
 *
 * Pure functions with NO I/O. They restate, as falsifiable verdicts, the rules
 * the university services apply after their tenant + leaf + resource
 * predicated reads (university-faculty-versions.service.ts,
 * university-department-structure.helper.ts,
 * university-appointment-rules.helper.ts, university-office-fact.helper.ts,
 * university-registration-readiness.helper.ts). Every verdict is DENY BY
 * DEFAULT, carries `authorityEffect: 'none'` where a fact could be mistaken
 * for authority, and never claims regulator submission, eligibility,
 * registration or a licence.
 *
 * Spec: features/feature-62-institution-model.md FR-016
 * (BP-TERTIARY-FACULTY-VERSION), FR-017 (BP-TERTIARY-DEPARTMENT-VERSION),
 * FR-018 (BP-TERTIARY-UNIT-APPOINT), FR-019
 * (BP-PROFESSIONAL-REGISTRATION-PREPARE); US-62.7, US-62.8.
 */
import { PREPARATION_ONLY_LABEL } from '../university/dto/university-professional-registration.dto';

// ----------------------------- FR-016 faculty draft versions (FACULTY)

export interface StructureDraftFacts {
  readonly tenantId: string;
  /** The single operational leaf the request is scoped to. */
  readonly scopeOrganizationId: string;
  /** False for a group root or any non-leaf organization. */
  readonly scopeIsOperationalLeaf: boolean;
  /** The stable unit identity as stored, or null when not found. */
  readonly unit: {
    readonly tenantId: string;
    readonly organizationId: string;
  } | null;
  /** A prior version stored under the same intent id, or null. */
  readonly priorIntent: {
    readonly digest: string;
    readonly versionId: string;
    readonly versionNo: number;
  } | null;
  readonly requestDigest: string;
  /** The base the editor read; null when creating the first version. */
  readonly baseVersionId: string | null;
  /** Current head of the chain inside the serialized transaction. */
  readonly head: { readonly id: string; readonly versionNo: number } | null;
}

export type StructureDraftRefusal =
  | 'group_root_scope'
  | 'unit_not_in_leaf'
  | 'intent_conflict'
  | 'version_conflict';

export interface StructureDraftVerdict {
  readonly allowed: boolean;
  readonly refusal: StructureDraftRefusal | null;
  readonly action: 'replay' | 'create' | null;
  readonly versionNo: number | null;
  readonly supersedesId: string | null;
  /** A draft is never published by creation; publication is separate. */
  readonly publicationState: 'draft';
  /** A version (or rename) grants nothing and rewrites no published reference. */
  readonly authorityEffect: 'none';
  readonly rewritesPublishedReferences: false;
}

export function evaluateStructureDraft(
  facts: StructureDraftFacts,
): StructureDraftVerdict {
  const verdict = (
    refusal: StructureDraftRefusal | null,
    action: 'replay' | 'create' | null,
    versionNo: number | null = null,
    supersedesId: string | null = null,
  ): StructureDraftVerdict => ({
    allowed: refusal === null,
    refusal,
    action,
    versionNo,
    supersedesId,
    publicationState: 'draft',
    authorityEffect: 'none',
    rewritesPublishedReferences: false,
  });
  if (!facts.scopeIsOperationalLeaf) return verdict('group_root_scope', null);
  const unit = facts.unit;
  if (
    !unit ||
    unit.tenantId !== facts.tenantId ||
    unit.organizationId !== facts.scopeOrganizationId
  ) {
    return verdict('unit_not_in_leaf', null);
  }
  if (facts.priorIntent) {
    return facts.priorIntent.digest === facts.requestDigest
      ? verdict(null, 'replay', facts.priorIntent.versionNo)
      : verdict('intent_conflict', null);
  }
  if ((facts.head?.id ?? null) !== facts.baseVersionId) {
    return verdict('version_conflict', null);
  }
  return verdict(
    null,
    'create',
    (facts.head?.versionNo ?? 0) + 1,
    facts.head?.id ?? null,
  );
}

export type PublicationRefusal =
  'version_not_found' | 'superseded_by_newer_version';

export interface PublicationVerdict {
  readonly allowed: boolean;
  readonly refusal: PublicationRefusal | null;
  /** True when the version is already published (idempotent replay). */
  readonly alreadyPublished: boolean;
}

/** Publication is its own transition: only the current head draft publishes. */
export function evaluateStructurePublication(
  version: {
    readonly id: string;
    readonly publicationState: 'draft' | 'published';
  } | null,
  headId: string | null,
): PublicationVerdict {
  if (!version)
    return {
      allowed: false,
      refusal: 'version_not_found',
      alreadyPublished: false,
    };
  if (version.publicationState === 'published') {
    return { allowed: true, refusal: null, alreadyPublished: true };
  }
  if (headId !== version.id) {
    return {
      allowed: false,
      refusal: 'superseded_by_newer_version',
      alreadyPublished: false,
    };
  }
  return { allowed: true, refusal: null, alreadyPublished: false };
}

// ------------------------- FR-017 department structure (DEPARTMENT)

export interface DepartmentStructureFacts {
  readonly rule: {
    readonly model: 'flat' | 'parented';
    readonly allowDepartmentNesting: boolean;
    readonly ruleRef: string;
  } | null;
  readonly departmentStableId: string;
  /** Requested faculty version, as found in THIS leaf (null = not found). */
  readonly faculty: {
    readonly requested: boolean;
    readonly foundInLeaf: boolean;
    readonly isCurrentPublished: boolean;
  };
  /** Requested parent department version, as found in THIS leaf. */
  readonly parent: {
    readonly requested: boolean;
    readonly foundInLeaf: boolean;
    readonly stableId: string | null;
    readonly isCurrentPublished: boolean;
    /** Stable ids of the parent's ancestors, nearest first. */
    readonly ancestorStableIds: readonly string[];
  };
}

export type DepartmentStructureRefusal =
  | 'structure_rule_missing'
  | 'faculty_required'
  | 'cross_school_parent'
  | 'stale_parent'
  | 'nesting_not_allowed'
  | 'cycle';

export interface DepartmentStructureVerdict {
  readonly allowed: boolean;
  readonly refusal: DepartmentStructureRefusal | null;
  readonly structureModel: 'flat' | 'parented' | null;
  /** A department title creates no authority. */
  readonly authorityEffect: 'none';
}

/** Mirrors assertDepartmentStructure; every refusal happens before commit. */
export function evaluateDepartmentStructure(
  facts: DepartmentStructureFacts,
): DepartmentStructureVerdict {
  const rule = facts.rule;
  const verdict = (
    refusal: DepartmentStructureRefusal | null,
  ): DepartmentStructureVerdict => ({
    allowed: refusal === null,
    refusal,
    structureModel: rule?.model ?? null,
    authorityEffect: 'none',
  });
  if (!rule) return verdict('structure_rule_missing');
  if (rule.model === 'parented' && !facts.faculty.requested)
    return verdict('faculty_required');
  if (facts.faculty.requested) {
    if (!facts.faculty.foundInLeaf) return verdict('cross_school_parent');
    if (!facts.faculty.isCurrentPublished) return verdict('stale_parent');
  }
  const parent = facts.parent;
  if (!parent.requested) return verdict(null);
  if (!rule.allowDepartmentNesting) return verdict('nesting_not_allowed');
  if (!parent.foundInLeaf) return verdict('cross_school_parent');
  if (
    parent.stableId === facts.departmentStableId ||
    parent.ancestorStableIds.includes(facts.departmentStableId)
  ) {
    return verdict('cycle');
  }
  if (!parent.isCurrentPublished) return verdict('stale_parent');
  return verdict(null);
}

export interface PinnedReference {
  readonly kind: 'programme' | 'appointment';
  readonly pinnedVersionId: string;
}

export interface ReferenceRewriteVerdict {
  readonly allowed: boolean;
  readonly refusal: 'historical_reference_immutable' | null;
}

/**
 * A move or rename is a NEW linked version. A historical programme or
 * appointment reference keeps the version it pinned; repointing it is refused.
 */
export function evaluateReferenceRewrite(
  reference: PinnedReference,
  proposedVersionId: string,
): ReferenceRewriteVerdict {
  return reference.pinnedVersionId === proposedVersionId
    ? { allowed: true, refusal: null }
    : { allowed: false, refusal: 'historical_reference_immutable' };
}

// --------------------------- FR-018 office appointments (UNIT-APPOINT)

/** Office -> unit kind. Mirrors OFFICE_UNIT in university-appointment-rules.helper.ts. */
export const OFFICE_UNIT_KIND: Readonly<
  Record<string, 'faculty' | 'department'>
> = Object.freeze({
  DEAN: 'faculty',
  ASSOCIATE_DEAN: 'faculty',
  DEPARTMENT_CHAIR: 'department',
  DEPUTY_DEPARTMENT_CHAIR: 'department',
});

export interface AppointmentFacts {
  readonly officeCode: string;
  readonly unitKind: 'faculty' | 'department';
  readonly interval: { readonly from: Date; readonly to: Date | null };
  /** The exact unit version as found in THIS leaf, or null. */
  readonly unit: {
    readonly published: boolean;
    readonly isCurrentHead: boolean;
  } | null;
  readonly staffInLeaf: boolean;
  /** The staff-to-leaf assignment current at interval.from, or null. */
  readonly assignment: {
    readonly effectiveFrom: Date;
    readonly effectiveTo: Date | null;
  } | null;
  /** Selected qualification and conflict policy verdict; null = none selected. */
  readonly policy: {
    readonly qualified: boolean;
    readonly conflictFree: boolean;
  } | null;
  /** Open, un-superseded holders of the same seat (unit + office). */
  readonly currentHolders: ReadonlyArray<{
    readonly id: string;
    readonly stableId: string;
    readonly versionNo: number;
  }>;
  readonly supersedesId: string | null;
}

export type AppointmentRefusal =
  | 'office_unit_mismatch'
  | 'interval_invalid'
  | 'unit_not_found'
  | 'unit_not_current'
  | 'staff_not_in_leaf'
  | 'assignment_invalid'
  | 'qualification_missing'
  | 'office_conflict'
  | 'version_conflict';

export interface AppointmentVerdict {
  readonly allowed: boolean;
  readonly refusal: AppointmentRefusal | null;
  readonly chain: {
    readonly stableId: string | null;
    readonly versionNo: number;
    readonly supersedesId: string | null;
  } | null;
  /** An appointment creates or changes no grant. */
  readonly authorityEffect: 'none';
}

export function evaluateAppointment(
  facts: AppointmentFacts,
): AppointmentVerdict {
  const deny = (refusal: AppointmentRefusal): AppointmentVerdict => ({
    allowed: false,
    refusal,
    chain: null,
    authorityEffect: 'none',
  });
  const { from, to } = facts.interval;
  if (OFFICE_UNIT_KIND[facts.officeCode] !== facts.unitKind)
    return deny('office_unit_mismatch');
  if (to && to.getTime() <= from.getTime()) return deny('interval_invalid');
  if (!facts.unit) return deny('unit_not_found');
  if (!facts.unit.published || !facts.unit.isCurrentHead)
    return deny('unit_not_current');
  if (!facts.staffInLeaf) return deny('staff_not_in_leaf');
  const a = facts.assignment;
  const startsCovered =
    a !== null && a.effectiveFrom.getTime() <= from.getTime();
  const endCovered =
    a !== null &&
    (a.effectiveTo === null ||
      (to !== null && to.getTime() <= a.effectiveTo.getTime()));
  if (!startsCovered || !endCovered) return deny('assignment_invalid');
  if (!facts.policy || !facts.policy.qualified)
    return deny('qualification_missing');
  if (!facts.policy.conflictFree) return deny('office_conflict');
  if (!facts.supersedesId) {
    if (facts.currentHolders.length > 0) return deny('office_conflict');
    return {
      allowed: true,
      refusal: null,
      chain: { stableId: null, versionNo: 1, supersedesId: null },
      authorityEffect: 'none',
    };
  }
  const base = facts.currentHolders.find((h) => h.id === facts.supersedesId);
  if (!base) return deny('version_conflict');
  return {
    allowed: true,
    refusal: null,
    chain: {
      stableId: base.stableId,
      versionNo: base.versionNo + 1,
      supersedesId: base.id,
    },
    authorityEffect: 'none',
  };
}

export interface OfficeDependentActionFacts {
  /** The latest appointment row for staff + office + unit, or null. */
  readonly appointment: {
    readonly endedAt: Date | null;
    readonly effectiveFrom: Date;
    readonly effectiveTo: Date | null;
    readonly superseded: boolean;
  } | null;
  /** The appointment's underlying staff-to-leaf assignment is still current. */
  readonly assignmentCurrent: boolean;
  /** The SEPARATELY issued capability grant for the exact action. */
  readonly operationGranted: boolean;
  readonly at: Date;
}

export interface OfficeDependentActionVerdict {
  readonly allowed: boolean;
  readonly refusal: 'office_not_held' | 'grant_missing' | null;
}

/**
 * Rechecked on every request at the protected boundary: the office fact AND
 * its interval AND the separate grant. Stale grant data never revives an ended
 * office, and an office alone never authorizes the action.
 */
export function evaluateOfficeDependentAction(
  facts: OfficeDependentActionFacts,
): OfficeDependentActionVerdict {
  const a = facts.appointment;
  const at = facts.at.getTime();
  const held =
    a !== null &&
    a.endedAt === null &&
    !a.superseded &&
    a.effectiveFrom.getTime() <= at &&
    (a.effectiveTo === null || a.effectiveTo.getTime() > at) &&
    facts.assignmentCurrent;
  if (!held) return { allowed: false, refusal: 'office_not_held' };
  if (!facts.operationGranted)
    return { allowed: false, refusal: 'grant_missing' };
  return { allowed: true, refusal: null };
}

// ------------ FR-019 registration preparation (PROFESSIONAL-REGISTRATION)

export type RegistrationEvidenceState =
  'verified' | 'pending' | 'expired' | 'disputed' | 'unverified';

export interface RegistrationItemFacts {
  readonly itemKey: string;
  readonly requiresVerified: boolean;
  readonly evidence: {
    readonly learnerId: string;
    /**
     * Only an institution record can be verified; uploads and dates cannot.
     * Known values: institution_record, uploaded_certificate, elapsed_dates.
     */
    readonly source: string;
    readonly state: RegistrationEvidenceState;
    readonly expiresAt: Date | null;
  } | null;
}

export interface RegistrationReadinessFacts {
  /** The profile row; production keeps it disabled (O-62-5). */
  readonly enabled: boolean;
  readonly preparer: {
    readonly kind: 'learner' | 'delegated_advisor';
    readonly delegationCurrent: boolean;
  } | null;
  readonly caseRow: {
    readonly learnerId: string;
    readonly organizationId: string;
    readonly regulatorRef: string;
    readonly jurisdictionCode: string;
    readonly routeRef: string;
    readonly checklistVersionRef: string;
    /** Known values: open, stale. */
    readonly state: string;
  };
  readonly request: {
    readonly learnerId: string;
    readonly organizationId: string;
    readonly regulatorRef: string;
    readonly jurisdictionCode: string;
    readonly routeRef: string;
  };
  /** Effective checklist for the case's regulator/jurisdiction/route now. */
  readonly currentChecklistVersionRef: string | null;
  /** Evidence changed between the read and the readiness commit. */
  readonly evidenceChangedBeforeCommit: boolean;
  readonly items: readonly RegistrationItemFacts[];
  readonly at: Date;
}

export type RegistrationReadinessRefusal =
  | 'operation_disabled'
  | 'preparer_not_current'
  | 'learner_or_school_substituted'
  | 'regulator_route_mismatch'
  | 'checklist_missing'
  | 'checklist_stale'
  | 'evidence_changed_before_commit'
  | 'case_stale'
  | 'foreign_learner_evidence';

export interface RegistrationReadinessVerdict {
  readonly allowed: boolean;
  readonly refusal: RegistrationReadinessRefusal | null;
  readonly label: typeof PREPARATION_ONLY_LABEL;
  readonly preparationReady: boolean;
  readonly checklistVersionRef: string;
  readonly items: ReadonlyArray<{
    readonly itemKey: string;
    readonly state: RegistrationEvidenceState | 'missing';
    readonly satisfied: boolean;
  }>;
  /** Never true: preparation is not submission, eligibility or a licence. */
  readonly submittedToRegulator: false;
  readonly eligibilityEstablished: false;
  readonly registrationEstablished: false;
  readonly licenceVerified: false;
}

function itemState(
  item: RegistrationItemFacts,
  at: Date,
): RegistrationEvidenceState | 'missing' {
  const e = item.evidence;
  if (!e) return 'missing';
  if (e.source !== 'institution_record' && e.state === 'verified')
    return 'unverified';
  if (
    e.state === 'verified' &&
    e.expiresAt &&
    e.expiresAt.getTime() <= at.getTime()
  ) {
    return 'expired';
  }
  return e.state;
}

function itemSatisfied(
  state: RegistrationEvidenceState | 'missing',
  requiresVerified: boolean,
) {
  if (requiresVerified) return state === 'verified';
  return state !== 'missing' && state !== 'disputed' && state !== 'expired';
}

/** Labelled preparation-readiness only; every substitution refuses. */
export function evaluateRegistrationReadiness(
  facts: RegistrationReadinessFacts,
): RegistrationReadinessVerdict {
  const items = facts.items.map((item) => {
    const state = itemState(item, facts.at);
    return {
      itemKey: item.itemKey,
      state,
      satisfied: itemSatisfied(state, item.requiresVerified),
    };
  });
  const base = {
    label: PREPARATION_ONLY_LABEL as typeof PREPARATION_ONLY_LABEL,
    checklistVersionRef: facts.caseRow.checklistVersionRef,
    items,
    submittedToRegulator: false as const,
    eligibilityEstablished: false as const,
    registrationEstablished: false as const,
    licenceVerified: false as const,
  };
  const deny = (
    refusal: RegistrationReadinessRefusal,
  ): RegistrationReadinessVerdict => ({
    ...base,
    allowed: false,
    refusal,
    preparationReady: false,
  });
  const { caseRow, request } = facts;
  if (!facts.enabled) return deny('operation_disabled');
  if (
    !facts.preparer ||
    (facts.preparer.kind === 'delegated_advisor' &&
      !facts.preparer.delegationCurrent)
  ) {
    return deny('preparer_not_current');
  }
  if (
    caseRow.learnerId !== request.learnerId ||
    caseRow.organizationId !== request.organizationId
  ) {
    return deny('learner_or_school_substituted');
  }
  if (
    caseRow.regulatorRef !== request.regulatorRef ||
    caseRow.jurisdictionCode !== request.jurisdictionCode ||
    caseRow.routeRef !== request.routeRef
  ) {
    return deny('regulator_route_mismatch');
  }
  if (!facts.currentChecklistVersionRef) return deny('checklist_missing');
  if (facts.currentChecklistVersionRef !== caseRow.checklistVersionRef) {
    return deny('checklist_stale');
  }
  if (caseRow.state !== 'open') return deny('case_stale');
  if (facts.evidenceChangedBeforeCommit)
    return deny('evidence_changed_before_commit');
  if (
    facts.items.some(
      (i) => i.evidence && i.evidence.learnerId !== caseRow.learnerId,
    )
  ) {
    return deny('foreign_learner_evidence');
  }
  return {
    ...base,
    allowed: true,
    refusal: null,
    preparationReady: items.every((i) => i.satisfied),
  };
}
