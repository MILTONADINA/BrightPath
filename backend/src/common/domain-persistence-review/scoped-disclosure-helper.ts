/**
 * Feature 14 FR-003 (BP-BLUEPRINT-0031-AC-001): identifiers are not
 * authorization. A row loaded by a caller-supplied identifier is projected for
 * the response only after evaluateScopedAccess allows it; a foreign tenant, a
 * null scope or a forged closed catalogue class yields the same opaque
 * "not disclosed" result as a row that does not exist, and the projection
 * function is never called for it, so no field of the row can leak.
 *
 * Pure: no I/O. The caller still owns the tenant- and school-predicated query;
 * this is the second, independent check before disclosure.
 */
import {
  evaluateScopedAccess,
  type ScopedPrincipal,
  type ScopedRow,
} from '../graph-domain-persistence-policy-helper';

export type ScopedDisclosure<T> =
  | { disclosed: true; value: T }
  | { disclosed: false };

const NOT_DISCLOSED: { disclosed: false } = Object.freeze({ disclosed: false });

export function discloseInScope<R extends ScopedRow, T>(
  principal: ScopedPrincipal,
  row: R | null | undefined,
  requiresSchool: boolean,
  project: (row: R) => T,
): ScopedDisclosure<T> {
  if (!row) return NOT_DISCLOSED;
  if (evaluateScopedAccess(principal, row, requiresSchool) !== 'ALLOW') {
    return NOT_DISCLOSED;
  }
  return { disclosed: true, value: project(row) };
}
