// FR-001 / BP-BLUEPRINT-0029-AC-001: an intended entity is compared with the
// exact Prisma model, ordered migration and DTO/OpenAPI; an unsupported
// illustrative field stays a PROPOSAL and never counts as implemented.
import { replayMigrationColumns } from './migration-replay.helper';
import { parsePrismaModels } from './prisma-schema-parser.helper';
import {
  FEATURE_14_INTENDED_ENTITIES,
  appliedContractFor,
  openApiSchemaFields,
  parseDtoClassFields,
  reviewSchemaContract,
  verdictsFor,
  type IntendedEntitySource,
} from './schema-contract.helper';

const SCHEMA = `
model widgets {
  id        String @id @db.Uuid
  tenant_id String @db.Uuid
  label     String @map("display_label")
  owner     public_users @relation(fields: [tenant_id], references: [id])
  @@map("fixture_widgets")
  @@schema("public")
}
`;

const MIGRATIONS = [
  {
    name: '20990101000000_create.sql',
    text: `-- a comment with 'quotes'
CREATE TABLE IF NOT EXISTS public.fixture_widgets (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  legacy text,
  CONSTRAINT fixture_widgets_key UNIQUE (tenant_id, id)
);`,
  },
  {
    name: '20990102000000_alter.sql',
    text: `ALTER TABLE public.fixture_widgets ADD COLUMN IF NOT EXISTS display_label text NOT NULL DEFAULT '';
ALTER TABLE public.fixture_widgets DROP COLUMN IF EXISTS legacy;`,
  },
];

const DTO = `
export class FixtureWidgetView {
  @ApiProperty({
    description: 'not a field: nested',
  })
  display_label!: string;

  @ApiPropertyOptional({ nullable: true })
  tenant_id?: string | null;

  describe(): string {
    return 'x';
  }
}
`;

const ENTITY: IntendedEntitySource = {
  spec: 'fixture',
  entity: 'fixture_widgets',
  fields: ['tenant_id', 'display_label', 'illustrative_colour'],
  dtoClasses: ['FixtureWidgetView'],
};

function inputs(openapi?: unknown) {
  return {
    models: parsePrismaModels(SCHEMA),
    migrationColumns: replayMigrationColumns(MIGRATIONS),
    dtoClasses: parseDtoClassFields(DTO),
    openapi,
  };
}

describe('FR-001 schema contract', () => {
  it('BP-BLUEPRINT-0029-AC-001: an unsupported illustrative field stays a PROPOSAL with named reasons', () => {
    const findings = reviewSchemaContract([ENTITY], inputs());
    expect(findings.map((f) => `${f.subject}|${f.reason}`)).toEqual([
      'fixture_widgets.illustrative_colour|NOT_IN_PRISMA_MODEL',
      'fixture_widgets.illustrative_colour|NOT_IN_ORDERED_MIGRATION',
      'fixture_widgets.illustrative_colour|NOT_IN_DTO_OPENAPI',
    ]);
    expect(findings.every((f) => f.rule === 'FR-001')).toBe(true);
    const [verdict] = verdictsFor([ENTITY], inputs());
    expect(verdict.status).toBe('PROPOSAL');
    expect(verdict.implementedFields).toEqual(['tenant_id', 'display_label']);
    expect(verdict.proposalFields).toEqual(['illustrative_colour']);
  });

  it('counts a field as implemented only when all three sources carry it', () => {
    const conforming = { ...ENTITY, fields: ['tenant_id', 'display_label'] };
    expect(reviewSchemaContract([conforming], inputs())).toEqual([]);
    expect(verdictsFor([conforming], inputs())[0].status).toBe('IMPLEMENTED');

    const dtoOnly = { ...ENTITY, fields: ['id'] };
    expect(
      reviewSchemaContract([dtoOnly], inputs()).map((f) => f.reason),
    ).toEqual(['NOT_IN_DTO_OPENAPI']);
  });

  it('follows the ordered migration: a dropped column is not applied', () => {
    const legacy = { ...ENTITY, fields: ['legacy'] };
    const reasons = reviewSchemaContract([legacy], inputs()).map(
      (f) => f.reason,
    );
    expect(reasons).toContain('NOT_IN_ORDERED_MIGRATION');
  });

  it('uses database names (@map / @@map), not Prisma field names', () => {
    const applied = appliedContractFor(ENTITY, inputs());
    expect(applied?.prismaFields).toEqual(['id', 'tenant_id', 'display_label']);
    expect(applied?.migrationFields).toEqual([
      'id',
      'tenant_id',
      'display_label',
    ]);
  });

  it('reports ENTITY_NOT_APPLIED when no model or migration table exists', () => {
    const missing = { ...ENTITY, entity: 'fixture_absent' };
    const findings = reviewSchemaContract([missing], inputs());
    expect(findings).toEqual([
      expect.objectContaining({
        subject: 'fixture_absent',
        reason: 'ENTITY_NOT_APPLIED',
      }),
    ]);
    expect(verdictsFor([missing], inputs())[0].status).toBe('PROPOSAL');
  });

  it('reads DTO class properties but not decorator arguments or methods', () => {
    expect(parseDtoClassFields(DTO).get('FixtureWidgetView')).toEqual([
      'display_label',
      'tenant_id',
    ]);
  });

  it('accepts OpenAPI component properties as the DTO/OpenAPI source', () => {
    const openapi = {
      components: {
        schemas: {
          FixtureWidgetView: { properties: { illustrative_colour: {} } },
        },
      },
    };
    expect(openApiSchemaFields(openapi, 'FixtureWidgetView')).toEqual([
      'illustrative_colour',
    ]);
    expect(openApiSchemaFields(undefined, 'FixtureWidgetView')).toEqual([]);
    const reasons = reviewSchemaContract([ENTITY], inputs(openapi)).map(
      (f) => f.reason,
    );
    expect(reasons).not.toContain('NOT_IN_DTO_OPENAPI');
  });

  it('lists the feature 14 Data Model rows with their spec field names', () => {
    expect(FEATURE_14_INTENDED_ENTITIES.map((e) => e.entity)).toEqual([
      'tenant_provisioning_intents',
      'tenant_lifecycle_transitions',
      'tenant_config_versions',
      'enrolment_exits',
      'membership_end_events',
      'release_labels',
    ]);
    const lifecycle = FEATURE_14_INTENDED_ENTITIES[1];
    expect(lifecycle.fields).toContain('actor');
  });
});
