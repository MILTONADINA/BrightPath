import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  type ActorOrganizationScope,
  assertScopeCoversOrganization,
} from '../common/organization-scope.helper';
import { workflowContentDigest } from '../common/workflow-contract/workflow-contract.digest';
import { PrismaService } from '../prisma/prisma.service';
import type { WorkflowAdmissionViewDto } from './dto/workflow-outcome-admission.dto';
import {
  WORKFLOW_ELEMENT_KINDS,
  type WorkflowOutcomeDeclaration,
  type WorkflowUnapprovedElement,
} from './workflow-outcome-admission.helper';

/** Feature label and the applied migration the admission record depends on. */
export const WORKFLOW_ADMISSION_FEATURE = 'Workflow outcome admission';
export const WORKFLOW_ADMISSION_MIGRATION =
  '20261110175942_workflow_outcome_admissions.sql';

export const ADMISSION_SELECT = {
  id: true,
  organization_id: true,
  request_digest: true,
  subject_kind: true,
  declaration_id: true,
  owning_requirement_id: true,
  verdict: true,
  missing_owning_row: true,
  unapproved_elements: true,
  reachable: true,
  reachability_reason: true,
  contract_version: true,
  contract_digest: true,
  created_at: true,
} as const;

export interface AdmissionRow {
  id: string;
  organization_id: string;
  request_digest: string;
  subject_kind: string;
  declaration_id: string;
  owning_requirement_id: string | null;
  verdict: string;
  missing_owning_row: boolean;
  unapproved_elements: Prisma.JsonValue;
  reachable: boolean;
  reachability_reason: string;
  contract_version: string;
  contract_digest: string;
  created_at: Date;
}

/** Stored elements are read back through the closed kind list; anything else is dropped. */
export function parseUnapprovedElements(
  value: Prisma.JsonValue,
): WorkflowUnapprovedElement[] {
  if (!Array.isArray(value)) return [];
  const elements: WorkflowUnapprovedElement[] = [];
  for (const item of value) {
    if (item === null || typeof item !== 'object' || Array.isArray(item)) {
      continue;
    }
    const { kind, name } = item;
    const known = WORKFLOW_ELEMENT_KINDS.find(
      (candidate) => candidate === kind,
    );
    if (known !== undefined && typeof name === 'string') {
      elements.push({ kind: known, name });
    }
  }
  return elements;
}

export function toAdmissionView(row: AdmissionRow): WorkflowAdmissionViewDto {
  return {
    id: row.id,
    organization_id: row.organization_id,
    subject_kind: row.subject_kind,
    declaration_id: row.declaration_id,
    owning_requirement_id: row.owning_requirement_id,
    verdict: row.verdict,
    missing_owning_row: row.missing_owning_row,
    unapproved_elements: parseUnapprovedElements(row.unapproved_elements),
    // The record can never be reachable (database CHECK); nothing is enabled.
    reachable: false,
    reachability_reason: row.reachability_reason,
    enabled_in_profiles: [],
    signed_decision: 'absent',
    contract_version: row.contract_version,
    contract_digest: row.contract_digest,
    created_at: row.created_at.toISOString(),
  };
}

const cleaned = (names: readonly string[]): string[] =>
  [...new Set(names.map((name) => name.trim()))].sort();

/** Deterministic form: trimmed, de-duplicated, sorted, so a replay compares like with like. */
export function normalizeWorkflowDeclaration(input: {
  declaration_id: string;
  owning_requirement_id?: string | null;
  actors: readonly string[];
  thresholds: readonly string[];
  providers: readonly string[];
  sanctions: readonly string[];
  schedules: readonly string[];
}): WorkflowOutcomeDeclaration {
  return {
    declaration_id: input.declaration_id.trim(),
    owning_requirement_id: input.owning_requirement_id?.trim() || null,
    actors: cleaned(input.actors),
    thresholds: cleaned(input.thresholds),
    providers: cleaned(input.providers),
    sanctions: cleaned(input.sanctions),
    schedules: cleaned(input.schedules),
  };
}

/** The semantic request digest: same subject and published contract, same digest. */
export function admissionRequestDigest(
  subjectKind: 'declaration' | 'contract_entry',
  declaration: WorkflowOutcomeDeclaration,
  contractDigest: string,
): string {
  return workflowContentDigest({
    subject_kind: subjectKind,
    declaration,
    contract_digest: contractDigest,
  });
}

/** An intent already bound to a different request is a conflict, never a replay. */
export function replayOrConflict(
  row: AdmissionRow | null,
  requestDigest: string,
): WorkflowAdmissionViewDto | null {
  if (!row) return null;
  if (row.request_digest !== requestDigest) {
    throw new ConflictException({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      message: 'This intent is already bound to a different admission request.',
    });
  }
  return toAdmissionView(row);
}

const SCHOOL_REQUIRED =
  'An authorized school context is required for workflow admissions';

/**
 * The school an admission is filed under (ADR-006): the school the caller's
 * route-authorizing role rows cover, never a request value alone. An explicit
 * school must be covered by the caller's scope AND belong to the caller's tenant;
 * without one, only a caller scoped to exactly one school may omit it.
 */
export async function workflowAdmissionSchool(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  requested: string | undefined,
): Promise<string> {
  if (requested === undefined) {
    if (!scope.tenantWide && scope.organizationIds.length === 1) {
      return scope.organizationIds[0];
    }
    throw new ForbiddenException(SCHOOL_REQUIRED);
  }
  assertScopeCoversOrganization(scope, requested, 'that school');
  const school = await prisma.organizations.findFirst({
    where: { id: requested, tenant_id: tenantId },
    select: { id: true },
  });
  if (!school) throw new ForbiddenException(SCHOOL_REQUIRED);
  return school.id;
}
