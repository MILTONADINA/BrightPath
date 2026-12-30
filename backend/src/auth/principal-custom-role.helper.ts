import { ErrorCode } from '../common/errors/error-codes';
import { type DelegableSet, refuse } from './principal-capabilities.helper';

/**
 * Custom role composition (FEATURE-30 FR-007, FR-008). A custom role is a
 * named set of grant components, not a merged grant: each component keeps its
 * own operations and purposes, and every explicit purpose denial from ANY
 * component is carried onto EVERY component, so a union can never erase a
 * denial. Only operations the actor may delegate at that scope are accepted.
 */

export interface CustomRoleComponent {
  operations: string[];
  purposes: string[];
  forbidden_purposes: string[];
}

export interface ComposedCustomRole {
  components: CustomRoleComponent[];
  operations: string[];
  forbidden_purposes: string[];
}

const uniqueSorted = (values: Iterable<string>) => [...new Set(values)].sort();

/** Operations the composer may show: exactly the actor's delegable set at that scope. */
export function delegableOperationIds(delegable: DelegableSet): string[] {
  return delegable.canIssue
    ? uniqueSorted(delegable.operations.map((o) => o.operationId))
    : [];
}

export function composeCustomRole(
  components: readonly CustomRoleComponent[],
  delegable: DelegableSet,
): ComposedCustomRole {
  if (components.length === 0) {
    refuse(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
      'A custom role needs at least one component',
    );
  }
  const allowed = new Set(delegableOperationIds(delegable));
  const forbidden = uniqueSorted(
    components.flatMap((c) => c.forbidden_purposes),
  );
  for (const component of components) {
    if (component.operations.length === 0) {
      refuse(
        ErrorCode.VALIDATION_FIELD_REQUIRED,
        'Each component needs an operation',
      );
    }
    if (!component.operations.every((o) => allowed.has(o))) {
      refuse(
        ErrorCode.ACCESS_OPERATION_NOT_DELEGABLE,
        'An operation is not yours to delegate',
      );
    }
  }
  const composed = components.map((c) => ({
    operations: uniqueSorted(c.operations),
    // An allowed purpose that any component forbids is removed, never kept.
    purposes: uniqueSorted(c.purposes.filter((p) => !forbidden.includes(p))),
    forbidden_purposes: forbidden,
  }));
  for (const [index, c] of composed.entries()) {
    if (components[index].purposes.length > 0 && c.purposes.length === 0) {
      // Every allowed purpose was forbidden elsewhere: the component grants nothing.
      refuse(
        ErrorCode.VALIDATION_FIELD_INVALID,
        'A component allows only forbidden purposes',
      );
    }
  }
  return {
    components: composed,
    operations: uniqueSorted(composed.flatMap((c) => c.operations)),
    forbidden_purposes: forbidden,
  };
}
