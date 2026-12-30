import { ConflictException } from '@nestjs/common';
import { isLmsCapability } from '../../common/capabilities/lms-content.capabilities';
import type {
  AdmittedLmsProfile,
  GovernanceSource,
  TransferPolicyPort,
} from './lms-governance.contract';

export function unavailable(code: string): never {
  throw new ConflictException({
    code,
    state: 'not_available',
    messageKey: `lms.governance.${code.toLowerCase()}`,
  });
}

export function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function nonempty(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/** An optional entry field is stored in a text column. */
function textOrAbsent(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function safeHttps(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  try {
    const url = new URL(value);
    return (
      url.protocol === 'https:' && !url.username && !url.password && !url.port
    );
  } catch {
    return false;
  }
}

/** Existing registry vocabulary, not new school policy values; never fetches a URL. */
function validDestination(entry: Record<string, unknown>): boolean {
  if (!nonempty(entry.host) || !nonempty(entry.path_prefix)) return false;
  if (!safeHttps(`https://${entry.host}${entry.path_prefix}`)) return false;
  const parsed = new URL(`https://${entry.host}${entry.path_prefix}`);
  return (
    parsed.hostname === entry.host &&
    parsed.pathname === entry.path_prefix &&
    !parsed.search &&
    !parsed.hash &&
    typeof entry.allow_subdomains === 'boolean' &&
    typeof entry.tracking_params_allowed === 'boolean' &&
    ['none', 'approved_only'].includes(String(entry.redirect_policy)) &&
    ['approved', 'unreviewed', 'refused'].includes(
      String(entry.age_safety_status),
    ) &&
    ['approved', 'unreviewed', 'refused'].includes(
      String(entry.accessibility_status),
    ) &&
    ['available', 'unavailable'].includes(String(entry.link_status)) &&
    nonempty(entry.link_checked_at) &&
    Number.isFinite(Date.parse(entry.link_checked_at)) &&
    (entry.alternative_url === null || safeHttps(entry.alternative_url))
  );
}

/** Validate exact approved evidence. No category, limit, outcome or destination defaults. */
const ENTRY_FIELDS = {
  lms_capability_profile: [
    'capability',
    'outcome_id',
    'operation_id',
    'guardian_reads_enabled',
    'guardian_operation_id',
  ],
  lms_external_resource_registry: [
    'host',
    'path_prefix',
    'allow_subdomains',
    'redirect_policy',
    'tracking_params_allowed',
    'age_safety_status',
    'accessibility_status',
    'link_status',
    'link_checked_at',
    'alternative_url',
  ],
  lms_transfer_limits: [
    'category',
    'limit_bytes',
    'resumable_approved',
    'evidence_ref',
    'resumable_evidence_ref',
  ],
};

export async function validateGovernanceValues(
  source: GovernanceSource,
  profile: AdmittedLmsProfile,
  storage: TransferPolicyPort,
): Promise<void> {
  if (
    Object.keys(source.values).some((field) => field !== 'entries') ||
    (source.state === 'withdrawn' && Object.keys(source.values).length !== 0)
  )
    unavailable('GOVERNANCE_VALUES_INVALID');
  if (source.state === 'withdrawn') return;
  const entries = source.values.entries;
  if (!Array.isArray(entries) || entries.length > 500)
    unavailable('GOVERNANCE_VALUES_INVALID');
  const identities = new Set<string>();
  for (const entry of entries) {
    if (!record(entry)) unavailable('GOVERNANCE_VALUES_INVALID');
    if (
      Object.keys(entry).some(
        (field) => !ENTRY_FIELDS[source.family].includes(field),
      )
    )
      unavailable('GOVERNANCE_VALUES_INVALID');
    let identity: string;
    switch (source.family) {
      case 'lms_capability_profile':
        if (
          !isLmsCapability(entry.capability) ||
          !nonempty(entry.outcome_id) ||
          !nonempty(entry.operation_id) ||
          !profile.operationIds.has(entry.operation_id) ||
          typeof entry.guardian_reads_enabled !== 'boolean' ||
          !textOrAbsent(entry.guardian_operation_id) ||
          (entry.guardian_reads_enabled &&
            (!nonempty(entry.guardian_operation_id) ||
              !profile.operationIds.has(entry.guardian_operation_id)))
        )
          unavailable('CAPABILITY_NOT_ADMITTED');
        identity = entry.capability;
        break;
      case 'lms_external_resource_registry':
        if (!validDestination(entry)) unavailable('REGISTRY_REVIEW_INVALID');
        identity = `${String(entry.host)}${String(entry.path_prefix)}`;
        break;
      case 'lms_transfer_limits': {
        if (
          !nonempty(entry.category) ||
          !Number.isSafeInteger(entry.limit_bytes) ||
          typeof entry.limit_bytes !== 'number' ||
          entry.limit_bytes <= 0 ||
          typeof entry.resumable_approved !== 'boolean' ||
          !nonempty(entry.evidence_ref) ||
          !textOrAbsent(entry.resumable_evidence_ref) ||
          (entry.resumable_approved && !nonempty(entry.resumable_evidence_ref))
        )
          unavailable('TRANSFER_EVIDENCE_INVALID');
        const storageBytes = await storage.maxBytesFor(
          source.tenantId,
          source.schoolId,
          source.profileVersion,
          entry.category,
        );
        if (storageBytes !== entry.limit_bytes)
          unavailable('STORAGE_POLICY_PARITY_UNAVAILABLE');
        identity = entry.category;
        break;
      }
    }
    if (identities.has(identity)) unavailable('GOVERNANCE_DUPLICATE_ENTRY');
    identities.add(identity);
  }
}
