// US-14.1 independent test: run the schema-contract check on a fixture entity
// with an unsupported field, a table without tenant scope and a JSON column
// holding a status; each is rejected with a named reason, the conforming
// fixture passes, and existing debt is ratcheted, never hidden.
import {
  compareWithBaseline,
  fingerprint,
  nextBaseline,
  parseBaseline,
  type ContractBaseline,
} from './contract-findings.helper';
import {
  formatFinding,
  runDomainPersistenceContract,
} from './contract-gate.helper';
import {
  publicTableName,
  replayMigrationColumns,
} from './migration-replay.helper';
import {
  parseFieldList,
  parsePrismaModels,
} from './prisma-schema-parser.helper';

const CONFORMING_SCHEMA = `
model fixture_lessons {
  id              String @id @db.Uuid
  tenant_id       String @db.Uuid
  organization_id String @db.Uuid
  title           String
  @@schema("public")
}
`;

const VIOLATING_SCHEMA = `${CONFORMING_SCHEMA}
model fixture_unscoped_notes {
  id   String @id @db.Uuid
  body String
  @@schema("public")
}
model fixture_clinic_visits {
  id                  String @id @db.Uuid
  tenant_id           String @db.Uuid
  organization_id     String @db.Uuid
  immunization_status Json?
  @@schema("public")
}
`;

const MIGRATIONS = [
  {
    name: '20990101000000_fixture_lessons.sql',
    text: `CREATE TABLE public.fixture_lessons (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  organization_id uuid NOT NULL,
  title text NOT NULL
);
CREATE OR REPLACE FUNCTION public.fixture_fn() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  EXECUTE 'CREATE TABLE public.fixture_lessons (hidden text)';
END;
$$;`,
  },
];

const DTO = `export class FixtureLessonView {
  title!: string;
  organization_id!: string;
}`;

const ENTITY = {
  spec: 'fixture',
  entity: 'fixture_lessons',
  fields: ['title', 'organization_id'],
  dtoClasses: ['FixtureLessonView'],
};

function run(schemaPrisma: string, fields = ENTITY.fields) {
  return runDomainPersistenceContract({
    schemaPrisma,
    migrations: MIGRATIONS,
    dtoSources: [DTO],
    evidence: { fileExists: () => false },
    intendedEntities: [{ ...ENTITY, fields }],
    jsonRegistry: [],
    reviewedContracts: [],
  });
}

describe('US-14.1 persistence-contract gate', () => {
  it('passes the conforming fixture with no findings', () => {
    expect(run(CONFORMING_SCHEMA)).toEqual([]);
  });

  it('rejects an unsupported field, an unscoped table and a JSON status, each with a named reason', () => {
    const findings = run(VIOLATING_SCHEMA, [
      ...ENTITY.fields,
      'illustrative_room',
    ]);
    expect(findings.map(fingerprint)).toEqual([
      'FR-001|fixture_lessons.illustrative_room|NOT_IN_DTO_OPENAPI',
      'FR-001|fixture_lessons.illustrative_room|NOT_IN_ORDERED_MIGRATION',
      'FR-001|fixture_lessons.illustrative_room|NOT_IN_PRISMA_MODEL',
      'FR-008|fixture_clinic_visits.immunization_status|TYPED_STATE_IN_UNREGISTERED_JSON',
      'FR-014|fixture_unscoped_notes|MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    ]);
    expect(formatFinding(findings[4])).toMatch(
      /^FR-014 MISSING_TENANT_WITHOUT_CLOSED_CLASS fixture_unscoped_notes - /,
    );
  });

  it('never lets a dynamic statement in a function body change the replayed columns', () => {
    expect(replayMigrationColumns(MIGRATIONS).get('fixture_lessons')).toEqual([
      'id',
      'tenant_id',
      'organization_id',
      'title',
    ]);
  });

  it('ratchets debt: recorded findings pass, a new finding fails, a fixed entry goes stale', () => {
    const findings = run(VIOLATING_SCHEMA);
    const seeded: ContractBaseline = {
      version: 1,
      seeded: true,
      entries: findings.map(fingerprint),
    };
    expect(compareWithBaseline(findings, seeded)).toEqual(
      expect.objectContaining({ ok: true, added: [], stale: [] }),
    );

    const withNew = run(VIOLATING_SCHEMA, [
      ...ENTITY.fields,
      'illustrative_room',
    ]);
    const grown = compareWithBaseline(withNew, seeded);
    expect(grown.ok).toBe(false);
    expect(grown.added.map((f) => f.reason)).toEqual([
      'NOT_IN_DTO_OPENAPI',
      'NOT_IN_ORDERED_MIGRATION',
      'NOT_IN_PRISMA_MODEL',
    ]);

    const fixed = compareWithBaseline(run(CONFORMING_SCHEMA), seeded);
    expect(fixed.ok).toBe(false);
    expect(fixed.stale).toEqual([...seeded.entries].sort());
  });

  it('fails while the baseline is unseeded, and seeds once', () => {
    const findings = run(VIOLATING_SCHEMA);
    const unseeded: ContractBaseline = {
      version: 1,
      seeded: false,
      entries: [],
    };
    expect(compareWithBaseline([], unseeded).ok).toBe(false);
    const first = nextBaseline(findings, unseeded);
    expect(first).toEqual({
      allowed: true,
      baseline: {
        version: 1,
        seeded: true,
        entries: findings.map(fingerprint).sort(),
      },
    });
  });

  it('refuses to grow a seeded baseline but lets it shrink', () => {
    const findings = run(VIOLATING_SCHEMA);
    const seeded: ContractBaseline = {
      version: 1,
      seeded: true,
      entries: findings.map(fingerprint),
    };
    const grown = nextBaseline(
      run(VIOLATING_SCHEMA, [...ENTITY.fields, 'illustrative_room']),
      seeded,
    );
    expect(grown).toEqual(
      expect.objectContaining({
        allowed: false,
        reason: 'BASELINE_WOULD_GROW',
      }),
    );
    expect(nextBaseline([], seeded)).toEqual({
      allowed: true,
      baseline: { version: 1, seeded: true, entries: [] },
    });
  });

  it('rejects a malformed baseline file', () => {
    expect(() => parseBaseline(null)).toThrow('malformed');
    expect(() =>
      parseBaseline({ version: 2, seeded: true, entries: [] }),
    ).toThrow('malformed');
    expect(() =>
      parseBaseline({ version: 1, seeded: 'yes', entries: [] }),
    ).toThrow('malformed');
    expect(() =>
      parseBaseline({ version: 1, seeded: true, entries: [1] }),
    ).toThrow('malformed');
    expect(
      parseBaseline({ version: 1, seeded: false, entries: ['a'] }),
    ).toEqual({
      version: 1,
      seeded: false,
      entries: ['a'],
    });
  });

  it('parses the Prisma and SQL shapes the gate relies on', () => {
    expect(parseFieldList('tenant_id, created_at(sort: Desc), key')).toEqual([
      'tenant_id',
      'created_at',
      'key',
    ]);
    expect(publicTableName('"public"."Mixed"')).toBe('Mixed');
    expect(publicTableName('auth.users')).toBeNull();
    const [model] = parsePrismaModels(`
model fixture_indexed {
  id   String @id @db.Uuid
  tags String[]
  kind fixture_kind?
  @@index([kind], map: "idx_fixture_kind")
  @@schema("public")
}
enum fixture_kind {
  a
  @@schema("public")
}`);
    expect(model.columns).toEqual([
      {
        field: 'id',
        column: 'id',
        type: 'String',
        optional: false,
        list: false,
      },
      {
        field: 'tags',
        column: 'tags',
        type: 'String',
        optional: false,
        list: true,
      },
      {
        field: 'kind',
        column: 'kind',
        type: 'fixture_kind',
        optional: true,
        list: false,
      },
    ]);
    expect(model.indexNames).toEqual(['idx_fixture_kind']);
    expect(model.uniques).toEqual([['id']]);
  });

  it('replays renames and drops across ordered migrations', () => {
    const columns = replayMigrationColumns([
      {
        name: '20990103_c.sql',
        text: 'DROP TABLE IF EXISTS public.fixture_old CASCADE;',
      },
      {
        name: '20990101_a.sql',
        text: 'CREATE TABLE fixture_a (id uuid, old_name text);',
      },
      {
        name: '20990102_b.sql',
        text: `ALTER TABLE public.fixture_a RENAME COLUMN old_name TO new_name;
ALTER TABLE public.fixture_a RENAME TO fixture_old;
CREATE TABLE public.fixture_b (id uuid);
ALTER TABLE ONLY public.fixture_b ADD CONSTRAINT fixture_b_pk PRIMARY KEY (id), ADD COLUMN extra int;`,
      },
    ]);
    expect(columns.has('fixture_a')).toBe(false);
    expect(columns.has('fixture_old')).toBe(false);
    expect(columns.get('fixture_b')).toEqual(['id', 'extra']);
  });
});
