import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  DEPARTMENT_FAMILY_CATALOGUE_INPUT,
  decideFamilyInvocation,
  type FamilyOperationEntry,
} from '../graph-department-policy-policy-helper';
import {
  catalogueBindsFamilyToDepartmentFact,
  departmentFactKindsIn,
  familyCapabilitiesForRequest,
  withoutDepartmentFacts,
  type FamilyInvocationCarrier,
} from '../../departments/department-family-boundary.helper';

export const DEPARTMENT_FAMILY_OPERATION_KEY = 'department-family:operation';

/**
 * Tags a handler as one specialist-family operation (FR-001). A tagged handler
 * runs only when its `catalogue_operation_id` is admitted in the catalogue
 * input with an atomic actor and outcome mapping.
 */
export const DepartmentFamilyOperation = (catalogueOperationId: string) =>
  SetMetadata(DEPARTMENT_FAMILY_OPERATION_KEY, catalogueOperationId);

/** The four ways a family operation can be invoked directly (US-13.1). */
export type FamilyInvocationSurface = 'route' | 'job' | 'export' | 'sdk';

export type FamilyAdmissionDenial =
  | 'NOT_LISTED'
  | 'INVALID_CATALOGUE'
  | 'CAPABILITY_MISSING'
  | 'DEPARTMENT_FACT_AS_AUTHORITY';

export type FamilyAdmissionDecision =
  | { allowed: true }
  | { allowed: false; reason: FamilyAdmissionDenial };

const DISABLED_MESSAGE = 'This operation is not available.';
const logger = new Logger('DepartmentFamilyOperation');

/**
 * Decision O-53-4: the one registered response for a compiled-in but
 * unadmitted operation. The body is the same for every operation (code,
 * message and `retryable: false` only), so it reveals nothing about which
 * family operations exist.
 */
export function familyOperationDisabled(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    DISABLED_MESSAGE,
    { retryable: false },
  );
}

/**
 * Decide one direct invocation. Role labels and job titles are forwarded as
 * labels only, which the catalogue decision never reads. A presented
 * capability that is really a department fact is dropped first (FR-004).
 */
export function decideFamilyAdmission(
  catalogueOperationId: string,
  grantedCapabilities: readonly string[],
  labels: readonly string[] = [],
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): FamilyAdmissionDecision {
  if (catalogueBindsFamilyToDepartmentFact(catalogue)) {
    return { allowed: false, reason: 'DEPARTMENT_FACT_AS_AUTHORITY' };
  }
  const capabilities = withoutDepartmentFacts(grantedCapabilities);
  const decision = decideFamilyInvocation(catalogue, {
    catalogueOperationId,
    grantedCapabilities: capabilities,
    labels,
  });
  // A mapped capability that is missing only because a department fact was
  // presented in its place is reported as that, by category.
  if (
    !decision.allowed &&
    decision.reason === 'CAPABILITY_MISSING' &&
    capabilities.length < grantedCapabilities.length
  ) {
    return { allowed: false, reason: 'DEPARTMENT_FACT_AS_AUTHORITY' };
  }
  return decision;
}

/**
 * Admission check for every caller of a family operation, HTTP or not: a
 * background job, an export and an SDK method call this before any domain
 * read, queue entry, schedule entry or sync entry. Anything but an admitted
 * operation throws the registered disabled-operation response. The denial is
 * logged by surface, operation id and reason category only.
 */
export function assertFamilyInvocationAdmitted(
  surface: FamilyInvocationSurface,
  catalogueOperationId: string,
  grantedCapabilities: readonly string[],
  labels: readonly string[] = [],
  catalogue: readonly FamilyOperationEntry[] = DEPARTMENT_FAMILY_CATALOGUE_INPUT,
): void {
  const decision = decideFamilyAdmission(
    catalogueOperationId,
    grantedCapabilities,
    labels,
    catalogue,
  );
  if (decision.allowed) return;
  // Metric name of the spec: department_family_invocation_denied_total.
  logger.warn(
    `department_family_invocation_denied surface=${surface} operation=${loggableOperationId(catalogueOperationId)} reason=${decision.reason}`,
  );
  throw familyOperationDisabled();
}

/**
 * Feature 13 FR-001 / US-13.1: global guard for tagged family handlers.
 * Untagged handlers pass untouched. A tagged handler is decided before any
 * domain read, with no capability (no grant source exists, OWNER-GRANT-001)
 * and with the principal's role labels passed only as labels. A
 * `department_id`, delegation or membership value in params, query or body is
 * never read as authority (FR-004).
 */
@Injectable()
export class DepartmentFamilyOperationGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const operationId = this.reflector.getAllAndOverride<string | undefined>(
      DEPARTMENT_FAMILY_OPERATION_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (operationId === undefined) return true;

    const request = context.switchToHttp().getRequest<
      FamilyInvocationCarrier & {
        user?: { role?: unknown; roles?: unknown };
      }
    >();
    // FR-004: department ids, memberships, HOD assignments and delegations in
    // the request are named by kind only and never read as authority.
    const factKinds = departmentFactKindsIn(request);
    if (factKinds.length > 0) {
      logger.warn(
        `department facts ignored as authority: ${factKinds.join(',')}`,
      );
    }
    assertFamilyInvocationAdmitted(
      'route',
      operationId,
      familyCapabilitiesForRequest(request),
      roleLabels(request.user),
    );
    return true;
  }
}

/** Role labels of the principal, as labels only. */
function roleLabels(user?: { role?: unknown; roles?: unknown }): string[] {
  const labels: string[] = [];
  if (typeof user?.role === 'string') labels.push(user.role);
  if (Array.isArray(user?.roles)) {
    for (const role of user.roles) {
      if (typeof role === 'string') labels.push(role);
    }
  }
  return labels;
}

/** An operation id is developer-declared; clamp it so a log line stays inert. */
function loggableOperationId(operationId: string): string {
  return typeof operationId === 'string' &&
    /^[A-Za-z0-9:._*-]{1,120}$/.test(operationId)
    ? operationId
    : 'unrecognised';
}
