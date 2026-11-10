/**
 * BPB-RESEARCH-SUPERVISION FR-022 - relationship-based research access.
 *
 * Pure verdicts. Every read or write must match the resource's tenant and leaf
 * organization (ADR-006) and then a RELATIONSHIP to the project for the
 * requested purpose. Role labels and rank are not inputs here, so they cannot
 * grant access. Faculty and department are resource attributes: a chair or dean
 * reaches a project only through an effective appointment whose faculty or
 * department equals the resource attribute; that is a resource predicate inside
 * the leaf, never a nested authorization scope (ADR-006 decision 9).
 *
 * A project outside the actor's tenant, school or relationship answers NOT_FOUND
 * so existence is never leaked (cross-tenant and cross-department requests).
 *
 * Spec: features/feature-77-research-supervision.md FR-022, Data Ownership &
 * Isolation (Relationship authority, Purpose partition, Cross-tenant access).
 */

export const RESEARCH_RELATIONSHIP_KINDS = [
  'student_self',
  'supervisor_assigned',
  'examiner_appointed',
  'panel_under_review',
  'registrar_scope',
  'board_scope',
  'appointment_faculty',
  'appointment_department',
] as const;
export type ResearchRelationshipKind =
  (typeof RESEARCH_RELATIONSHIP_KINDS)[number];

/** Purposes are separate grants (purpose partition); there is no ambient inheritance. */
export const RESEARCH_PURPOSES = [
  'proposal_review',
  'supervision',
  'draft_access',
  'participant_data',
  'examination',
  'result',
  'publication',
] as const;
export type ResearchPurpose = (typeof RESEARCH_PURPOSES)[number];

export interface ResearchResourceScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly projectId: string;
  readonly facultyId: string | null;
  readonly departmentId: string | null;
}

export interface ResearchRelationship {
  readonly kind: ResearchRelationshipKind;
  readonly projectId: string | null;
  readonly purpose: ResearchPurpose;
  readonly active: boolean;
  /** Set on appointment_faculty / appointment_department only. */
  readonly attributeId?: string;
}

export interface ResearchActorScope {
  readonly tenantId: string;
  readonly organizationId: string;
  readonly relationships: readonly ResearchRelationship[];
}

export type ResearchAccessVerdict =
  | { readonly allowed: true; readonly relationship: ResearchRelationshipKind }
  | {
      readonly allowed: false;
      readonly status: 403 | 404;
      readonly code: string;
    };

const DENIED_AS_MISSING: ResearchAccessVerdict = {
  allowed: false,
  status: 404,
  code: 'NOT_FOUND',
};

function appointmentMatches(
  relationship: ResearchRelationship,
  resource: ResearchResourceScope,
): boolean {
  if (relationship.kind === 'appointment_faculty') {
    return (
      resource.facultyId !== null &&
      relationship.attributeId === resource.facultyId
    );
  }
  if (relationship.kind === 'appointment_department') {
    return (
      resource.departmentId !== null &&
      relationship.attributeId === resource.departmentId
    );
  }
  return true;
}

/**
 * Decides whether an actor may act on one research project for one purpose.
 * Tenant or organization mismatch is NOT_FOUND. A missing or inactive
 * relationship, a different purpose or a different project is a 403 with the
 * stable code AUTHORITY_MISSING, never a grant from role rank.
 */
export function evaluateResearchAccess(
  resource: ResearchResourceScope,
  actor: ResearchActorScope,
  purpose: ResearchPurpose,
): ResearchAccessVerdict {
  if (actor.tenantId !== resource.tenantId) return DENIED_AS_MISSING;
  if (actor.organizationId !== resource.organizationId)
    return DENIED_AS_MISSING;
  const match = actor.relationships.find(
    (relationship) =>
      relationship.active &&
      relationship.purpose === purpose &&
      (relationship.projectId === null ||
        relationship.projectId === resource.projectId) &&
      appointmentMatches(relationship, resource),
  );
  if (!match) return { allowed: false, status: 403, code: 'AUTHORITY_MISSING' };
  return { allowed: true, relationship: match.kind };
}
