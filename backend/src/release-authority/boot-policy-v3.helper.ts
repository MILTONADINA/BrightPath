/** ADR-007 Amendment 6 (Proposed): v1/v2 never gain scheduler admission. */
import {
  BOOT_POLICY_V2_SCHEMA,
  CONTROL_PLANE_V2_OPERATIONS,
  verifyBootPolicyV2,
} from './boot-policy-v2.helper';
import {
  hasDuplicateJsonKeys,
  isPlainObject,
  sha256Digest,
} from './release-authority-canonical.helper';
import type {
  BootObservation,
  BootPolicyVerdict,
} from './boot-policy-verifier.helper';
import { SCHEDULED_CONTROL_PLANE_JOBS } from './scheduled-control-plane.catalogue';

export const BOOT_POLICY_V3_SCHEMA = 'brightpath.release-boot-policy.v3';
/** Amendment 4 section 7 plus Amendment 6: one literal table in the NEW version.
 * V2's six-row table and closed operation list remain unchanged. */
export const CONTROL_PLANE_V3_PREREQUISITE_BINDINGS = {
  'control-plane:release-authority.admit-artifact': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.admit-profile': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.transition': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.recover': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:release-authority.lookup': [
    'PLATFORM_RELEASE_CONTROL',
    'LIVE_RELEASE_OWNER',
  ],
  'control-plane:platform.tenant.provision': [
    'PLATFORM_TENANT_LIFECYCLE',
    'FIRST_SCHOOL_AND_PROVISION_GRANT',
  ],
  'control-plane:scheduler.jobs.drain': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.payments.cleanup': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.subscriptions.lifecycle': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.events.retention': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.communication.outbox': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.principals.exit_fence': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.exports.generate': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.communication.evidence_expiry': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.audit.integrity': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
  'control-plane:scheduler.attendance.notice_dispatch': [
    null,
    'EXACT_JOB_SCHEDULER_CREDENTIAL',
  ],
} as const;

export const CONTROL_PLANE_V3_OPERATIONS = [
  ...CONTROL_PLANE_V2_OPERATIONS,
  ...SCHEDULED_CONTROL_PLANE_JOBS.map(
    (job) => `control-plane:${job.operation}`,
  ),
];

export function verifyBootPolicyV3(
  bytes: string | null,
  anchor: string | null,
  observed: BootObservation | null,
): BootPolicyVerdict {
  const refuse = (finding: string): BootPolicyVerdict => ({
    ok: false,
    findings: [finding],
  });
  if (bytes === null || anchor === null || observed === null)
    return refuse('BOOT_POLICY_NOT_INSTALLED');
  if (sha256Digest(bytes) !== anchor)
    return refuse('BOOT_POLICY_ANCHOR_MISMATCH');
  if (hasDuplicateJsonKeys(bytes)) return refuse('BOOT_POLICY_DUPLICATE_KEY');
  let value: unknown;
  try {
    value = JSON.parse(bytes);
  } catch {
    return refuse('BOOT_POLICY_UNPARSEABLE');
  }
  if (!isPlainObject(value) || value.schema !== BOOT_POLICY_V3_SCHEMA)
    return refuse('SCHEMA_UNKNOWN');
  const operations = value.control_plane_operations;
  if (
    !Array.isArray(operations) ||
    operations.length !== CONTROL_PLANE_V3_OPERATIONS.length ||
    operations.some((op, i) => op !== CONTROL_PLANE_V3_OPERATIONS[i])
  )
    return refuse('CONTROL_PLANE_LIST_NOT_EXACT');
  const projected = JSON.stringify({
    ...value,
    schema: BOOT_POLICY_V2_SCHEMA,
    control_plane_operations: [...CONTROL_PLANE_V2_OPERATIONS],
  });
  const verdict = verifyBootPolicyV2(
    projected,
    sha256Digest(projected),
    observed,
  );
  if (!verdict.ok) return verdict;
  for (const job of SCHEDULED_CONTROL_PLANE_JOBS) {
    if (!observed.catalogue_ids.has(`backend:GET ${job.path}`))
      return refuse(`CONTROL_PLANE_NOT_CATALOGUED:backend:GET ${job.path}`);
  }
  return {
    ok: true,
    policy: {
      ...verdict.policy,
      schema: BOOT_POLICY_V3_SCHEMA,
      control_plane_operations: [...CONTROL_PLANE_V3_OPERATIONS],
    },
    policy_digest: anchor,
  };
}
