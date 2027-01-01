import {
  parseOwedProviderRevoke,
  type OwedProviderRevoke,
} from '../auth/provider-session-revoke-owed.helper';
import {
  isAddressList,
  isAuthorityEnvelope,
  isJsonObject,
  isNonEmpty,
  isNullOrUuid,
  isRecord,
  isSafeInt,
  isSmsGovernance,
  isText,
  isUuid,
  listOf,
  matchesShape,
  oneOf,
  opt,
  req,
  shapeOf,
  type Shape,
} from './job-payload-fields.helper';
import { QUEUE_NAMES } from './queue.constants';

/**
 * INV-SEC-113: one strict parser per durable job kind (`queue/name`), run by
 * the drain before the external-effect marker and before any processor. A
 * tenant-scoped payload's tenant (and, where it names one, its school) must
 * equal the leased row's `tenant_id` / `organization_id`; the processor then
 * receives the row's tenant, never a payload-chosen one. A refusal carries
 * only a fixed reason code.
 */
export const JOB_PAYLOAD_REFUSAL = {
  UNKNOWN_KIND: 'JOB.PAYLOAD.UNKNOWN_KIND',
  INVALID: 'JOB.PAYLOAD.INVALID',
  SCOPE_MISMATCH: 'JOB.PAYLOAD.SCOPE_MISMATCH',
} as const;
export type JobPayloadRefusal =
  (typeof JOB_PAYLOAD_REFUSAL)[keyof typeof JOB_PAYLOAD_REFUSAL];

export type TenantQueue = 'email' | 'sms' | 'report' | 'import';

export type AdmittedJob =
  | { kind: 'system'; revoke: OwedProviderRevoke }
  | { kind: 'tenant'; queue: TenantQueue; data: Record<string, unknown> };

export type PayloadAdmission =
  | { ok: true; admitted: AdmittedJob }
  | { ok: false; reason: JobPayloadRefusal };

export interface PayloadRow {
  queue: string;
  name: string;
  payload: unknown;
  tenant_id: string | null;
  organization_id: string | null;
}

/** Every tenant-scoped payload names its tenant and may carry the FR-003 envelope. */
const tenant = (fields: Shape): Shape => ({
  ...fields,
  tenantId: req(isUuid),
  _authority: opt(isAuthorityEnvelope),
});

const TENANT_KINDS: Readonly<
  Record<string, { queue: TenantQueue; shape: Shape }>
> = {
  'email/send-email': {
    queue: 'email',
    shape: tenant({
      to: req(isAddressList),
      subject: req(isText),
      html: opt(isText),
      text: opt(isText),
      initiatedBy: opt(isUuid),
    }),
  },
  'email/send-template-email': {
    queue: 'email',
    shape: tenant({
      to: req(isAddressList),
      template: req(isNonEmpty),
      context: req(isJsonObject),
      subject: req(isText),
      recipientId: opt(isUuid),
    }),
  },
  'email/send-bulk-email': {
    queue: 'email',
    shape: tenant({
      recipients: req(
        listOf(shapeOf({ email: req(isNonEmpty), name: opt(isText) })),
      ),
      subject: req(isText),
      html: req(isText),
    }),
  },
  'sms/send-sms': {
    queue: 'sms',
    shape: tenant({
      to: req(isAddressList),
      message: req(isText),
      recipientId: opt(isUuid),
      governance: opt(isSmsGovernance),
    }),
  },
  'sms/send-bulk-sms': {
    queue: 'sms',
    shape: tenant({
      recipients: req(
        listOf(shapeOf({ phone: req(isNonEmpty), message: req(isText) })),
      ),
      governance: opt(isSmsGovernance),
    }),
  },
  'report/generate-report-card': {
    queue: 'report',
    shape: tenant({ studentId: req(isUuid), termId: req(isUuid) }),
  },
  'report/generate-bulk-reports': {
    queue: 'report',
    shape: tenant({
      classId: req(isUuid),
      termId: req(isUuid),
      userId: opt(isUuid),
    }),
  },
  'import/process-import': {
    queue: 'import',
    shape: tenant({
      fileUrl: req(isNonEmpty),
      entityType: req(oneOf('students', 'staff', 'grades')),
      userId: req(isUuid),
    }),
  },
};

const REVOKE_KIND = `${QUEUE_NAMES.PROVIDER_SESSION_REVOKE}/provider-session-revoke`;
const REVOKE_SHAPE: Shape = {
  authUserId: req(isUuid),
  cutoffMs: req(isSafeInt),
  keepSessionId: opt(isNullOrUuid),
};

/** Every catalogued `queue/name` kind; the sweep spec holds producers to it. */
export const JOB_PAYLOAD_KINDS: ReadonlySet<string> = new Set([
  ...Object.keys(TENANT_KINDS),
  REVOKE_KIND,
]);

const same = (a: unknown, b: string | null): boolean =>
  typeof a === 'string' && b !== null && a.toLowerCase() === b.toLowerCase();

/**
 * True when the payload's tenant/school scope differs from the row's. The
 * school is the FR-003 envelope's leaf `organizationId` or a payload
 * `organizationId` / `schoolId`; each one present must equal `organization_id`.
 */
export function scopeMismatch(
  payload: Record<string, unknown>,
  row: Pick<PayloadRow, 'tenant_id' | 'organization_id'>,
): boolean {
  if (!same(payload.tenantId, row.tenant_id)) return true;
  const schools = ['organizationId', 'schoolId']
    .filter((key) => Object.hasOwn(payload, key))
    .map((key) => payload[key]);
  const scope = isRecord(payload._authority) ? payload._authority.scope : null;
  if (isRecord(scope)) {
    if (!same(scope.tenantId, row.tenant_id)) return true;
    if (scope.kind === 'leaf') schools.push(scope.organizationId);
  }
  return schools.some((school) => !same(school, row.organization_id));
}

/** Parse a leased job's payload for its kind and bind it to the row's scope. */
export function admitJobPayload(row: PayloadRow): PayloadAdmission {
  const kind = `${row.queue}/${row.name}`;
  if (kind === REVOKE_KIND) {
    if (!matchesShape(row.payload, REVOKE_SHAPE))
      return { ok: false, reason: JOB_PAYLOAD_REFUSAL.INVALID };
    // A global system job (closed catalogue class): no tenant, no school.
    if (row.tenant_id !== null || row.organization_id !== null)
      return { ok: false, reason: JOB_PAYLOAD_REFUSAL.SCOPE_MISMATCH };
    const revoke = parseOwedProviderRevoke(row.payload);
    return { ok: true, admitted: { kind: 'system', revoke } };
  }
  const spec = Object.hasOwn(TENANT_KINDS, kind) ? TENANT_KINDS[kind] : null;
  if (!spec) return { ok: false, reason: JOB_PAYLOAD_REFUSAL.UNKNOWN_KIND };
  if (!matchesShape(row.payload, spec.shape))
    return { ok: false, reason: JOB_PAYLOAD_REFUSAL.INVALID };
  if (row.tenant_id === null || scopeMismatch(row.payload, row))
    return { ok: false, reason: JOB_PAYLOAD_REFUSAL.SCOPE_MISMATCH };
  // Scope comes from the row: the processor never sees a payload-chosen tenant.
  const data = { ...row.payload, tenantId: row.tenant_id };
  return { ok: true, admitted: { kind: 'tenant', queue: spec.queue, data } };
}
