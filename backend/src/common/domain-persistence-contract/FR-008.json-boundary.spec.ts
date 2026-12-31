// FR-008 / BP-JSON-EXTENSION-BOUNDARY-AC-001: a schema placing amounts,
// authority, status or queried relationships in unvalidated JSON is rejected;
// a versioned extension is allowed only with validator, index/query plan and
// migration cases.
import {
  JSON_EXTENSION_REGISTRY,
  isTypedStateColumnName,
  reviewJsonColumns,
  type JsonExtensionRegistration,
} from './json-boundary.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';

const SCHEMA = `
model fixture_roles {
  id               String @id @db.Uuid
  tenant_id        String @db.Uuid
  permission_scope Json
  @@schema("public")
}
model fixture_health {
  id                  String @id @db.Uuid
  tenant_id           String @db.Uuid
  immunization_status Json?
  linked_student_ids  Json?
  metadata            Json?
  @@schema("public")
}
model fixture_config {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  key       String
  value     Json
  @@index([tenant_id, key], map: "idx_fixture_config_lookup")
  @@schema("public")
}
model fixture_auth_meta {
  id       String @id @db.Uuid
  raw_meta Json?
  @@schema("auth")
}
`;

const FULL: JsonExtensionRegistration = {
  column: 'fixture_config.value',
  schemaVersion: 1,
  keys: ['display_theme'],
  queriedKeys: [],
  validator: 'fixtures/validator.ts',
  indexName: 'idx_fixture_config_lookup',
  migrationCases: 'fixtures/migration-cases.spec.ts',
};

const ALL_FILES = { fileExists: () => true };
const models = parsePrismaModels(SCHEMA);

function reasonsFor(
  subject: string,
  registry: readonly JsonExtensionRegistration[],
  evidence = ALL_FILES,
) {
  return reviewJsonColumns(models, evidence, registry)
    .filter((f) => f.subject === subject)
    .map((f) => f.reason);
}

describe('FR-008 JSON extension boundary', () => {
  it('BP-JSON-EXTENSION-BOUNDARY-AC-001: rejects status and authority held in unregistered JSON', () => {
    expect(reasonsFor('fixture_health.immunization_status', [FULL])).toEqual([
      'TYPED_STATE_IN_UNREGISTERED_JSON',
    ]);
    expect(reasonsFor('fixture_roles.permission_scope', [FULL])).toEqual([
      'TYPED_STATE_IN_UNREGISTERED_JSON',
    ]);
    expect(reasonsFor('fixture_health.linked_student_ids', [FULL])).toEqual([
      'TYPED_STATE_IN_UNREGISTERED_JSON',
    ]);
  });

  it('records any other unregistered Json column as an unvalidated extension', () => {
    expect(reasonsFor('fixture_health.metadata', [FULL])).toEqual([
      'UNREGISTERED_JSON_EXTENSION',
    ]);
  });

  it('BP-JSON-EXTENSION-BOUNDARY-AC-001: accepts a versioned extension with validator, index plan and migration cases', () => {
    expect(reasonsFor('fixture_config.value', [FULL])).toEqual([]);
  });

  it('names each missing piece of extension evidence', () => {
    expect(
      reasonsFor('fixture_config.value', [{ ...FULL, migrationCases: null }]),
    ).toEqual(['MIGRATION_CASES_MISSING']);
    expect(
      reasonsFor('fixture_config.value', [FULL], { fileExists: () => false }),
    ).toEqual(['VALIDATOR_MISSING', 'MIGRATION_CASES_MISSING']);
    expect(
      reasonsFor('fixture_config.value', [
        { ...FULL, indexName: 'idx_absent' },
      ]),
    ).toEqual(['INDEX_PLAN_MISSING']);
    expect(
      reasonsFor('fixture_config.value', [{ ...FULL, schemaVersion: 0 }]),
    ).toEqual(['UNVERSIONED']);
  });

  it('rejects a registered extension whose keys hold typed state or queried relationships', () => {
    expect(
      reasonsFor('fixture_config.value', [
        { ...FULL, keys: ['fee_amount', 'status'] },
      ]),
    ).toEqual(['FORBIDDEN_KEY']);
    expect(
      reasonsFor('fixture_config.value', [
        { ...FULL, queriedKeys: ['class_ref'] },
      ]),
    ).toEqual(['QUERIED_RELATIONSHIP']);
  });

  it('reports a registry entry the schema does not have', () => {
    const ghost = { ...FULL, column: 'fixture_config.ghost' };
    expect(reasonsFor('fixture_config.ghost', [FULL, ghost])).toEqual([
      'REGISTERED_EXTENSION_NOT_IN_SCHEMA',
    ]);
  });

  it('ignores Supabase-owned auth tables', () => {
    expect(reasonsFor('fixture_auth_meta.raw_meta', [])).toEqual([]);
  });

  it('classifies typed-state column names', () => {
    expect(isTypedStateColumnName('immunization_status')).toBe(true);
    expect(isTypedStateColumnName('permission_scope')).toBe(true);
    expect(isTypedStateColumnName('total_amount')).toBe(true);
    expect(isTypedStateColumnName('settings')).toBe(false);
  });

  it('registers only the extensions feature 14 names', () => {
    expect(JSON_EXTENSION_REGISTRY.map((e) => e.column)).toEqual([
      'tenant_config_versions.value',
      'commercial_policy_drafts.terms',
      'school_signup_commits.result',
      'school_trial_lifecycle.policy',
      'signup_safeguard_audit.details',
      'signup_safeguard_policies.data',
      'signup_safeguard_registrations.checkpoint',
      'alumni_evidence_submissions.payload',
      'tvet_producer_submissions.payload',
    ]);
    // Feature 14's own entry still owes its cases; the others name theirs.
    expect(
      JSON_EXTENSION_REGISTRY.map((e) => e.migrationCases === null),
    ).toEqual([true, false, false, false, false, false, false, false, false]);
  });
});
