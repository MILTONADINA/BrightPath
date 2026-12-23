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
 * listed. `tenant_config_versions.value` is the spec's validated extension
 * (Data Model Requirements): its validator is the per-key registry (empty, so
 * every write is refused) and its access path is idx_tenant_config_versions_lookup.
 * No schema-version migration cases exist yet, so migrationCases is null and
 * the gate reports MIGRATION_CASES_MISSING until they are written.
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
  // Features 47, 49 and 91: each value list is the writer's declared keys. No
  // key holds money and no query filters on a key; those are typed columns.
  ...wave([
    [
      'alumni_governed_policy_receipts.payload',
      'audience budgetReference channel effectiveFrom effectiveUntil endMinute eventId expiresAt minCohort mode participantId proposalId purpose requestId startMinute timezone',
      'backend/src/alumni/governed-policies/governed-policy-stored.ts',
      'alumni_policy_stream_version',
    ],
    [
      'alumni_evidence_submissions.payload',
      'account_ownership_ref callback_reconciliation_ref compliance_ref country_code fees_fx_ref refund_recovery_ref valid_until verified_at',
      'backend/src/alumni-outcomes/governed-evidence/evidence-stored-shape.ts',
      'alumni_evidence_submissions_author_key',
    ],
    [
      'alumni_evidence_publications.projection',
      'admitted_in_profile cache_max_age_seconds country_code denominator filter_key journey level mode nonresponse_count numerator regions surface',
      'backend/src/alumni-outcomes/governed-evidence/evidence-stored-shape.ts',
      'alumni_evidence_publications_version_key',
    ],
    [
      'tvet_producer_submissions.payload',
      'accreditorRef action attachmentId authorId baseVersion certificationRuleVersionId definition effectiveFrom effectiveUntil evidenceRef expectedRuleVersionId external intentId mappingEvidenceRef outcomeId partnerId programmeId qualificationId reason ruleKey ruleVersionId staffId unitKey withdrawn',
      'backend/src/tvet/competency/tvet-producer-submission.types.ts',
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
