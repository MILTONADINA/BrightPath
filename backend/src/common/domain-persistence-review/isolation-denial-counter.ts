/**
 * Feature 14 FR-003 (Data Ownership table, "Denials"; Observability metric
 * `isolation_denied_total`): a denial is counted by operation id and scope
 * class ONLY. No identifier, tenant, school, subject or payload is ever a
 * label, and nothing is written to a log, so a count cannot disclose what was
 * asked for. The scope class is the class the operation expects, never a
 * value read from the (possibly forged) row.
 *
 * Operation ids are provisional local ids until LB-09 assigns catalogue ids.
 */
import type { ScopeClass } from '../graph-domain-persistence-policy-helper';

export const DOMAIN_PERSISTENCE_READ_OPERATIONS = [
  'platform.tenants.provision.status',
  'settings.tenant-config.school-calendar.effective',
  'settings.tenant-config.effective',
  'settings.tenant-config.put.replay',
] as const;
export type DomainPersistenceReadOperation =
  (typeof DOMAIN_PERSISTENCE_READ_OPERATIONS)[number];

export interface IsolationDenialCount {
  operationId: DomainPersistenceReadOperation;
  scopeClass: ScopeClass;
  count: number;
}

const counts = new Map<string, IsolationDenialCount>();

export function countIsolationDenial(
  operationId: DomainPersistenceReadOperation,
  scopeClass: ScopeClass,
): void {
  const key = `${operationId}\u0000${scopeClass}`;
  const current = counts.get(key);
  if (current) {
    current.count += 1;
    return;
  }
  counts.set(key, { operationId, scopeClass, count: 1 });
}

/** Read-only snapshot for a metrics exporter; copies so callers cannot mutate counts. */
export function isolationDenialSnapshot(): IsolationDenialCount[] {
  return [...counts.values()].map((entry) => ({ ...entry }));
}

/** Test seam only. */
export function resetIsolationDenialCounts(): void {
  counts.clear();
}
