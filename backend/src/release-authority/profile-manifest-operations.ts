import type {
  AuthenticationClass,
  OperationCatalogue,
  OperationKind,
} from './operation-catalogue';
import {
  type OperationClassification,
  classificationFor,
  classificationProblems,
} from './operation-classifications';
import {
  type OperationContract,
  operationContractFor,
  operationContractProblems,
} from './registry/operation-contracts';

/**
 * INV-AUTHZ-032 / INV-CONTRACT-029 — the operation-set rules of profile
 * admission (ADR-007 §3/§4). Only an HTTP route or a schedule whose route is
 * also enabled can be enabled, and only with a reviewed classification and a
 * reviewed operation contract. Edge, queue and startup nodes have no
 * enforcement envelope yet; probes belong to the boot policy, never a
 * profile.
 *
 * Authentication is a closed allowlist per kind, never a denylist: any class
 * not named below fails closed. That includes unresolved handlers, provider
 * callbacks (AUTH_HOOK_SECRET, SERVICE_ROLE_BEARER settlement) and any class a
 * future generator adds, until its own envelope and evidence exist.
 */
export type OperationFindingCode =
  | 'EMPTY_OPERATION_SET'
  | 'OPERATIONS_NOT_SORTED_UNIQUE'
  | 'OPERATION_NOT_LISTED'
  | 'CONTROL_PLANE_OPERATION'
  | 'OPERATION_KIND_NOT_ENABLEABLE'
  | 'OPERATION_AUTH_NOT_ENABLEABLE'
  | 'OPERATION_UNCLASSIFIED'
  | 'CLASSIFICATION_INVALID'
  | 'CLASSIFICATION_UNREVIEWED'
  | 'OPERATION_CONTRACT_UNDECLARED'
  | 'CONTRACT_INVALID'
  | 'CONTRACT_UNREVIEWED'
  | 'DEPENDENCY_NOT_ENABLED'
  | 'SCHEDULE_NOT_ENABLED';

export interface OperationFinding {
  readonly code: OperationFindingCode;
  readonly operation?: string;
}

export interface OperationRules {
  readonly catalogue: OperationCatalogue;
  readonly classifications: Readonly<Record<string, OperationClassification>>;
  readonly contracts: Readonly<Record<string, OperationContract>>;
  readonly controlPlaneOperations: ReadonlySet<string>;
}

export const ENABLEABLE_AUTHENTICATION: Readonly<
  Partial<Record<OperationKind, ReadonlySet<AuthenticationClass>>>
> = Object.freeze({
  HTTP_ROUTE: new Set<AuthenticationClass>([
    'PUBLIC',
    'USER_SESSION',
    'CRON_SECRET',
  ]),
  SCHEDULE: new Set<AuthenticationClass>(['SCHEDULER']),
});

export function operationSetFindings(
  operations: unknown,
  rules: OperationRules,
): OperationFinding[] {
  if (!Array.isArray(operations) || operations.length === 0) {
    return [{ code: 'EMPTY_OPERATION_SET' }];
  }
  const ids = operations as unknown[];
  if (
    !ids.every((id) => typeof id === 'string') ||
    ids.some((id, index) => index > 0 && ids[index - 1] >= id)
  ) {
    return [{ code: 'OPERATIONS_NOT_SORTED_UNIQUE' }];
  }
  const enabled = new Set(ids);
  const scheduleParents = new Map<string, string>();
  for (const entry of rules.catalogue.entries.values()) {
    if (entry.kind !== 'SCHEDULE') continue;
    for (const child of entry.children) scheduleParents.set(child, entry.id);
  }
  const findings: OperationFinding[] = [];
  for (const operation of enabled) {
    const add = (code: OperationFindingCode) =>
      findings.push({ code, operation });
    const entry = rules.catalogue.entries.get(operation);
    if (!entry) {
      add('OPERATION_NOT_LISTED');
      continue;
    }
    if (
      entry.auth === 'RELEASE_PROBE' ||
      rules.controlPlaneOperations.has(operation)
    ) {
      add('CONTROL_PLANE_OPERATION');
      continue;
    }
    const allowed = Object.hasOwn(ENABLEABLE_AUTHENTICATION, entry.kind)
      ? ENABLEABLE_AUTHENTICATION[entry.kind]
      : undefined;
    if (!allowed) add('OPERATION_KIND_NOT_ENABLEABLE');
    else if (!allowed.has(entry.auth)) add('OPERATION_AUTH_NOT_ENABLEABLE');
    const classification = classificationFor(rules.classifications, operation);
    if (!classification) add('OPERATION_UNCLASSIFIED');
    else if (
      classificationProblems({ [operation]: classification }, rules.catalogue)
        .length > 0
    ) {
      add('CLASSIFICATION_INVALID');
    } else if (classification.reviewReceipt === null) {
      add('CLASSIFICATION_UNREVIEWED');
    }
    const contract = operationContractFor(rules.contracts, operation);
    if (!contract) add('OPERATION_CONTRACT_UNDECLARED');
    else if (
      operationContractProblems({ [operation]: contract }, rules.catalogue)
        .length > 0
    ) {
      add('CONTRACT_INVALID');
    } else if (contract.reviewReceipt === null) {
      add('CONTRACT_UNREVIEWED');
    }
    const required = [
      ...entry.children,
      ...(classification?.dependencies ?? []),
    ];
    if (required.some((dependency) => !enabled.has(dependency))) {
      add('DEPENDENCY_NOT_ENABLED');
    }
    const schedule = scheduleParents.get(operation);
    if (schedule && !enabled.has(schedule)) add('SCHEDULE_NOT_ENABLED');
  }
  return findings;
}
