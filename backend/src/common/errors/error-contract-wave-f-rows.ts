/**
 * BP-ERROR-CONTRACT-001 rows of wave f: platform operations (feature 55
 * governed records) and the LMS lifecycles (features 66, 67 and 69). Every one
 * is a refusal made before any effect. The wire code is not renamed: a flat
 * code resolves to its namespaced row through the alias table.
 */
import type { ErrorRegistryEntry } from './error-contract.registry';

type Kind = 'refused' | 'missing' | 'conflict' | 'intent' | 'invalid';

const BINDING: Readonly<
  Record<
    Kind,
    Pick<
      ErrorRegistryEntry,
      'retryability' | 'reconciliation' | 'client_transition' | 'disclosure'
    >
  >
> = {
  refused: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'opaque',
  },
  missing: {
    retryability: 'never',
    reconciliation: 'none',
    client_transition: 'unavailable',
    disclosure: 'non_disclosing',
  },
  conflict: {
    retryability: 'after_user_action',
    reconciliation: 'resolve_conflict',
    client_transition: 'review_conflict',
    disclosure: 'safe_fields_only',
  },
  intent: {
    retryability: 'never',
    reconciliation: 'read_status_by_intent',
    client_transition: 'check_result',
    disclosure: 'opaque',
  },
  invalid: {
    retryability: 'after_user_action',
    reconciliation: 'none',
    client_transition: 'show_field_errors',
    disclosure: 'opaque',
  },
};

/** One refusal: the code on the wire, its status and how a client treats it. */
type Refusal = readonly [wire: string, status: number, kind: Kind];

/** Wire codes under one namespace; the flat prefix is dropped from the row. */
const GROUPS: ReadonlyArray<
  readonly [namespace: string, prefix: string, refusals: readonly Refusal[]]
> = [
  [
    'GOVERNED_RECORD',
    'GOVERNED_',
    [
      ['GOVERNED_OPERATOR_NOT_NAMED', 403, 'refused'],
      ['GOVERNED_DRAFTER_NOT_AUTHORIZED', 403, 'refused'],
      ['GOVERNED_APPROVER_NOT_NAMED', 403, 'refused'],
      ['GOVERNED_SELF_APPROVAL_REFUSED', 403, 'refused'],
      ['GOVERNED_RECORD_NOT_FOUND', 404, 'missing'],
      ['GOVERNED_VERSION_CONFLICT', 409, 'conflict'],
      ['GOVERNED_VERSION_STALE', 409, 'conflict'],
      ['GOVERNED_ALREADY_PUBLISHED', 409, 'conflict'],
    ],
  ],
  [
    'EVIDENCE_HOLD',
    'EVIDENCE_HOLD_',
    [
      ['EVIDENCE_HOLD_TARGET_UNKNOWN', 422, 'invalid'],
      ['EVIDENCE_HOLD_EXPIRY_PAST', 422, 'invalid'],
      ['EVIDENCE_HOLD_NOTHING_TO_RELEASE', 409, 'conflict'],
      ['EVIDENCE_HOLD_LEGAL_NOT_RELEASABLE', 409, 'refused'],
      ['EVIDENCE_HOLD_TARGET_PURGED', 409, 'refused'],
      ['EVIDENCE_HOLD_CLEANUP_RUNNING', 409, 'conflict'],
      ['EVIDENCE_HOLD_CLEANUP_INDETERMINATE', 409, 'refused'],
    ],
  ],
  [
    'EXAM_RESULT',
    'EXAM_RESULT_',
    [
      ['EXAM_RESULT_LEARNER_UNKNOWN', 422, 'invalid'],
      ['EXAM_RESULT_SUBJECT_UNKNOWN', 422, 'invalid'],
    ],
  ],
  [
    'OPERATION_CATALOGUE',
    'CATALOGUE_',
    [
      ['CATALOGUE_OPERATION_NOT_COMPILED', 422, 'refused'],
      ['CATALOGUE_ENTRY_IMMUTABLE', 409, 'refused'],
      ['CATALOGUE_ARTIFACT_CHANGED', 409, 'conflict'],
    ],
  ],
  [
    'CALLBACK_ACCOUNT',
    'CALLBACK_',
    [
      ['CALLBACK_OPERATION_UNKNOWN', 422, 'invalid'],
      ['CALLBACK_ACCOUNT_SCOPE_UNKNOWN', 422, 'invalid'],
      ['CALLBACK_ROUTE_BOUND_TO_ANOTHER_TENANT', 409, 'refused'],
    ],
  ],
  [
    'LMS_GOVERNANCE',
    'GOVERNANCE_',
    [
      ['GOVERNANCE_BASE_VERSION_STALE', 409, 'conflict'],
      ['GOVERNANCE_SCOPE_DENIED', 409, 'refused'],
      ['GOVERNANCE_REQUEST_INVALID', 409, 'invalid'],
      ['GOVERNANCE_INTENT_CONFLICT', 409, 'intent'],
      ['GOVERNANCE_SOURCE_STALE', 409, 'conflict'],
      ['GOVERNANCE_SELF_APPROVAL_DENIED', 409, 'refused'],
      ['GOVERNANCE_POLICY_NOT_PUBLISHED', 409, 'refused'],
      ['GOVERNANCE_VERSION_NOT_AVAILABLE', 409, 'refused'],
      ['GOVERNANCE_VALUES_INVALID', 409, 'invalid'],
      ['GOVERNANCE_DUPLICATE_ENTRY', 409, 'invalid'],
      ['RELEASE_OPERATION_NOT_AVAILABLE', 409, 'refused'],
      ['NAMED_APPROVER_REQUIRED', 409, 'refused'],
      ['PUBLISHED_SOURCE_REQUIRED', 409, 'refused'],
      ['CAPABILITY_NOT_ADMITTED', 409, 'refused'],
      ['REGISTRY_REVIEW_INVALID', 409, 'invalid'],
      ['TRANSFER_EVIDENCE_INVALID', 409, 'invalid'],
      ['STORAGE_POLICY_PARITY_UNAVAILABLE', 409, 'refused'],
    ],
  ],
  [
    'LMS_EVIDENCE',
    'LMS_EVIDENCE_',
    [
      ['LMS_EVIDENCE_OPERATION_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_EVIDENCE_APPROVER_REQUIRED', 409, 'refused'],
      ['LMS_EVIDENCE_INPUT_INVALID', 409, 'invalid'],
      ['LMS_EVIDENCE_RECEIPT_INVALID', 409, 'refused'],
      ['LMS_EVIDENCE_SELF_APPROVAL', 409, 'refused'],
      ['LMS_EVIDENCE_INTENT_CONFLICT', 409, 'intent'],
      ['LMS_EVIDENCE_VERSION_STALE', 409, 'conflict'],
    ],
  ],
  [
    'LMS_MEDIA',
    'LMS_MEDIA_',
    [
      ['LMS_MEDIA_MATERIAL_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_MEDIA_MEASUREMENTS_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_MEDIA_BINDING_INVALID', 409, 'invalid'],
      ['LMS_MEDIA_MEASUREMENT_STALE', 409, 'conflict'],
      ['LMS_MEDIA_DOWNLOAD_AUTHORITY_INVALID', 409, 'refused'],
    ],
  ],
  [
    'LMS_MEASUREMENT',
    'LMS_MEASUREMENT_',
    [
      ['LMS_MEASUREMENT_SOURCE_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_MEASUREMENT_BINDING_INVALID', 409, 'invalid'],
    ],
  ],
  [
    'LMS_DISCUSSION',
    'LMS_DISCUSSION_',
    [
      ['LMS_DISCUSSION_POLICY_PROPOSAL_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_DISCUSSION_POLICY_PROPOSAL_MISMATCH', 409, 'conflict'],
      ['LMS_DISCUSSION_HOLDS_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_DISCUSSION_RETENTION_NOT_AVAILABLE', 409, 'refused'],
    ],
  ],
  [
    'LMS_COMPLETION',
    'LMS_COMPLETION_',
    [
      ['LMS_COMPLETION_CRITERION_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_COMPLETION_OUTCOME_NOT_AVAILABLE', 409, 'refused'],
      ['LMS_COMPLETION_READ_INCOMPLETE', 409, 'refused'],
    ],
  ],
  [
    'LMS_PREREQUISITE',
    'LMS_PREREQUISITE_',
    [['LMS_PREREQUISITE_GRAPH_INVALID', 409, 'refused']],
  ],
  ['LMS_MEDIA', 'LMS_', [['LMS_VIDEO_NOT_AVAILABLE', 409, 'refused']]],
  [
    'LMS.ACCESS',
    'LMS.ACCESS.',
    [
      ['LMS.ACCESS.OPERATION_NOT_AVAILABLE', 409, 'refused'],
      ['LMS.ACCESS.SELF_APPROVAL_DENIED', 409, 'refused'],
      ['LMS.ACCESS.NAMED_APPROVER_REQUIRED', 403, 'refused'],
      ['LMS.ACCESS.SCHOOL_NOT_FOUND', 409, 'missing'],
      ['LMS.ACCESS.DRAFTER_NOT_FOUND', 409, 'missing'],
      ['LMS.ACCESS.SUBJECT_NOT_FOUND', 409, 'missing'],
      ['LMS.ACCESS.POLICY_DENIED', 409, 'refused'],
      ['LMS.ACCESS.POLICY_INVALID', 409, 'invalid'],
      ['LMS.ACCESS.POLICY_NOT_CONFIGURED', 409, 'refused'],
      ['LMS.ACCESS.GUARDIAN_SCOPE_DENIED', 409, 'refused'],
      ['LMS.ACCESS.GRANT_NOT_ACTIVE', 409, 'refused'],
      ['LMS.ACCESS.RECEIPT_INVALID', 409, 'refused'],
      ['LMS.ACCESS.INVALID_DECISION', 409, 'invalid'],
      ['LMS.ACCESS.INTENT_CONFLICT', 409, 'intent'],
      ['LMS.ACCESS.BASE_VERSION_STALE', 409, 'conflict'],
      ['LMS.ACCESS.LEGACY_GRANT_REQUIRES_REVIEW', 409, 'refused'],
      ['LMS.ACCESS.LEGACY_PARTITION_REQUIRES_REVIEW', 409, 'refused'],
      ['LMS.ACCESS.EVIDENCE_UNKNOWN', 409, 'refused'],
    ],
  ],
  [
    'LMS.GOVERNED',
    'LMS.GOVERNED.',
    [
      ['LMS.GOVERNED.OPERATION_NOT_AVAILABLE', 409, 'refused'],
      ['LMS.GOVERNED.NOT_IN_FORCE', 409, 'refused'],
      ['LMS.GOVERNED.INVALID_RECORD', 409, 'invalid'],
      ['LMS.GOVERNED.NOTHING_IN_FORCE', 409, 'conflict'],
      ['LMS.GOVERNED.ALREADY_IN_FORCE', 409, 'conflict'],
      ['LMS.GOVERNED.CONTRIBUTION_NOT_FOUND', 409, 'missing'],
      ['LMS.GOVERNED.SELF_APPROVAL_DENIED', 403, 'refused'],
      ['LMS.GOVERNED.DRAFTER_NOT_AUTHORISED', 403, 'refused'],
      ['LMS.GOVERNED.INTENT_CONFLICT', 409, 'intent'],
      ['LMS.GOVERNED.BASE_VERSION_STALE', 409, 'conflict'],
      ['LMS.GOVERNED.INVALID_WINDOW', 409, 'invalid'],
    ],
  ],
];

const NO_DETAILS: readonly string[] = Object.freeze([]);

const resolved = GROUPS.flatMap(([namespace, prefix, refusals]) =>
  refusals.map(([wire, status, kind]) => ({
    wire,
    status,
    kind,
    // A dotted wire code is already namespaced and is registered as sent.
    code: wire.includes('.')
      ? wire
      : `${namespace}.${wire.startsWith(prefix) ? wire.slice(prefix.length) : wire}`,
  })),
);

export const WAVE_F_LEGACY_ALIASES: Readonly<Record<string, string>> =
  Object.freeze(
    Object.fromEntries(
      resolved.filter((r) => r.wire !== r.code).map((r) => [r.wire, r.code]),
    ),
  );

export const WAVE_F_ERROR_ROWS: readonly ErrorRegistryEntry[] = Object.freeze(
  resolved.map(({ code, status, kind }) =>
    Object.freeze({
      code,
      status,
      meaning: `${code} (refused before any effect)`,
      message_key: `error.${code.toLowerCase()}`,
      details: NO_DETAILS,
      ...BINDING[kind],
    }),
  ),
);
