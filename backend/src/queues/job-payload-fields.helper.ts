/**
 * INV-SEC-113: closed field shapes for durable job payloads. A shape is
 * strict: an unknown key, a wrong type or a missing required key fails it.
 * Every check is a pure predicate over JSON; nothing here logs or echoes a
 * value, so a refusal can never leak payload contents.
 */
export interface FieldSpec {
  readonly check: (value: unknown) => boolean;
  readonly optional?: true;
}

export type Shape = Readonly<Record<string, FieldSpec>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export const req = (check: FieldSpec['check']): FieldSpec => ({ check });
export const opt = (check: FieldSpec['check']): FieldSpec => ({
  check,
  optional: true,
});

/** True when `value` is an object with exactly the shape's keys, all valid. */
export function matchesShape(
  value: unknown,
  shape: Shape,
): value is Record<string, unknown> {
  if (!isRecord(value)) return false;
  if (!Object.keys(value).every((key) => Object.hasOwn(shape, key)))
    return false;
  return Object.entries(shape).every(([key, field]) =>
    Object.hasOwn(value, key)
      ? field.check(value[key])
      : field.optional === true,
  );
}

export const isUuid = (v: unknown): boolean =>
  typeof v === 'string' && UUID.test(v);
export const isText = (v: unknown): boolean => typeof v === 'string';
export const isNonEmpty = (v: unknown): boolean =>
  typeof v === 'string' && v.trim().length > 0;
export const isBool = (v: unknown): boolean => typeof v === 'boolean';
export const isSafeInt = (v: unknown): boolean => Number.isSafeInteger(v);
export const isNullOrUuid = (v: unknown): boolean => v === null || isUuid(v);
export const isJsonObject = (v: unknown): boolean => isRecord(v);

export const oneOf =
  (...allowed: readonly string[]) =>
  (v: unknown): boolean =>
    typeof v === 'string' && allowed.includes(v);

export const listOf =
  (item: (v: unknown) => boolean) =>
  (v: unknown): boolean =>
    Array.isArray(v) && v.length > 0 && v.every(item);

export const shapeOf =
  (shape: Shape) =>
  (v: unknown): boolean =>
    matchesShape(v, shape);

/** One address or a non-empty list of addresses. */
export const isAddressList = (v: unknown): boolean =>
  isNonEmpty(v) || listOf(isNonEmpty)(v);

/** SmsDispatchContext, as createSmsDispatchContext and the notification outbox build it. */
export const isSmsGovernance = shapeOf({
  reservationKey: req(isNonEmpty),
  channel: req(oneOf('sms')),
  audience: req(oneOf('send', 'broadcast')),
  actorId: req(isNonEmpty),
  actorKind: req(oneOf('route', 'system_notification', 'otp')),
  permissionVerified: req(isBool),
  throttleClaimed: req(isBool),
});

const TENANT_SCOPE: Shape = {
  kind: req(oneOf('tenant')),
  tenantId: req(isUuid),
};
const LEAF_SCOPE: Shape = {
  kind: req(oneOf('leaf')),
  tenantId: req(isUuid),
  organizationId: req(isUuid),
};

/** The FR-003 `_authority` envelope stamped by QueuedIntentAuthorityGate. */
export const isAuthorityEnvelope = shapeOf({
  principalId: req(isUuid),
  generationStamp: req(isNonEmpty),
  scope: req(
    (v) => matchesShape(v, TENANT_SCOPE) || matchesShape(v, LEAF_SCOPE),
  ),
});
