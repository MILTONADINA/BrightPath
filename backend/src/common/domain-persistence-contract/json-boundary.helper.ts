/**
 * FR-008 JSON extension boundary for the feature 14 persistence-contract gate.
 *
 * Amounts, authority, status and queried relationships are typed columns. A
 * Json column is admitted only as a versioned extension listed in
 * JSON_EXTENSION_REGISTRY with a validator, an index/query plan and migration
 * cases, each of which the gate checks against real files and real index
 * names. An unregistered Json column is reported; one whose name says it holds
 * typed state (e.g. permission_scope, immunization_status) is reported with
 * the stronger TYPED_STATE_IN_UNREGISTERED_JSON reason. Pure: callers pass
 * parsed models and a file-existence probe.
 */

import {
  JSON_FORBIDDEN_KEY_PATTERNS,
  reviewJsonExtension,
} from '../graph-domain-persistence-policy-helper';
import type { ContractFinding } from './contract-findings.helper';
import type { PrismaModelFacts } from './prisma-schema-parser.helper';
import { SCOPE_CHECKED_SCHEMAS } from './scope-class.helper';

/**
 * Column-name patterns that mark typed relational state. The policy helper's
 * key patterns, plus plural relationship lists (`*_ids`) which are queried
 * relationships held as JSON arrays.
 */
export const JSON_TYPED_STATE_COLUMN_PATTERNS: readonly RegExp[] = [
  ...JSON_FORBIDDEN_KEY_PATTERNS,
  /_ids$/i,
];

export interface JsonExtensionRegistration {
  /** `table.column`. */
  column: string;
  schemaVersion: number;
  /** Top-level keys the extension may carry (checked against the forbidden patterns). */
  keys: readonly string[];
  /** Keys a query filters or joins on; any entry means a typed column is needed. */
  queriedKeys: readonly string[];
  /** Repository path of the validator, or null. */
  validator: string | null;
  /** Named Prisma index/unique map that serves the extension's access path, or null. */
  indexName: string | null;
  /** Repository path of the schema-version migration cases, or null. */
  migrationCases: string | null;
}

/** Version 1 migration cases of the sign-up and commercial-policy columns. */
const SIGNUP_JSON_CASES =
  'backend/src/common/domain-persistence-contract/signup-json-extensions.spec.ts';
const WAVE_CASES =
  'backend/src/common/domain-persistence-contract/wave-c1-json-extensions.spec.ts';

function wave(
  rows: readonly (readonly [string, string, string, string])[],
): JsonExtensionRegistration[] {
  return rows.map(([column, keys, validator, indexName]) => ({
    column,
    schemaVersion: 1,
    keys: keys.split(' '),
    queriedKeys: [],
    validator,
    indexName,
    migrationCases: WAVE_CASES,
  }));
}

/**
 * Versioned extension registry. Only entries the feature specs name are
 * listed (feature 14, Data Model Requirements). `tenant_config_versions.value`
 * has as its validator the per-key registry (empty, so every write is refused)
 * and its access path is idx_tenant_config_versions_lookup. No schema-version
 * migration cases exist for it yet, so migrationCases is null and the gate
 * reports MIGRATION_CASES_MISSING until they are written.
 */
export const JSON_EXTENSION_REGISTRY: readonly JsonExtensionRegistration[] = [
  {
    column: 'tenant_config_versions.value',
    schemaVersion: 1,
    keys: [],
    queriedKeys: [],
    validator:
      'backend/src/domain-persistence/tenant-config-registry.helper.ts',
    indexName: 'idx_tenant_config_versions_lookup',
    migrationCases: null,
  },
  {
    column: 'commercial_policy_drafts.terms',
    schemaVersion: 1,
    keys: [
      'allows_immediate_cancel',
      'appeal_period_days',
      'appeal_window_hours',
      'grace_period_hours',
      'minimum_rights',
      'notice_hours',
      'notice_period_days',
      'outage_rule',
      'reactivation_window_days',
      'retained_paths',
      'skew_tolerance_seconds',
      'source_ref',
    ],
    queriedKeys: [],
    validator: 'backend/src/commercial-policies/commercial-policy.dto.ts',
    indexName: 'commercial_policy_drafts_page',
    migrationCases: SIGNUP_JSON_CASES,
  },
  {
    column: 'school_signup_commits.result',
    schemaVersion: 1,
    keys: [
      'duplicateReviewRequired',
      'grantId',
      'organizationId',
      'rootOrganizationId',
      'schoolId',
      'signupId',
      'tenantId',
      'trialEndsAt',
      'trialStartsAt',
    ],
    queriedKeys: [],
    validator: 'backend/src/school-signup/school-signup-result.helper.ts',
    indexName: 'school_signup_commits_founder_subject_idempotency_key_key',
    migrationCases: SIGNUP_JSON_CASES,
  },
  {
    column: 'school_trial_lifecycle.policy',
    schemaVersion: 1,
    keys: [
      'graceDays',
      'offerId',
      'offerVersion',
      'renewalReminderDays',
      'smsAllowance',
      'trialReminderDays',
      'version',
    ],
    queriedKeys: [],
    validator: 'backend/src/tenancy-lifecycle/trial-policy.helper.ts',
    indexName: 'school_trial_lifecycle_pkey',
    migrationCases: SIGNUP_JSON_CASES,
  },
  {
    column: 'signup_safeguard_audit.details',
    schemaVersion: 1,
    keys: ['actorId', 'claimId', 'decisionId', 'reason'],
    queriedKeys: [],
    validator: 'backend/src/signup-safeguards/signup-policy.helper.ts',
    indexName: 'signup_safeguard_audit_registration',
    migrationCases: SIGNUP_JSON_CASES,
  },
  {
    column: 'signup_safeguard_policies.data',
    schemaVersion: 1,
    keys: [
      'confirmedWithoutSchoolSeconds',
      'continuationSeconds',
      'limits',
      'trialSmsAllowance',
      'unconfirmedSeconds',
      'version',
      'windowSeconds',
    ],
    queriedKeys: [],
    validator: 'backend/src/signup-safeguards/signup-policy.helper.ts',
    indexName: 'signup_safeguard_policies_pkey',
    migrationCases: SIGNUP_JSON_CASES,
  },
  {
    column: 'signup_safeguard_registrations.checkpoint',
    schemaVersion: 1,
    keys: ['paymentAttemptRef', 'quoteRef'],
    queriedKeys: [],
    validator: 'backend/src/signup-safeguards/signup-progress.helper.ts',
    indexName: 'signup_safeguard_registrations_tenant',
    migrationCases: SIGNUP_JSON_CASES,
  },
  // Features 49 and 91: each value list is the writer's declared keys. No
  // key holds money, an id or a state, and no query filters on a key; those are
  // typed columns.
  ...wave([
    [
      'alumni_evidence_submissions.payload',
      'account_ownership_ref callback_reconciliation_ref compliance_ref fees_fx_ref refund_recovery_ref',
      'backend/src/alumni-outcomes/governed-evidence/evidence-stored-shape.ts',
      'alumni_evidence_submissions_author_key',
    ],
    [
      'tvet_producer_submissions.payload',
      'accreditorRef definition evidenceRef mappingEvidenceRef reason',
      'backend/src/tvet/competency/tvet-producer-submission-stored.ts',
      'tvet_producer_submissions_scope_page',
    ],
  ]),
];

export interface JsonBoundaryEvidence {
  fileExists(repoPath: string): boolean;
}

export function isTypedStateColumnName(column: string): boolean {
  return JSON_TYPED_STATE_COLUMN_PATTERNS.some((pattern) =>
    pattern.test(column),
  );
}

function reviewRegistered(
  model: PrismaModelFacts,
  subject: string,
  entry: JsonExtensionRegistration,
  evidence: JsonBoundaryEvidence,
): ContractFinding[] {
  const review = reviewJsonExtension({
    column: subject,
    keys: entry.keys,
    queriedKeys: entry.queriedKeys,
    schemaVersion: entry.schemaVersion,
    hasValidator:
      entry.validator !== null && evidence.fileExists(entry.validator),
    hasIndexOrQueryPlan:
      entry.indexName !== null && model.indexNames.includes(entry.indexName),
    hasMigrationCases:
      entry.migrationCases !== null &&
      evidence.fileExists(entry.migrationCases),
  });
  return review.reasons.map((reason) => ({
    rule: 'FR-008' as const,
    subject,
    reason,
    detail:
      reason === 'FORBIDDEN_KEY'
        ? `registered keys hold typed state: ${review.forbiddenKeys.join(', ')}`
        : 'registered extension lacks required evidence',
  }));
}

export function reviewJsonColumns(
  models: readonly PrismaModelFacts[],
  evidence: JsonBoundaryEvidence,
  registry: readonly JsonExtensionRegistration[] = JSON_EXTENSION_REGISTRY,
): ContractFinding[] {
  const findings: ContractFinding[] = [];
  const seen = new Set<string>();
  for (const model of models) {
    if (!SCOPE_CHECKED_SCHEMAS.includes(model.schema ?? 'public')) continue;
    for (const column of model.columns) {
      if (column.type !== 'Json') continue;
      const subject = `${model.table}.${column.column}`;
      seen.add(subject);
      const entry = registry.find((candidate) => candidate.column === subject);
      if (entry) {
        findings.push(...reviewRegistered(model, subject, entry, evidence));
        continue;
      }
      findings.push(
        isTypedStateColumnName(column.column)
          ? {
              rule: 'FR-008',
              subject,
              reason: 'TYPED_STATE_IN_UNREGISTERED_JSON',
              detail:
                'column name marks amounts, authority, status or a queried relationship; use typed columns',
            }
          : {
              rule: 'FR-008',
              subject,
              reason: 'UNREGISTERED_JSON_EXTENSION',
              detail:
                'no versioned extension registration (validator, index plan, migration cases)',
            },
      );
    }
  }
  for (const entry of registry) {
    if (!seen.has(entry.column)) {
      findings.push({
        rule: 'FR-008',
        subject: entry.column,
        reason: 'REGISTERED_EXTENSION_NOT_IN_SCHEMA',
        detail: 'registry names a Json column the Prisma schema does not have',
      });
    }
  }
  return findings;
}
