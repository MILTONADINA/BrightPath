import {
  isPlainObject,
  isStringArray,
} from './release-authority-canonical.helper';
import type {
  ProfileAdmissionContract,
  ProfileManifestBody,
} from './release-authority.types';

/** ADR-007 section 4: "the complete enabled ... set and dependency closure".
 * AC-001/002: only the independently trusted, digest-bound catalogue is authority.
 * A candidate cannot erase an edge by omitting its own dependency declaration.
 */
export function catalogueDependencyFindings(
  body: ProfileManifestBody,
  contract: ProfileAdmissionContract | undefined,
  catalogue: ReadonlySet<string>,
): string[] {
  const graph = contract?.operation_dependencies;
  if (!isPlainObject(graph)) return ['CATALOGUE_DEPENDENCIES_MISSING'];
  const f: string[] = [];
  for (const op of catalogue) {
    if (!Object.hasOwn(graph, op))
      f.push(`CATALOGUE_DEPENDENCIES_MISSING:${op}`);
  }
  for (const [op, deps] of Object.entries(graph)) {
    if (
      !catalogue.has(op) ||
      !isStringArray(deps) ||
      new Set(deps).size !== deps.length ||
      deps.some((dep) => !catalogue.has(dep))
    )
      f.push(`CATALOGUE_DEPENDENCIES_INVALID:${op}`);
  }
  if (f.length) return f;
  const visited = new Set<string>();
  const active = new Set<string>();
  const visit = (op: string): void => {
    if (active.has(op)) {
      f.push(`CATALOGUE_DEPENDENCY_CYCLE:${op}`);
      return;
    }
    if (visited.has(op)) return;
    active.add(op);
    for (const dep of graph[op]) visit(dep);
    active.delete(op);
    visited.add(op);
  };
  for (const op of catalogue) visit(op);
  const enabled = new Set(body.enabled_operations);
  for (const op of enabled) {
    const required = graph[op];
    const declared = body.dependencies[op] ?? [];
    if (
      declared.length !== required.length ||
      required.some((dep) => !declared.includes(dep))
    )
      f.push(`CATALOGUE_DEPENDENCIES_MISMATCH:${op}`);
    for (const dep of required) {
      if (!enabled.has(dep))
        f.push(`CATALOGUE_DEPENDENCY_NOT_ADMITTED:${op}->${dep}`);
    }
  }
  return f;
}
