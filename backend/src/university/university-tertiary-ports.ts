import { ForbiddenException, Logger } from '@nestjs/common';
import type { InstitutionModelTertiaryCapability } from '../common/capabilities/institution-model-tertiary.capabilities';

/**
 * features/feature-62 FR-016..FR-019: the decision sources these operations
 * depend on. Neither the feature spec nor BLUEPRINT.md names where these facts
 * live yet, so every default implementation DENIES (deny by default):
 *
 *  - capability grants          OWNER-GRANT-001 undecided
 *  - academic-structure rules   flat/parented + nesting per institution (open)
 *  - office qualification policy qualification, conflict, continuity (open)
 *  - registration authority     regulator checklist (O-62-5: none exists),
 *                               evidence verification, learner/delegation
 *
 * The integrator or a later feature binds a real source to each token; until
 * then the operations refuse before any write.
 */

export const TERTIARY_CAPABILITY_GRANTS = Symbol('TERTIARY_CAPABILITY_GRANTS');
export const ACADEMIC_STRUCTURE_RULES = Symbol('ACADEMIC_STRUCTURE_RULES');
export const ACADEMIC_OFFICE_POLICY = Symbol('ACADEMIC_OFFICE_POLICY');
export const REGISTRATION_PREPARATION_AUTHORITY = Symbol(
  'REGISTRATION_PREPARATION_AUTHORITY',
);

export const TERTIARY_CAPABILITY_NOT_GRANTED =
  'TERTIARY_CAPABILITY_NOT_GRANTED';

export interface TertiaryCapabilityRequest {
  tenantId: string;
  organizationId: string;
  actorId: string;
  capability: InstitutionModelTertiaryCapability;
  /** From the request's session only (FR-072c); absent means none. */
  secondFactorVerified?: boolean;
  impersonated?: boolean;
}

export interface TertiaryCapabilityGrantSource {
  isGranted(request: TertiaryCapabilityRequest): Promise<boolean>;
}

export class DenyAllTertiaryCapabilityGrants implements TertiaryCapabilityGrantSource {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

const logger = new Logger('TertiaryCapability');

/** Refuses unless the source grants the capability; a source failure refuses. */
export async function requireTertiaryCapability(
  source: TertiaryCapabilityGrantSource,
  request: TertiaryCapabilityRequest,
): Promise<void> {
  let granted = false;
  try {
    granted = await source.isGranted(request);
  } catch {
    granted = false;
  }
  if (granted !== true) {
    logger.warn(
      JSON.stringify({
        event: 'capability_denied',
        capability: request.capability,
      }),
    );
    throw new ForbiddenException(TERTIARY_CAPABILITY_NOT_GRANTED);
  }
}

/** The institution's academic-structure rule version for one leaf. */
export interface AcademicStructureRule {
  model: 'flat' | 'parented';
  allowDepartmentNesting: boolean;
  ruleRef: string;
}

export interface AcademicStructureRuleSource {
  currentRule(
    tenantId: string,
    organizationId: string,
  ): Promise<AcademicStructureRule | null>;
}

export class NoAcademicStructureRules implements AcademicStructureRuleSource {
  currentRule(): Promise<AcademicStructureRule | null> {
    return Promise.resolve(null);
  }
}

export type AcademicOfficeCode =
  'DEAN' | 'ASSOCIATE_DEAN' | 'DEPARTMENT_CHAIR' | 'DEPUTY_DEPARTMENT_CHAIR';

export interface AcademicOfficePolicyRequest {
  tenantId: string;
  organizationId: string;
  officeCode: AcademicOfficeCode;
  staffId: string;
  unitKind: 'faculty' | 'department';
  unitStableId: string;
}

/** Selected qualification, conflict and continuity policy outcome. */
export interface AcademicOfficePolicyVerdict {
  qualified: boolean;
  conflictFree: boolean;
  policyRef: string;
}

export interface AcademicOfficePolicySource {
  evaluate(
    request: AcademicOfficePolicyRequest,
  ): Promise<AcademicOfficePolicyVerdict | null>;
}

export class NoAcademicOfficePolicy implements AcademicOfficePolicySource {
  evaluate(): Promise<AcademicOfficePolicyVerdict | null> {
    return Promise.resolve(null);
  }
}

export interface RegulatorChecklistItem {
  itemKey: string;
  label: string;
  evidenceKind: 'qualification' | 'placement' | 'identity' | 'other';
  requiresVerified: boolean;
}

export interface RegulatorChecklist {
  checklistVersionRef: string;
  items: RegulatorChecklistItem[];
}

export type EvidenceVerificationState =
  'verified' | 'pending' | 'expired' | 'disputed' | 'unverified';

export interface EvidenceVerification {
  state: EvidenceVerificationState;
  sourceRef: string | null;
  verifiedAt: Date | null;
  expiresAt: Date | null;
}

export interface RegistrationPreparationAuthority {
  /** The exact effective checklist for regulator + jurisdiction + route. */
  checklist(
    regulatorRef: string,
    jurisdictionCode: string,
    routeRef: string,
  ): Promise<RegulatorChecklist | null>;
  /** Who the actor is for this learner: the learner, a delegate, or nobody. */
  preparerKind(
    tenantId: string,
    organizationId: string,
    actorId: string,
    learnerStudentId: string,
  ): Promise<{
    kind: 'learner' | 'delegated_advisor';
    delegationRef: string | null;
  } | null>;
  /** Current verification of an institution-held evidence record. */
  verify(
    tenantId: string,
    organizationId: string,
    learnerStudentId: string,
    evidenceRef: string,
  ): Promise<EvidenceVerification>;
}

export class NoRegistrationPreparationAuthority implements RegistrationPreparationAuthority {
  checklist(): Promise<RegulatorChecklist | null> {
    return Promise.resolve(null);
  }
  preparerKind(): Promise<null> {
    return Promise.resolve(null);
  }
  verify(): Promise<EvidenceVerification> {
    return Promise.resolve({
      state: 'unverified',
      sourceRef: null,
      verifiedAt: null,
      expiresAt: null,
    });
  }
}
