/** Amendment 4 §§6–7 / INV-AUTHZ-131: exact operation-keyed prerequisite input. */
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_PREREQUISITE_BINDINGS,
} from './boot-policy-v2.helper';
import {
  BOOT_POLICY_V3_SCHEMA,
  CONTROL_PLANE_V3_PREREQUISITE_BINDINGS,
} from './boot-policy-v3.helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  CONTROL_PLANE_V4_PREREQUISITE_BINDINGS,
} from './boot-policy-v4.helper';
import { isPlainObject, isDigest } from './release-authority-canonical.helper';

type Bindings = typeof CONTROL_PLANE_V4_PREREQUISITE_BINDINGS;
export type PrerequisiteOperation = {
  [K in keyof Bindings]: Bindings[K][0] extends string ? K : never;
}[keyof Bindings];

export interface PrerequisiteBinding {
  operation: PrerequisiteOperation;
  purpose:
    | 'PLATFORM_RELEASE_CONTROL'
    | 'PLATFORM_TENANT_LIFECYCLE'
    | 'PLATFORM_ROLE_GRANT';
  idempotencyKey: string;
  evidenceDigest: string;
}

export function prerequisiteOperation(
  value: unknown,
): value is PrerequisiteOperation {
  return (
    typeof value === 'string' &&
    Object.entries(CONTROL_PLANE_V4_PREREQUISITE_BINDINGS).some(
      ([operation, [purpose]]) => operation === value && purpose !== null,
    )
  );
}

/** No purpose, operation or digest is defaulted or repaired. */
export function prerequisiteBinding(
  body: unknown,
  schema: string = BOOT_POLICY_V4_SCHEMA,
): PrerequisiteBinding | null {
  if (!isPlainObject(body) || !prerequisiteOperation(body.bound_operation))
    return null;
  const bindings: Partial<
    Record<
      PrerequisiteOperation,
      readonly [PrerequisiteBinding['purpose'], string]
    >
  > =
    schema === BOOT_POLICY_V4_SCHEMA
      ? CONTROL_PLANE_V4_PREREQUISITE_BINDINGS
      : schema === BOOT_POLICY_V3_SCHEMA
        ? CONTROL_PLANE_V3_PREREQUISITE_BINDINGS
        : schema === BOOT_POLICY_V2_SCHEMA
          ? CONTROL_PLANE_PREREQUISITE_BINDINGS
          : {};
  const pair = bindings[body.bound_operation];
  if (!pair) return null;
  const [purpose] = pair;
  if (
    body.purpose !== purpose ||
    !isDigest(body.idempotency_key) ||
    !isDigest(body.evidence_digest)
  )
    return null;
  return {
    operation: body.bound_operation,
    purpose,
    idempotencyKey: body.idempotency_key,
    evidenceDigest: body.evidence_digest,
  };
}
