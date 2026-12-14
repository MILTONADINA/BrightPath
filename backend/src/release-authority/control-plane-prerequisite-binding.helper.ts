/** Amendment 4 §§6–7 / INV-AUTHZ-131: exact operation-keyed prerequisite input. */
import { CONTROL_PLANE_PREREQUISITE_BINDINGS } from './boot-policy-v2.helper';
import { isPlainObject, isDigest } from './release-authority-canonical.helper';

export type PrerequisiteOperation =
  keyof typeof CONTROL_PLANE_PREREQUISITE_BINDINGS;

export interface PrerequisiteBinding {
  operation: PrerequisiteOperation;
  purpose: 'PLATFORM_RELEASE_CONTROL' | 'PLATFORM_TENANT_LIFECYCLE';
  idempotencyKey: string;
  evidenceDigest: string;
}

export function prerequisiteOperation(
  value: unknown,
): value is PrerequisiteOperation {
  return (
    typeof value === 'string' &&
    Object.hasOwn(CONTROL_PLANE_PREREQUISITE_BINDINGS, value)
  );
}

/** No purpose, operation or digest is defaulted or repaired. */
export function prerequisiteBinding(body: unknown): PrerequisiteBinding | null {
  if (!isPlainObject(body) || !prerequisiteOperation(body.bound_operation))
    return null;
  const [purpose] = CONTROL_PLANE_PREREQUISITE_BINDINGS[body.bound_operation];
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
