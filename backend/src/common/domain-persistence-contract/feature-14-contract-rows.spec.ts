// Feature 14 whole-row proofs for the persistence-contract rows (US-14.1).
//
// FR-001 is proven through the gate entry point the CI gate [72] runs
// (runDomainPersistenceContract). FR-006 and FR-008 are NOT_PROVEN: the review
// mechanism rejects a fixture schema, but the real backend/prisma/schema.prisma
// still carries the shapes the row forbids, recorded as ratcheted debt in
// scripts/domain-persistence-contract-baseline.json. Their tests pin the exact
// gap on the real schema so that a fix is visible and a regression is not.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runDomainPersistenceContract } from './contract-gate.helper';
import {
  reviewJsonColumns,
  JSON_EXTENSION_REGISTRY,
} from './json-boundary.helper';
import { checkScopedLink, reviewNamespaceUniques } from './namespace.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';
import {
  verdictsFor,
  type IntendedEntitySource,
} from './schema-contract.helper';
import { replayMigrationColumns } from './migration-replay.helper';
import { parseDtoClassFields } from './schema-contract.helper';

const FIXTURE_SCHEMA = `
model widgets {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  label     String @map("display_label")
  @@map("fixture_widgets")
  @@schema("public")
}
`;

const FIXTURE_MIGRATIONS = [
  {
    name: '20990101000000_create.sql',
    text: `CREATE TABLE IF NOT EXISTS public.fixture_widgets (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legacy text
);`,
  },
  {
    name: '20990102000000_alter.sql',
    text: `ALTER TABLE public.fixture_widgets ADD COLUMN IF NOT EXISTS display_label text NOT NULL DEFAULT '';
ALTER TABLE public.fixture_widgets DROP COLUMN IF EXISTS legacy;`,
  },
];

const FIXTURE_DTO = `
export class FixtureWidgetView {
  display_label!: string;
  tenant_id?: string | null;
}
`;

function entity(fields: string[]): IntendedEntitySource {
  return {
    spec: 'fixture',
    entity: 'fixture_widgets',
    fields,
    dtoClasses: ['FixtureWidgetView'],
  };
}

function gate(intended: IntendedEntitySource[], openapi?: unknown) {
  return runDomainPersistenceContract({
    schemaPrisma: FIXTURE_SCHEMA,
    migrations: FIXTURE_MIGRATIONS,
    dtoSources: [FIXTURE_DTO],
    openapi,
    evidence: { fileExists: () => true },
    intendedEntities: intended,
    jsonRegistry: [],
    reviewedContracts: [],
  }).filter((f) => f.rule === 'FR-001');
}

function verdict(intended: IntendedEntitySource) {
  return verdictsFor([intended], {
    models: parsePrismaModels(FIXTURE_SCHEMA),
    migrationColumns: replayMigrationColumns(FIXTURE_MIGRATIONS),
    dtoClasses: parseDtoClassFields(FIXTURE_DTO),
    openapi: undefined,
  })[0];
}

const REAL_SCHEMA = readFileSync(
  join(__dirname, '../../../prisma/schema.prisma'),
  'utf8',
);
const realModels = parsePrismaModels(REAL_SCHEMA);
const BACKEND_ROOT = join(__dirname, '../../..');

function repoFileExists(repoPath: string): boolean {
  if (!repoPath.startsWith('backend/')) return false;
  try {
    readFileSync(join(BACKEND_ROOT, repoPath.slice('backend/'.length)));
    return true;
  } catch {
    return false;
  }
}

describe('feature 14 persistence-contract rows (US-14.1)', () => {
  it('feature 14 BP-BLUEPRINT-0029-001 FR-001: the gate compares an intended entity with the exact Prisma model, ordered migration and DTO/OpenAPI, and an unsupported illustrative field stays a proposal that never counts as implemented', () => {
    // A field the Prisma model, the replayed migration chain and the DTO all
    // carry is implemented; nothing is reported for it.
    expect(gate([entity(['tenant_id', 'display_label'])])).toEqual([]);
    expect(verdict(entity(['tenant_id', 'display_label'])).status).toBe(
      'IMPLEMENTED',
    );

    // An illustrative field none of them carries: three named reasons, and
    // the entity as a whole is a PROPOSAL whose implemented list omits it.
    const illustrative = entity(['tenant_id', 'illustrative_colour']);
    expect(gate([illustrative]).map((f) => `${f.subject}|${f.reason}`)).toEqual(
      [
        'fixture_widgets.illustrative_colour|NOT_IN_DTO_OPENAPI',
        'fixture_widgets.illustrative_colour|NOT_IN_ORDERED_MIGRATION',
        'fixture_widgets.illustrative_colour|NOT_IN_PRISMA_MODEL',
      ],
    );
    const v = verdict(illustrative);
    expect(v.status).toBe('PROPOSAL');
    expect(v.implementedFields).toEqual(['tenant_id']);
    expect(v.proposalFields).toEqual(['illustrative_colour']);

    // Each source is required on its own: a column the ordered migrations
    // dropped (legacy), or one only Prisma and the migration carry (id), is
    // still a proposal.
    expect(gate([entity(['legacy'])]).map((f) => f.reason)).toEqual([
      'NOT_IN_DTO_OPENAPI',
      'NOT_IN_ORDERED_MIGRATION',
      'NOT_IN_PRISMA_MODEL',
    ]);
    expect(gate([entity(['id'])]).map((f) => f.reason)).toEqual([
      'NOT_IN_DTO_OPENAPI',
    ]);
    expect(verdict(entity(['id'])).status).toBe('PROPOSAL');
    // OpenAPI component properties count as the DTO/OpenAPI source.
    const openapi = {
      components: {
        schemas: { FixtureWidgetView: { properties: { id: {} } } },
      },
    };
    expect(gate([entity(['id'])], openapi)).toEqual([]);
  });

  it('feature 14 BP-BLUEPRINT-0036-001 FR-006 NOT_PROVEN (the real schema still keys payments, communication_provider_acceptances and provider_intents provider references without the merchant account, and students.admission_number per tenant instead of per leaf school; changing those uniques needs migrations)', () => {
    // What holds: the review names every namespace wider than its authority,
    // and the link check rejects wrong-school and wrong-tenant links.
    const s2 = { tenantId: 'tenant-b', organizationId: 'school-2' };
    expect(
      checkScopedLink(
        s2,
        { tenantId: 'tenant-b', organizationId: 'school-3' },
        true,
      ),
    ).toEqual({ ok: false, reason: 'WRONG_SCHOOL_LINK' });
    // The gap, pinned on the real schema (schema.prisma lines 1796, 5020,
    // 20355, 6841): the same provider reference in a second merchant account
    // and the same admission number in a second school would collide.
    expect(
      reviewNamespaceUniques(realModels)
        .map((f) => `${f.subject}|${f.reason}`)
        .sort(),
    ).toEqual([
      'communication_provider_acceptances.unique(tenant_id,channel,provider,provider_reference)|PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
      'payments.unique(tenant_id,payment_reference)|PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
      'provider_intents.unique(provider_account_ref,provider_reference)|NAMESPACE_WITHOUT_TENANT',
      'provider_intents.unique(provider_account_ref,provider_reference)|PROVIDER_REFERENCE_NOT_SCOPED_TO_MERCHANT_ACCOUNT',
      'students.unique(tenant_id,admission_number)|LEARNER_ID_NOT_SCOPED_TO_SCHOOL',
    ]);
  });

  it('feature 14 BP-JSON-EXTENSION-BOUNDARY-001 FR-008 NOT_PROVEN (the real schema keeps eight status, authority, amount or relationship values in unregistered JSON, and its one registered extension tenant_config_versions.value has no migration cases)', () => {
    const findings = reviewJsonColumns(
      realModels,
      { fileExists: repoFileExists },
      JSON_EXTENSION_REGISTRY,
    );
    const typed = findings
      .filter((f) => f.reason === 'TYPED_STATE_IN_UNREGISTERED_JSON')
      .map((f) => f.subject)
      .sort();
    expect(typed).toEqual([
      'aid_applications.conflicted_reviewer_ids',
      'assessment_policy_versions.status_semantics',
      'department_delegations.permission_scope',
      'payroll_cohort_inputs.amount_raw',
      'payroll_cohort_inputs.currency_raw',
      'placement_log_attestations.signer_authority_snapshot',
      'recruitment_requisitions.reviewer_ids',
      'student_medical_records.immunization_status',
    ]);
    expect(
      findings
        .filter((f) => f.subject === 'tenant_config_versions.value')
        .map((f) => f.reason),
    ).toEqual(['MIGRATION_CASES_MISSING']);
  });
});
